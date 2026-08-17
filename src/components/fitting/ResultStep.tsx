"use client";

import { useEffect, useState } from "react";
import { FIT_ASPECTS, VIEW_PRESETS } from "@/lib/fitting/aspects";
import { composeExport, downloadDataUrl } from "@/lib/fitting/compose";
import { sheetCostUsd } from "@/lib/fitting/pricing";
import { useFittingStore } from "@/lib/fitting/store";
import { formatKrw } from "@/lib/pricing";

function safeFilename(value: string) {
  return value.replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 40) || "fitting";
}

export function ResultStep() {
  const {
    sheet,
    sheetDemo,
    generating,
    products,
    aspect,
    setAspect,
    view,
    setView,
    generate,
    backToReview,
    reset,
    quality,
    keys,
  } = useFittingStore();

  const [preview, setPreview] = useState<string>();
  const [composing, setComposing] = useState(false);
  const [exportError, setExportError] = useState<string>();

  const aspectPreset = FIT_ASPECTS.find((a) => a.key === aspect) ?? FIT_ASPECTS[0];

  // 비율·뷰를 바꿀 때마다 실제 내보낼 그림을 그대로 미리 만들어 보여준다.
  // 미리보기와 저장본이 같은 코드를 지나므로 "화면과 다른 파일"이 나올 수 없다.
  useEffect(() => {
    if (!sheet) {
      setPreview(undefined);
      return;
    }
    let cancelled = false;
    setComposing(true);
    composeExport({ image: sheet, aspect: aspectPreset, view })
      .then((dataUrl) => {
        if (!cancelled) setPreview(dataUrl);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setExportError(error instanceof Error ? error.message : "미리보기를 만들지 못했습니다.");
        }
      })
      .finally(() => {
        if (!cancelled) setComposing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sheet, aspectPreset, view]);

  const handleDownload = () => {
    if (!preview) return;
    setExportError(undefined);
    try {
      // 여러 개를 함께 입혔으면 대표 이름 하나 + 개수로 파일명을 만든다.
      const first = products[0]?.info.attributes.nameKo ?? "fitting";
      const name = safeFilename(products.length > 1 ? `${first}_외${products.length - 1}` : first);
      const viewLabel = VIEW_PRESETS.find((v) => v.key === view)?.labelKo ?? "";
      downloadDataUrl(preview, `${name}_${viewLabel}_${aspectPreset.ratio.replace(":", "x")}.png`);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "PNG 저장에 실패했습니다.");
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl py-8">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-2xl text-ink">4. 결과</h2>
        <div className="flex gap-3 text-xs">
          <button type="button" onClick={backToReview} className="text-ink-soft underline hover:text-ink">
            제품 정보 고치기
          </button>
          <button type="button" onClick={reset} className="text-ink-soft underline hover:text-ink">
            처음부터 다시
          </button>
        </div>
      </div>

      {generating && (
        <div className="mt-6 flex aspect-[16/9] w-full items-center justify-center overflow-hidden rounded-3xl border border-line bg-white">
          <div className="shimmer relative w-full overflow-hidden">
            <p className="py-24 text-center text-sm text-ink-soft">
              3뷰 착용 이미지를 만들고 있습니다…
              <br />
              <span className="text-xs text-ink-faint">보통 30초~1분 걸립니다.</span>
            </p>
          </div>
        </div>
      )}

      {!generating && sheet && (
        <>
          {sheetDemo && (
            <p className="mt-4 rounded-xl bg-[#fdf4e8] px-4 py-3 text-xs leading-relaxed text-[#8a6534]">
              <strong className="font-semibold">데모 이미지</strong>입니다. API 키를 넣으면 실제
              사진으로 생성됩니다. 비율 선택과 PNG 저장은 지금도 그대로 동작합니다.
            </p>
          )}

          <figure className="mt-6 overflow-hidden rounded-3xl border border-line bg-white">
            <img src={sheet} alt="3뷰 착용 이미지" className="w-full" />
            <figcaption className="flex justify-between border-t border-line px-4 py-2.5 text-[11px] text-ink-faint">
              <span>왼쪽부터 정면 · 뒷면 · 우측면</span>
              <span>
                {quality === "pro" ? "프로" : "스탠다드"} 화질 · 사용 비용 약{" "}
                {formatKrw(sheetDemo ? 0 : sheetCostUsd(keys.provider, quality))}
              </span>
            </figcaption>
          </figure>

          <div className="mt-8 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
            <section className="item-card p-5">
              <h3 className="text-sm font-bold text-ink">내보내기</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                고른 조각을 자르지 않고 흰 여백을 채워 비율에 맞춥니다.
              </p>

              <span className="mt-4 block text-[11px] font-medium text-ink-faint">잘라낼 컷</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {VIEW_PRESETS.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => setView(v.key)}
                    className={`rounded-full border px-3.5 py-2 text-xs font-medium transition ${
                      view === v.key
                        ? "border-ink bg-ink text-linen"
                        : "border-line bg-white text-ink-soft hover:bg-linen"
                    }`}
                  >
                    {v.labelKo}
                  </button>
                ))}
              </div>

              <span className="mt-5 block text-[11px] font-medium text-ink-faint">비율</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {FIT_ASPECTS.map((a) => (
                  <button
                    key={a.key}
                    type="button"
                    onClick={() => setAspect(a.key)}
                    className={`rounded-2xl border px-3.5 py-2 text-left text-xs transition ${
                      aspect === a.key
                        ? "border-ink bg-ink text-linen"
                        : "border-line bg-white text-ink-soft hover:bg-linen"
                    }`}
                  >
                    <span className="block font-semibold">
                      {a.ratio} {a.labelKo}
                    </span>
                    <span className="block opacity-70">
                      {a.useKo} · {a.width}×{a.height}
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={!preview || composing}
                onClick={handleDownload}
                className="mt-6 w-full rounded-full bg-ink px-6 py-3.5 text-sm font-semibold text-linen transition hover:bg-[#2c261e] disabled:cursor-not-allowed disabled:bg-[#cdc5b8]"
              >
                PNG 저장 ({aspectPreset.width}×{aspectPreset.height})
              </button>

              <button
                type="button"
                onClick={() => void generate()}
                className="mt-2 w-full rounded-full border border-line px-6 py-3 text-xs text-ink-soft transition hover:bg-linen"
              >
                다시 생성 (추가 {formatKrw(sheetCostUsd(keys.provider, quality))})
              </button>

              {exportError && (
                <p className="mt-3 rounded-xl bg-[#fbeae4] px-4 py-3 text-xs text-[#9d4b2c]">
                  {exportError}
                </p>
              )}
            </section>

            <section>
              <span className="block text-[11px] font-medium text-ink-faint">미리보기</span>
              <div className="mt-2 overflow-hidden rounded-2xl border border-line bg-[#efe9df] p-3">
                {preview ? (
                  <img
                    src={preview}
                    alt="내보내기 미리보기"
                    className="mx-auto max-h-[420px] w-auto shadow-sm"
                  />
                ) : (
                  <p className="py-16 text-center text-xs text-ink-faint">
                    {composing ? "만드는 중…" : "미리보기 없음"}
                  </p>
                )}
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-ink-faint">
                한 컷만 고르면 시트를 가로 3등분해 잘라냅니다. 인물이 3등분 경계에 걸쳤다면
                3뷰 전체로 저장하고 편집기에서 잘라 주세요.
              </p>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
