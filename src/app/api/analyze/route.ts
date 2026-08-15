import { NextResponse } from "next/server";
import { describeApiError, withRetry } from "@/lib/errors";
import { analyzeOutfit, hasBuiltinKey } from "@/lib/providers";
import { mockAnalysis } from "@/lib/mock";
import type { AnalysisResult, OutfitItem, Provider } from "@/lib/types";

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
      return NextResponse.json({ error: "이미지가 없습니다." }, { status: 400 });
    }

    // 내장 키도 없고 사용자 키도 없으면 데모 데이터로 UI 를 둘러볼 수 있게 한다.
    if (!apiKey?.trim() && provider === "gemini" && !hasBuiltinKey()) {
      return NextResponse.json({ ...mockAnalysis(), demo: true });
    }

    const raw = await withRetry(() => analyzeOutfit({ provider, apiKey }, image));
    const parsed = JSON.parse(raw) as Omit<AnalysisResult, "items"> & {
      items: Array<Omit<OutfitItem, "id" | "status">>;
    };

    const result: AnalysisResult = {
      ...parsed,
      items: parsed.items.map((item, index) => ({
        ...item,
        id: `item-${index}-${item.category.replace(/\W+/g, "").toLowerCase()}`,
        status: "idle",
      })),
    };

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: describeApiError(error, provider) }, { status: 500 });
  }
}
