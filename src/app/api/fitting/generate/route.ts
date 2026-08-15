import { NextResponse } from "next/server";
import { describeApiError, withRetry } from "@/lib/errors";
import { hasBuiltinKey } from "@/lib/providers";
import { generateTryOn } from "@/lib/fitting/providers";
import { buildTryOnPrompt } from "@/lib/fitting/prompts";
import { mockSheet } from "@/lib/fitting/mock";
import type { ProductInfo } from "@/lib/fitting/types";
import type { Provider, QualityKey } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

interface Body {
  personImage?: string;
  productImage?: string;
  product?: ProductInfo;
  note?: string;
  quality?: QualityKey;
  provider?: Provider;
  apiKey?: string;
}

export async function POST(request: Request) {
  const {
    personImage,
    productImage,
    product,
    note,
    quality = "pro",
    provider = "gemini",
    apiKey,
  } = (await request.json()) as Body;

  try {
    if (!personImage) {
      return NextResponse.json({ error: "인물 사진이 없습니다." }, { status: 400 });
    }
    if (!productImage || !product) {
      return NextResponse.json({ error: "제품 정보가 없습니다." }, { status: 400 });
    }

    if (!apiKey?.trim() && provider === "gemini" && !hasBuiltinKey()) {
      return NextResponse.json({
        image: mockSheet(product.attributes.colorHex),
        demo: true,
      });
    }

    const prompt = buildTryOnPrompt({ product, note });
    const image = await withRetry(() =>
      generateTryOn({ provider, apiKey }, { prompt, quality, personImage, productImage }),
    );

    return NextResponse.json({ image });
  } catch (error) {
    return NextResponse.json({ error: describeApiError(error, provider) }, { status: 500 });
  }
}
