import { NextResponse } from "next/server";
import { buildHeroPrompt, buildItemPrompt } from "@/lib/prompts";
import { describeApiError, withRetry } from "@/lib/errors";
import { generateImage, hasBuiltinKey } from "@/lib/providers";
import { mockImage } from "@/lib/mock";
import type { OutfitItem, PersonProfile, Provider, QualityKey } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

interface Body {
  kind: "hero" | "item";
  /** 원본 업로드 사진 (data URL) — 색·패턴의 근거가 되는 참조 이미지 */
  sourceImage: string;
  quality: QualityKey;
  provider?: Provider;
  apiKey?: string;
  person?: PersonProfile;
  items?: OutfitItem[];
  item?: OutfitItem;
}

export async function POST(request: Request) {
  const body = (await request.json()) as Body;
  const { kind, sourceImage, quality, provider = "gemini", apiKey } = body;

  try {
    if (!sourceImage) {
      return NextResponse.json({ error: "원본 이미지가 없습니다." }, { status: 400 });
    }

    if (!apiKey?.trim() && provider === "gemini" && !hasBuiltinKey()) {
      const label = kind === "hero" ? "MODEL" : (body.item?.label ?? "ITEM");
      const hex = kind === "hero" ? "#7d8ba3" : (body.item?.attributes.colorHex ?? "#b0a89a");
      return NextResponse.json({ image: mockImage(label, hex, kind === "hero") });
    }

    let prompt: string;
    if (kind === "hero") {
      if (!body.person || !body.items) {
        return NextResponse.json({ error: "인물 정보가 없습니다." }, { status: 400 });
      }
      prompt = buildHeroPrompt(body.person, body.items);
    } else {
      if (!body.item) {
        return NextResponse.json({ error: "아이템 정보가 없습니다." }, { status: 400 });
      }
      prompt = buildItemPrompt(body.item);
    }

    const image = await withRetry(() =>
      generateImage(
        { provider, apiKey },
        { prompt, portrait: kind === "hero", quality, sourceImage },
      ),
    );

    return NextResponse.json({ image });
  } catch (error) {
    return NextResponse.json({ error: describeApiError(error, provider) }, { status: 500 });
  }
}
