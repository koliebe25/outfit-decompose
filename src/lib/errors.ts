import { KeyError } from "./providers";
import type { Provider } from "./types";

/**
 * 429 는 성격이 전혀 다른 세 가지가 섞여 있다.
 * 기다리면 풀리는 것과, 사용자가 콘솔에서 조치해야만 풀리는 것을 구분해야
 * 무의미한 재시도로 시간을 버리지 않는다.
 */
type QuotaKind = "spendCap" | "freeTier" | "insufficientCredit" | null;

/**
 * Gemini SDK 는 error.message 에 `API error occurred: {"httpMeta":…}` 같은 껍데기만 담고
 * 진짜 사유는 error.body(JSON 문자열)에 넣는다. 그대로 노출하면 사용자가
 * "키가 틀렸다"는 사실을 알 수 없으므로 body 를 먼저 본다.
 */
function messageOf(error: unknown) {
  const err = (error ?? {}) as {
    message?: string;
    body?: string;
    error?: { message?: string };
  };

  if (typeof err.body === "string") {
    try {
      const parsed = JSON.parse(err.body);
      const first = Array.isArray(parsed) ? parsed[0] : parsed;
      const detail = first?.error?.message ?? first?.message;
      if (detail) return String(detail);
    } catch {
      // JSON 이 아니면 아래의 일반 경로로 넘어간다.
    }
  }

  return err.error?.message ?? err.message ?? "";
}

function statusOf(error: unknown) {
  return (error as { status?: number })?.status;
}

export function quotaKind(error: unknown): QuotaKind {
  if (statusOf(error) !== 429) return null;
  const message = messageOf(error);
  if (/spending cap|spend cap/i.test(message)) return "spendCap";
  if (/free_tier|limit: 0/i.test(message)) return "freeTier";
  if (/insufficient_quota|exceeded your current quota|billing/i.test(message)) {
    return "insufficientCredit";
  }
  return null;
}

/** 재시도해도 절대 통과하지 않는 오류인가. */
export function isPermanent(error: unknown) {
  return Boolean(quotaKind(error)) || error instanceof KeyError;
}

export function describeApiError(error: unknown, provider: Provider = "gemini"): string {
  if (error instanceof KeyError) return error.message;

  const status = statusOf(error);
  const message = messageOf(error);
  const setKey = "설정(⚙︎)에서 본인 API 키를 입력하면 계속 사용할 수 있습니다.";

  switch (quotaKind(error)) {
    case "spendCap":
      return `프로젝트의 월 지출 한도(spending cap)를 초과했습니다. ai.studio/spend 에서 한도를 올리거나, ${setKey}`;
    case "insufficientCredit":
      return `${provider === "openai" ? "OpenAI" : "Gemini"} 계정의 크레딧이 부족합니다. 결제를 확인하거나, ${setKey}`;
    case "freeTier":
      return `이미지 생성 모델은 무료 등급에서 쓸 수 없습니다. 결제를 연결하거나, ${setKey}`;
  }

  if (status === 429) return "요청이 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.";

  // Gemini 는 잘못된 키를 401 이 아니라 400 INVALID_ARGUMENT 로 돌려준다.
  if (status === 401 || status === 403 || /API key not valid|API_KEY_INVALID|Incorrect API key/i.test(message)) {
    return `API 키가 유효하지 않습니다. 키를 다시 확인해 주세요. ${setKey}`;
  }
  if (status === 400 && /model/i.test(message)) {
    return `이 계정에서 해당 모델을 쓸 수 없습니다. (${message.slice(0, 120)})`;
  }
  return message || "요청에 실패했습니다.";
}

/** 일시적인 429/5xx 는 지수 백오프로 재시도한다. */
export async function withRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (isPermanent(error)) break;
      const status = statusOf(error);
      const retryable = status === 429 || status === 500 || status === 503 || status === undefined;
      if (!retryable || attempt === attempts - 1) break;
      await new Promise((r) => setTimeout(r, 1200 * 2 ** attempt));
    }
  }
  throw lastError;
}
