import { messageOf } from "./errorMessage";

/**
 * 모델 ID 는 계정 등급·지역·정책에 따라 쓸 수 있는 것이 다르고, 이름도 자주 바뀐다.
 * 하나만 박아두면 "이 계정에서 해당 모델을 쓸 수 없습니다"에서 앱이 통째로 멈춘다.
 *
 * 그래서 후보를 순서대로 두고, **모델이 없거나 그 파라미터를 지원하지 않는다는 오류일 때만**
 * 다음 후보로 넘어간다. 키가 틀렸거나 한도를 초과한 오류는 다음 후보에서도 똑같이 실패하므로
 * 그대로 던진다.
 *
 * 환경변수를 지정하면 그것이 언제나 첫 번째 후보다.
 */
function candidates(configured: string | undefined, ...fallbacks: string[]) {
  const list = [configured?.trim(), ...fallbacks].filter(
    (value): value is string => Boolean(value),
  );
  return [...new Set(list)];
}

/**
 * 기본값은 **각 계열에서 가장 싼 티어**다 (Gemini flash-lite / OpenAI nano·mini).
 * 화질을 올리고 싶으면 화면의 "프로" 토글을 쓰거나 환경변수로 모델을 지정한다.
 */
export const MODEL_CANDIDATES = {
  gemini: {
    // flash-lite 계열이 가장 싸다. 마지막의 3.7-flash 는 lite 가 없는 계정용 대비책.
    analysis: candidates(
      process.env.GEMINI_ANALYSIS_MODEL,
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
      "gemini-2.5-flash-lite",
      "gemini-3.7-flash",
    ),
    // 프로 = Nano Banana 2 Pro. 같은 모델이 nano-banana-pro-preview 별칭으로
    // 노출되는 계정이 있어 바로 뒤에 둔다.
    imagePro: candidates(
      process.env.GEMINI_IMAGE_MODEL_PRO,
      "gemini-3-pro-image",
      "nano-banana-pro-preview",
      "gemini-3.1-flash-image",
      "gemini-2.5-flash-image",
    ),
    // 스탠다드 = Nano Banana 2 Lite. 앱의 기본 화질이라 평소에는 이것이 돈다.
    imageStandard: candidates(
      process.env.GEMINI_IMAGE_MODEL_STANDARD,
      "gemini-3.1-flash-lite-image",
      "gemini-3.1-flash-image",
      "gemini-2.5-flash-image",
    ),
  },
  openai: {
    // nano 계열이 가장 싸다. 셋 다 이미지 입력과 json_schema 를 받는다.
    analysis: candidates(
      process.env.OPENAI_ANALYSIS_MODEL,
      "gpt-5.4-nano",
      "gpt-5-nano",
      "gpt-4.1-nano",
      "gpt-5.6-terra",
    ),
    // gpt-image-1-mini 가 가장 싸고, 참조 이미지 여러 장도 받는다.
    image: candidates(
      process.env.OPENAI_IMAGE_MODEL,
      "gpt-image-1-mini",
      "gpt-image-2",
      "gpt-image-1",
    ),
  },
};

/** 이 오류가 "다른 모델이면 될 수도 있다"는 뜻인가. */
export function isModelUnavailable(error: unknown) {
  const message = messageOf(error);
  if (!message) return false;
  return (
    /model/i.test(message) &&
    /not found|not supported|does not support|does not exist|unsupported|no access|not available|권한|찾을 수 없/i.test(
      message,
    )
  );
}

/**
 * 후보를 순서대로 시도한다. 마지막 후보까지 실패하면 마지막 오류를 그대로 던져
 * 사용자에게는 늘 그렇듯 사람이 읽을 수 있는 안내가 나가게 한다.
 */
export async function withModelFallback<T>(
  models: string[],
  run: (model: string) => Promise<T>,
): Promise<T> {
  let lastError: unknown;
  for (const model of models) {
    try {
      return await run(model);
    } catch (error) {
      lastError = error;
      if (!isModelUnavailable(error)) throw error;
    }
  }
  throw lastError;
}
