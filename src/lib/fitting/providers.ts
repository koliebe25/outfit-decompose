import { GoogleGenAI } from "@google/genai";
import OpenAI, { toFile } from "openai";
import { MODEL_CANDIDATES, withModelFallback } from "../modelFallback";
import { resolveKey, splitDataUrl, type Credentials } from "../providers";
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
    const response = await withModelFallback(MODEL_CANDIDATES.openai.analysis, (model) =>
      client.responses.create({
        model,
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
      }),
    );
    if (!response.output_text) throw new Error("모델이 텍스트를 반환하지 않았습니다.");
    return response.output_text;
  }

  const ai = new GoogleGenAI({ apiKey: key });
  const { mimeType, base64 } = splitDataUrl(productImage);
  const interaction = await withModelFallback(MODEL_CANDIDATES.gemini.analysis, (model) =>
    ai.interactions.create({
      model,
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
    }),
  );
  if (!interaction.output_text) throw new Error("모델이 텍스트를 반환하지 않았습니다.");
  return interaction.output_text;
}

/* ── 3뷰 착용 이미지 생성 ──────────────────────────────────── */

export interface TryOnOptions {
  prompt: string;
  quality: QualityKey;
  /** 소비자 전신 사진 (data URL) */
  personImage: string;
  /** 제품 디스플레이컷들 (data URL). 프롬프트의 PRODUCT 1..N 순서와 같아야 한다. */
  productImages: string[];
}

export async function generateTryOn(
  creds: Credentials,
  { prompt, quality, personImage, productImages }: TryOnOptions,
): Promise<string> {
  const key = resolveKey(creds);
  const person = splitDataUrl(personImage);
  const products = productImages.map(splitDataUrl);

  if (creds.provider === "openai") {
    const client = new OpenAI({ apiKey: key });
    const files = await Promise.all([
      toFile(Buffer.from(person.base64, "base64"), "person.jpg", { type: person.mimeType }),
      ...products.map((product, index) =>
        toFile(Buffer.from(product.base64, "base64"), `product-${index + 1}.jpg`, {
          type: product.mimeType,
        }),
      ),
    ]);
    const response = await withModelFallback(MODEL_CANDIDATES.openai.image, (model) =>
      client.images.edit({
        model,
        // 첫 장이 사람, 그 뒤가 제품 — 프롬프트의 REFERENCE 번호와 같은 순서.
        // GPT 이미지 모델은 참조 이미지를 16장까지 받는다.
        image: files,
        prompt,
        size: OPENAI_SHEET_SIZE,
        quality: quality === "pro" ? "high" : "medium",
        // input_fidelity 를 붙이지 않는다. SDK 타입에는 있지만 gpt-image-2 는 실제로 거부한다.
        //   The model 'gpt-image-2' does not support the 'input_fidelity' parameter.
        // 얼굴 유지는 프롬프트의 IDENTITY 절이 담당한다.
        // gpt-image-2 는 투명 배경도 거부한다. 어차피 흰 배경으로 받는다.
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
        // 이미지 앞에 라벨 텍스트를 끼워 어느 쪽이 사람인지 못 박는다.
        // 순서만으로 두면 모델이 제품 사진의 모델을 주인공으로 삼는 일이 생긴다.
        { type: "text", text: "REFERENCE 1 — THE PERSON (keep this face and this body):" },
        { type: "image", mime_type: person.mimeType, data: person.base64 },
        ...products.flatMap((product, index) => [
          {
            type: "text" as const,
            text: `REFERENCE ${index + 2} — PRODUCT ${index + 1} (reproduce this item exactly):`,
          },
          { type: "image" as const, mime_type: product.mimeType, data: product.base64 },
        ]),
      ],
      response_format: {
        type: "image",
        aspect_ratio: SHEET_ASPECT,
        image_size: quality === "pro" ? "2K" : "1K",
      },
    }),
  );
  const output = interaction.output_image;
  if (!output?.data) {
    throw new Error(
      "모델이 이미지를 반환하지 않았습니다. 사람이 담긴 사진이라 안전 정책에 걸렸을 수 있습니다. 다른 사진으로 시도해 보세요.",
    );
  }
  return `data:${output.mime_type ?? "image/png"};base64,${output.data}`;
}
