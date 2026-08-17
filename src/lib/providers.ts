import { GoogleGenAI } from "@google/genai";
import OpenAI, { toFile } from "openai";
import { MODEL_CANDIDATES, withModelFallback } from "./modelFallback";
import { ANALYSIS_SCHEMA, ANALYSIS_SYSTEM } from "./prompts";
import { toStrictJsonSchema } from "./schema";
import type { Provider, QualityKey } from "./types";

/** 표시용 기본 모델 (후보 목록의 첫 번째). 실제 호출은 withModelFallback 을 거친다. */
export const MODELS = {
  gemini: {
    analysis: MODEL_CANDIDATES.gemini.analysis[0],
    imagePro: MODEL_CANDIDATES.gemini.imagePro[0],
    imageStandard: MODEL_CANDIDATES.gemini.imageStandard[0],
  },
  openai: {
    analysis: MODEL_CANDIDATES.openai.analysis[0],
    image: MODEL_CANDIDATES.openai.image[0],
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
export function resolveKey({ provider, apiKey }: Credentials): string {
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

export function splitDataUrl(dataUrl: string) {
  const match = /^data:([^;]+);base64,(.+)$/s.exec(dataUrl);
  if (!match) throw new Error("이미지 형식을 읽을 수 없습니다.");
  return { mimeType: match[1], base64: match[2] };
}

export async function analyzeOutfit(creds: Credentials, image: string): Promise<string> {
  const key = resolveKey(creds);

  if (creds.provider === "openai") {
    const client = new OpenAI({ apiKey: key });
    const response = await withModelFallback(MODEL_CANDIDATES.openai.analysis, (model) =>
      client.responses.create({
        model,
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
            // strict 모드가 기본이라 additionalProperties: false 가 없으면 요청이 거부된다.
            schema: toStrictJsonSchema(ANALYSIS_SCHEMA) as Record<string, unknown>,
          },
        },
      }),
    );
    if (!response.output_text) throw new Error("모델이 텍스트를 반환하지 않았습니다.");
    return response.output_text;
  }

  const ai = new GoogleGenAI({ apiKey: key });
  const { mimeType, base64 } = splitDataUrl(image);
  const interaction = await withModelFallback(MODEL_CANDIDATES.gemini.analysis, (model) =>
    ai.interactions.create({
      model,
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
    }),
  );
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
    const response = await withModelFallback(MODEL_CANDIDATES.openai.image, (model) =>
      client.images.edit({
        model,
        image: file,
        prompt,
        size: portrait ? "1024x1536" : "1024x1024",
        quality: quality === "pro" ? "high" : "medium",
        // gpt-image-2 는 투명 배경을 지원하지 않는다. 어차피 흰 배경으로 받는다.
        background: "opaque",
        output_format: "png",
      }),
    );
    const b64 = response.data?.[0]?.b64_json;
    if (!b64) throw new Error("모델이 이미지를 반환하지 않았습니다.");
    return `data:image/png;base64,${b64}`;
  }

  const ai = new GoogleGenAI({ apiKey: key });
  const models =
    quality === "pro" ? MODEL_CANDIDATES.gemini.imagePro : MODEL_CANDIDATES.gemini.imageStandard;
  const interaction = await withModelFallback(models, (model) =>
    ai.interactions.create({
      model,
      input: [
        { type: "text", text: prompt },
        { type: "image", mime_type: mimeType, data: base64 },
      ],
      response_format: {
        type: "image",
        aspect_ratio: portrait ? "2:3" : "1:1",
        image_size: quality === "pro" ? "2K" : "1K",
      },
    }),
  );
  const output = interaction.output_image;
  if (!output?.data) {
    throw new Error(
      "모델이 이미지를 반환하지 않았습니다. 프롬프트가 안전 정책에 걸렸을 수 있습니다.",
    );
  }
  return `data:${output.mime_type ?? "image/png"};base64,${output.data}`;
}
