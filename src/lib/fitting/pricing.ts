import { IMAGE_RATES, TOKEN_RATES } from "../pricing";
import type { Provider, QualityKey } from "../types";

/**
 * 트라이온은 버튼 한 번에 이미지 1장이라 계산이 단순하지만, 룩북 앱과 두 군데가 다르다.
 *   1. 분석 대상이 착장 전체가 아니라 제품 하나라서 토큰이 훨씬 적다.
 *   2. 참조 이미지가 두 장이고 OpenAI 는 input_fidelity: high 로 보내므로 입력 할증이 크다.
 * 그래서 단가표(../pricing)는 공유하고 추정치만 여기서 따로 잡는다.
 */

/** 제품 1개 스펙시트. 입력 = 시스템 프롬프트 + 축소된 사진, 출력 = 짧은 JSON. */
const PRODUCT_ANALYSIS_TOKENS = { input: 1800, output: 900 };

/**
 * 이미지 생성 요청의 입력 과금(달러/장).
 * Gemini 는 참조 이미지를 따로 청구하지 않는다. OpenAI 는 참조 사진 2장 + 긴 프롬프트에
 * input_fidelity: high 가 얹히므로 룩북 앱(0.012)보다 크게 잡는다.
 */
const INPUT_SURCHARGE: Record<Provider, number> = {
  gemini: 0,
  openai: 0.03,
};

export function productAnalysisCostUsd(provider: Provider) {
  const rate = TOKEN_RATES[provider];
  return (
    (PRODUCT_ANALYSIS_TOKENS.input * rate.input) / 1_000_000 +
    (PRODUCT_ANALYSIS_TOKENS.output * rate.output) / 1_000_000
  );
}

/**
 * 3뷰 시트 1장의 값. 가로 1536×1024 는 세로 1024×1536 과 픽셀 수가 같아
 * 단가표의 portrait 값을 그대로 쓴다. Gemini 는 비율과 무관하게 동일하다.
 */
export function sheetCostUsd(provider: Provider, quality: QualityKey) {
  return IMAGE_RATES[provider][quality].portrait + INPUT_SURCHARGE[provider];
}

export interface FittingEstimate {
  analysis: number;
  sheet: number;
  total: number;
}

export function estimateFitting(
  provider: Provider,
  quality: QualityKey,
  includeAnalysis: boolean,
): FittingEstimate {
  const analysis = includeAnalysis ? productAnalysisCostUsd(provider) : 0;
  const sheet = sheetCostUsd(provider, quality);
  return { analysis, sheet, total: analysis + sheet };
}
