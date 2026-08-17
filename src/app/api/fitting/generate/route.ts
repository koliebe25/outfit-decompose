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

/** 이미지 생성 모델이 받는 참조 이미지 상한(사람 1 + 제품 N). */
const MAX_PRODUCTS = 8;

interface Body {
  personImage?: string;
  /** 제품 디스플레이컷들 (data URL). products 와 같은 순서. */
  productImages?: string[];
  products?: ProductInfo[];
  note?: string;
  quality?: QualityKey;
  provider?: Provider;
  apiKey?: string;
}

export async function POST(request: Request) {
  const {
    personImage,
    productImages,
    products,
    note,
    quality = "standard",
    provider = "gemini",
    apiKey,
  } = (await request.json()) as Body;

  try {
    if (!personImage) {
      return NextResponse.json({ error: "인물 사진이 없습니다." }, { status: 400 });
    }
    if (!products?.length || !productImages?.length) {
      return NextResponse.json({ error: "제품 정보가 없습니다." }, { status: 400 });
    }
    if (products.length !== productImages.length) {
      return NextResponse.json(
        { error: "제품 정보와 이미지 개수가 맞지 않습니다." },
        { status: 400 },
      );
    }
    if (products.length > MAX_PRODUCTS) {
      return NextResponse.json(
        { error: `한 번에 최대 ${MAX_PRODUCTS}개까지 입어볼 수 있습니다.` },
        { status: 400 },
      );
    }

    if (!apiKey?.trim() && provider === "gemini" && !hasBuiltinKey()) {
      return NextResponse.json({
        image: mockSheet(products[0].attributes.colorHex),
        demo: true,
      });
    }

    const prompt = buildTryOnPrompt({ products, note });
    const image = await withRetry(() =>
      generateTryOn({ provider, apiKey }, { prompt, quality, personImage, productImages }),
    );

    return NextResponse.json({ image });
  } catch (error) {
    return NextResponse.json({ error: describeApiError(error, provider) }, { status: 500 });
  }
}
