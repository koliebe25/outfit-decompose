import { GoogleGenAI } from "@google/genai";
import OpenAI, { toFile } from "openai";
import { ANALYSIS_SCHEMA, ANALYSIS_SYSTEM } from "./prompts";
import type { Provider, QualityKey } from "./types";

export const MODELS = {
  gemini: {
    analysis: process.env.GEMINI_ANALYSIS_MODEL || "gemini-3.7-flash",
    imagePro: process.env.GEMINI_IMAGE_MODEL_PRO || "gemini-3-pro-image",
    imageStandard: process.env.GEMINI_IMAGE_MODEL_STANDARD || "gemini-3.1-flash-image",
  },
  openai: {
    analysis: process.env.OPENAI_ANALYSIS_MODEL || "gpt-5.6-terra",
    image: process.env.OPENAI_IMAGE_MODEL || "gpt-image-2",
  },
};

export interface Credentials {
  provider: Provider;
  /** 사용자가 직접 입력한 키. 없으면 서버 환경변수의 내장 키를 쓴다. */
  apiKey?: string;
}

export class KeyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "KeyError";
  }
}

/**
 * 사용자 키가 오면 그것을 쓰고, 없으면 서버 내장 키로 넘어간다.
 * 사용자 키는 어디에도 저장하지 않고 이 요청 처리에만 쓴다.
 */
function resolveKey({ provider, apiKey }: Credentials): string {
  const trimmed = apiKey?.trim();
  if (trimmed) return trimmed;

  if (provider === "gemini") {
    const builtin = process.env.GEMINI_API_KEY;
    if (builtin) return builtin;
    throw new KeyError(
      "내장 Gemini 키가 설정되어 있지 않습니다. 설정에서 본인 API 키를 입력해 주세요.",
    );
  }
  throw new KeyError("OpenAI 를 쓰려면 설정에서 본인 OpenAI API 키를 입력해야 합니다.");
}

export function hasBuiltinKey() {
  return Boolean(process.env.GEMINI_API_KEY);
}

/* ── 착장 분석 ─────────────────────────────────────────────── */

const ANALYSIS_INSTRUCTION =
  "Analyze the outfit in this photo and return the breakdown as JSON.";

function splitDataUrl(dataUrl: string) {
  const match = /^data:([^;]+);base64,(.+)$/s.exec(dataUrl);
  if (!match) throw new Error("이미지 형식을 읽을 수 없습니다.");
  return { mimeType: match[1], base64: match[2] };
}

/**
 * OpenAI 의 json_schema 는 모든 object 노드에 additionalProperties: false 를 요구하고,
 * 모든 속성이 required 에 들어 있어야 한다. Gemini 는 additionalProperties 를 거부하므로
 * 공유 스키마는 그대로 두고 OpenAI 로 보낼 때만 변환한다.
 */
function toOpenAiSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(toOpenAiSchema);
  if (!node || typeof node !== "object") return node;

  const src = node as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(src)) out[key] = toOpenAiSchema(value);

  if (src.type === "object" && src.properties && typeof src.properties === "object") {
    out.additionalProperties = false;
    // 나중에 속성을 추가해도 required 누락으로 깨지지 않게 항상 전체 키로 채운다.
    out.required = Object.keys(src.properties as Record<string, unknown>);
  }
  return out;
}

export async function analyzeOutfit(creds: Credentials, image: string): Promise<string> {
  const key = resolveKey(creds);

  if (creds.provider === "openai") {
    const client = new OpenAI({ apiKey: key });
    const response = await client.responses.create({
      model: MODELS.openai.analysis,
      input: [
        {
          role: "user",
          content: [
            { type: "input_text", text: `${ANALYSIS_SYSTEM}\n\n${ANALYSIS_INSTRUCTION}` },
            { type: "input_image", image_url: image, detail: "high" },
          ],
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "outfit_breakdown",
          schema: toOpenAiSchema(ANALYSIS_SCHEMA) as Record<string, unknown>,
          // 위 변환이 strict 요구사항을 채우므로 명시해 동작을 고정한다.
          strict: true,
        },
      },
    });
    if (!response.output_text) throw new Error("모델이 텍스트를 반환하지 않았습니다.");
    return response.output_text;
  }

  const ai = new GoogleGenAI({ apiKey: key });
  const { mimeType, base64 } = splitDataUrl(image);
  const interaction = await ai.interactions.create({
    model: MODELS.gemini.analysis,
    input: [
      { type: "text", text: ANALYSIS_SYSTEM },
      { type: "text", text: ANALYSIS_INSTRUCTION },
      { type: "image", mime_type: mimeType, data: base64 },
    ],
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: ANALYSIS_SCHEMA,
    },
  });
  if (!interaction.output_text) throw new Error("모델이 텍스트를 반환하지 않았습니다.");
  return interaction.output_text;
}

/* ── 이미지 생성 ───────────────────────────────────────────── */

export interface GenerateOptions {
  prompt: string;
  /** 세로 히어로 컷이면 true, 정방형 아이템 컷이면 false */
  portrait: boolean;
  quality: QualityKey;
  /** 색·패턴의 근거가 되는 원본 사진 */
  sourceImage: string;
}

export async function generateImage(
  creds: Credentials,
  { prompt, portrait, quality, sourceImage }: GenerateOptions,
): Promise<string> {
  const key = resolveKey(creds);
  const { mimeType, base64 } = splitDataUrl(sourceImage);

  if (creds.provider === "openai") {
    const client = new OpenAI({ apiKey: key });
    const file = await toFile(Buffer.from(base64, "base64"), "reference.jpg", {
      type: mimeType,
    });
    const response = await client.images.edit({
      model: MODELS.openai.image,
      image: file,
      prompt,
      size: portrait ? "1024x1536" : "1024x1024",
      quality: quality === "pro" ? "high" : "medium",
      // gpt-image-2 는 투명 배경을 지원하지 않는다. 어차피 흰 배경으로 받는다.
      background: "opaque",
      output_format: "png",
    });
    const b64 = response.data?.[0]?.b64_json;
    if (!b64) throw new Error("모델이 이미지를 반환하지 않았습니다.");
    return `data:image/png;base64,${b64}`;
  }

  const ai = new GoogleGenAI({ apiKey: key });
  const interaction = await ai.interactions.create({
    model: quality === "pro" ? MODELS.gemini.imagePro : MODELS.gemini.imageStandard,
    input: [
      { type: "text", text: prompt },
      { type: "image", mime_type: mimeType, data: base64 },
    ],
    response_format: {
      type: "image",
      aspect_ratio: portrait ? "2:3" : "1:1",
      image_size: quality === "pro" ? "2K" : "1K",
    },
  });
  const output = interaction.output_image;
  if (!output?.data) {
    throw new Error(
      "모델이 이미지를 반환하지 않았습니다. 프롬프트가 안전 정책에 걸렸을 수 있습니다.",
    );
  }
  return `data:${output.mime_type ?? "image/png"};base64,${output.data}`;
}
