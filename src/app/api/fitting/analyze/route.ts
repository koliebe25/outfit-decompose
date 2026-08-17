import { NextResponse } from "next/server";
import { describeApiError, withRetry } from "@/lib/errors";
import { hasBuiltinKey } from "@/lib/providers";
import { analyzeProduct } from "@/lib/fitting/providers";
import { mockProduct } from "@/lib/fitting/mock";
import type { ProductInfo } from "@/lib/fitting/types";
import type { Provider } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 120;

interface Body {
  image?: string;
  provider?: Provider;
  apiKey?: string;
}

export async function POST(request: Request) {
  const { image, provider = "gemini", apiKey } = (await request.json()) as Body;

  try {
    if (!image) {
      return NextResponse.json({ error: "제품 이미지가 없습니다." }, { status: 400 });
    }

    // 내장 키도 없고 사용자 키도 없으면 데모 데이터로 전체 흐름을 둘러볼 수 있게 한다.
    if (!apiKey?.trim() && provider === "gemini" && !hasBuiltinKey()) {
      return NextResponse.json(mockProduct());
    }

    const raw = await withRetry(() => analyzeProduct({ provider, apiKey }, image));
    return NextResponse.json(JSON.parse(raw) as ProductInfo);
  } catch (error) {
    return NextResponse.json({ error: describeApiError(error, provider) }, { status: 500 });
  }
}
