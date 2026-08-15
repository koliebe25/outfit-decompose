import { GoogleGenAI } from "@google/genai";
import OpenAI, { toFile } from "openai";
import { MODELS, resolveKey, splitDataUrl, type Credentials } from "../providers";
import { toStrictJsonSchema } from "../schema";
import type { QualityKey } from "../types";
import {
  PRODUCT_ANALYSIS_INSTRUCTION,
  PRODUCT_ANALYSIS_SCHEMA,
  PRODUCT_ANALYSIS_SYSTEM,
} from "./prompts";

/**
 * 룩북 앱의 providers.ts 와 나뉜 이유는 하나다. 트라이온은 참조 이미지가 **두 장**이고
 * (사람 + 제품), 어느 쪽이 사람인지 모델에게 알려줘야 한다.
 */

/** 3뷰가 가로로 늘어서므로 시트는 항상 가로다. */
const SHEET_ASPECT = "16:9";
const OPENAI_SHEET_SIZE = "1536x1024" as const;

/* ── 제품 분석 ─────────────────────────────────────────────── */

export async function analyzeProduct(
  creds: Credentials,
  productImage: string,
): Promise<string> {
  const key = resolveKey(creds);

  if (creds.provider === "openai") {
    const client = new OpenAI({ apiKey: key });
    const response = await client.responses.create({
      model: MODELS.openai.analysis,
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: `${PRODUCT_ANALYSIS_SYSTEM}\n\n${PRODUCT_ANALYSIS_INSTRUCTION}`,
            },
            { type: "input_image", image_url: productImage, detail: "high" },
          ],
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "product_spec",
          // strict 모드가 기본이라 additionalProperties: false 가 없으면 요청이 거부된다.
          schema: toStrictJsonSchema(PRODUCT_ANALYSIS_SCHEMA) as Record<string, unknown>,
        },
      },
    });
    if (!response.output_text) throw new Error("모델이 텍스트를 반환하지 않았습니다.");
    return response.output_text;
  }

  const ai = new GoogleGenAI({ apiKey: key });
  const { mimeType, base64 } = splitDataUrl(productImage);
  const interaction = await ai.interactions.create({
    model: MODELS.gemini.analysis,
    input: [
      { type: "text", text: PRODUCT_ANALYSIS_SYSTEM },
      { type: "text", text: PRODUCT_ANALYSIS_INSTRUCTION },
      { type: "image", mime_type: mimeType, data: base64 },
    ],
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: PRODUCT_ANALYSIS_SCHEMA,
    },
  });
  if (!interaction.output_text) throw new Error("모델이 텍스트를 반환하지 않았습니다.");
  return interaction.output_text;
}

/* ── 3뷰 착용 이미지 생성 ──────────────────────────────────── */

export interface TryOnOptions {
  prompt: string;
  quality: QualityKey;
  /** 소비자 전신 사진 (data URL) */
  personImage: string;
  /** 제품 디스플레이컷 (data URL) */
  productImage: string;
}

export async function generateTryOn(
  creds: Credentials,
  { prompt, quality, personImage, productImage }: TryOnOptions,
): Promise<string> {
  const key = resolveKey(creds);
  const person = splitDataUrl(personImage);
  const product = splitDataUrl(productImage);

  if (creds.provider === "openai") {
    const client = new OpenAI({ apiKey: key });
    const files = await Promise.all([
      toFile(Buffer.from(person.base64, "base64"), "person.jpg", { type: person.mimeType }),
      toFile(Buffer.from(product.base64, "base64"), "product.jpg", { type: product.mimeType }),
    ]);
    const response = await client.images.edit({
      model: MODELS.openai.image,
      image: files, // 첫 장이 사람, 둘째 장이 제품 — 프롬프트의 REFERENCE 1/2 와 같은 순서
      prompt,
      size: OPENAI_SHEET_SIZE,
      quality: quality === "pro" ? "high" : "medium",
      // 얼굴을 지켜야 하는 앱이라 input_fidelity 를 항상 high 로 둔다.
      // (입력 토큰이 늘어나므로 pricing.ts 의 할증에 반영되어 있다.)
      input_fidelity: "high",
      // gpt-image-2 는 투명 배경을 거부한다. 어차피 흰 배경으로 받는다.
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
      // 이미지 앞에 라벨 텍스트를 끼워 어느 쪽이 사람인지 못 박는다.
      // 순서만으로 두면 모델이 제품 사진의 모델을 주인공으로 삼는 일이 생긴다.
      { type: "text", text: "REFERENCE 1 — THE PERSON (keep this face and this body):" },
      { type: "image", mime_type: person.mimeType, data: person.base64 },
      { type: "text", text: "REFERENCE 2 — THE PRODUCT (reproduce this item exactly):" },
      { type: "image", mime_type: product.mimeType, data: product.base64 },
    ],
    response_format: {
      type: "image",
      aspect_ratio: SHEET_ASPECT,
      image_size: quality === "pro" ? "2K" : "1K",
    },
  });
  const output = interaction.output_image;
  if (!output?.data) {
    throw new Error(
      "모델이 이미지를 반환하지 않았습니다. 사람이 담긴 사진이라 안전 정책에 걸렸을 수 있습니다. 다른 사진으로 시도해 보세요.",
    );
  }
  return `data:${output.mime_type ?? "image/png"};base64,${output.data}`;
}
