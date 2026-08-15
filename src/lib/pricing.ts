import type { Provider, QualityKey } from "./types";

/**
 * 예상 비용 계산.
 *
 * 단가는 2026-08 기준 공식 가격표이고, 분석은 토큰 수를 추정해 곱하므로
 * 실제 청구액과 몇 원 단위로는 다를 수 있다. UI 에는 항상 "예상"으로 표기한다.
 */

/** 2026-08-15 기준. .env 의 NEXT_PUBLIC_USD_KRW 로 덮어쓸 수 있다. */
export const USD_KRW = Number(process.env.NEXT_PUBLIC_USD_KRW) || 1414;

/** 달러/100만 토큰 */
export const TOKEN_RATES: Record<Provider, { input: number; output: number }> = {
  gemini: { input: 0.75, output: 3.75 }, // gemini-3.7-flash
  openai: { input: 2.0, output: 12.0 }, // gpt-5.6-terra
};

/**
 * 착장 분석 1회의 토큰 추정치.
 * 입력 = 시스템 프롬프트 + 축소된 사진, 출력 = 아이템 7~9개의 상세 JSON.
 */
const ANALYSIS_TOKENS = { input: 2500, output: 3000 };

/** 이미지 1장당 달러. 세로(착용컷)와 정방(제품컷)의 단가가 다를 수 있다. */
export const IMAGE_RATES: Record<
  Provider,
  Record<QualityKey, { portrait: number; square: number }>
> = {
  gemini: {
    // gemini-3.1-flash-image 1K / gemini-3-pro-image 2K — 비율과 무관하게 동일
    standard: { portrait: 0.067, square: 0.067 },
    pro: { portrait: 0.134, square: 0.134 },
  },
  openai: {
    // gpt-image-2 medium / high (1024x1536 · 1024x1024)
    standard: { portrait: 0.041, square: 0.053 },
    pro: { portrait: 0.165, square: 0.211 },
  },
};

/**
 * OpenAI 는 이미지 생성 요청의 입력(참조 사진 + 프롬프트)도 토큰으로 과금한다.
 * 참조 사진 약 1,000 이미지 토큰($8/1M) + 프롬프트 약 800 텍스트 토큰($5/1M).
 */
const IMAGE_INPUT_SURCHARGE: Record<Provider, number> = {
  gemini: 0,
  openai: 0.012,
};

export function analysisCostUsd(provider: Provider) {
  const rate = TOKEN_RATES[provider];
  return (
    (ANALYSIS_TOKENS.input * rate.input) / 1_000_000 +
    (ANALYSIS_TOKENS.output * rate.output) / 1_000_000
  );
}

export function imageCostUsd(provider: Provider, quality: QualityKey, portrait: boolean) {
  const rate = IMAGE_RATES[provider][quality];
  return (portrait ? rate.portrait : rate.square) + IMAGE_INPUT_SURCHARGE[provider];
}

export interface RunEstimate {
  analysis: number;
  hero: number;
  items: number;
  total: number;
}

/** 포스터 한 장(착용컷 1 + 제품컷 N)을 만드는 데 드는 예상 비용. */
export function estimateRun(
  provider: Provider,
  quality: QualityKey,
  itemCount: number,
  includeAnalysis = false,
): RunEstimate {
  const analysis = includeAnalysis ? analysisCostUsd(provider) : 0;
  const hero = imageCostUsd(provider, quality, true);
  const items = imageCostUsd(provider, quality, false) * itemCount;
  return { analysis, hero, items, total: analysis + hero + items };
}

export function toKrw(usd: number) {
  return usd * USD_KRW;
}

/** ₩ 표기. 10원 미만은 소수점 없이 반올림해 "약 ₩8" 처럼 보여준다. */
export function formatKrw(usd: number) {
  const won = Math.round(toKrw(usd));
  return `₩${won.toLocaleString("ko-KR")}`;
}

export function formatUsd(usd: number) {
  return `$${usd.toFixed(usd < 1 ? 3 : 2)}`;
}
