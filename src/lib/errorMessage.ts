/**
 * SDK 가 진짜 사유를 어디에 넣는지가 회사마다 다르다.
 * Gemini SDK 는 error.message 에 `API error occurred: {"httpMeta":…}` 같은 껍데기만 담고
 * 진짜 사유는 error.body(JSON 문자열)에 넣는다. 그대로 노출하면 사용자가
 * "키가 틀렸다"는 사실을 알 수 없으므로 body 를 먼저 본다.
 *
 * errors.ts 와 modelFallback.ts 가 함께 쓰므로 순환 참조를 피해 여기 따로 둔다.
 */
export function messageOf(error: unknown): string {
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

export function statusOf(error: unknown): number | undefined {
  return (error as { status?: number })?.status;
}
