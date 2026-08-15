import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import { NextResponse } from "next/server";
import { describeApiError } from "@/lib/errors";
import { MODEL_CANDIDATES } from "@/lib/modelFallback";
import { resolveKey } from "@/lib/providers";
import type { Provider } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * 이 키로 실제 쓸 수 있는 모델을 조회한다.
 *
 * 모델 ID 는 계정 등급·지역·정책에 따라 다르고 문서보다 빨리 바뀐다.
 * "이 계정에서 해당 모델을 쓸 수 없습니다"를 만났을 때 추측 대신 목록을 보고
 * 환경변수(GEMINI_IMAGE_MODEL_PRO 등)로 지정할 수 있게 하는 진단용 경로다.
 */

interface Body {
  provider?: Provider;
  apiKey?: string;
}

const IMAGE_HINT = /image|banana|imagen/i;

export async function POST(request: Request) {
  const { provider = "gemini", apiKey } = (await request.json()) as Body;

  try {
    const key = resolveKey({ provider, apiKey });
    const names: string[] = [];

    if (provider === "openai") {
      const client = new OpenAI({ apiKey: key });
      for await (const model of client.models.list()) names.push(model.id);
    } else {
      const ai = new GoogleGenAI({ apiKey: key });
      for await (const model of await ai.models.list()) {
        // "models/gemini-3-pro-image" 처럼 접두사가 붙어 오므로 떼어낸다.
        const name = model.name?.replace(/^models\//, "");
        if (name) names.push(name);
      }
    }

    names.sort((a, b) => a.localeCompare(b));
    const wanted =
      provider === "openai"
        ? [...MODEL_CANDIDATES.openai.analysis, ...MODEL_CANDIDATES.openai.image]
        : [
            ...MODEL_CANDIDATES.gemini.analysis,
            ...MODEL_CANDIDATES.gemini.imagePro,
            ...MODEL_CANDIDATES.gemini.imageStandard,
          ];

    return NextResponse.json({
      total: names.length,
      all: names,
      image: names.filter((n) => IMAGE_HINT.test(n)),
      // 앱이 쓰려는 모델 중 실제로 이 키에 있는 것
      usable: [...new Set(wanted)].filter((n) => names.includes(n)),
      missing: [...new Set(wanted)].filter((n) => !names.includes(n)),
    });
  } catch (error) {
    return NextResponse.json({ error: describeApiError(error, provider) }, { status: 500 });
  }
}
