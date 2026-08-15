"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { ASPECT_ORDER, ASPECT_PRESETS, baseHeightOf } from "@/lib/layout";
import { exportPoster } from "@/lib/exporters";
import { formatKrw, imageCostUsd } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { AttributePanel } from "./AttributePanel";
import { PosterCanvas } from "./PosterCanvas";

export function ResultView() {
  const {
    analysis,
    items,
    heroImage,
    heroStatus,
    aspect,
    setAspect,
    generating,
    regenerateHero,
    reset,
    error,
    quality,
    keys,
  } = useStore();

  const posterRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string>();

  const preset = ASPECT_PRESETS[aspect];
  const baseHeight = baseHeightOf(preset);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const fit = () => {
      const { width, height } = stage.getBoundingClientRect();
      setScale(Math.min(width / preset.baseWidth, height / baseHeight, 1));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [preset.baseWidth, baseHeight]);

  const doneItems = items.filter((i) => i.status === "done").length;
  const done = doneItems + (heroImage ? 1 : 0);
  const total = items.length + 1;

  // 실제로 성공한 컷만 센다. 실패한 요청은 과금되지 않는다.
  const spentUsd =
    (heroImage ? imageCostUsd(keys.provider, quality, true) : 0) +
    imageCostUsd(keys.provider, quality, false) * doneItems;

  // 실패를 삼키면 Next 개발 오버레이가 unhandled rejection 으로 잡아 화면을 덮는다.
  // 사용자에게는 배너로 알리고 앱은 계속 쓸 수 있게 둔다.
  const handleExport = async () => {
    setExporting(true);
    setExportError(undefined);
    try {
      // 숨겨진 원본 해상도 포스터가 마운트될 틈을 준다.
      await new Promise((resolve) => setTimeout(resolve, 120));
      if (exportRef.current) await exportPoster(exportRef.current, preset);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "PNG 내보내기에 실패했습니다.");
    } finally {
      setExporting(false);
    }
  };

  if (!analysis) return null;

  return (
    <div className="flex h-full min-h-0">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-6 py-3">
          <div className="flex rounded-full bg-white p-1">
            {ASPECT_ORDER.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setAspect(key)}
                className={`rounded-full px-4 py-2 text-xs font-medium transition ${
                  aspect === key ? "bg-ink text-linen" : "text-ink-soft hover:bg-linen"
                }`}
              >
                {ASPECT_PRESETS[key].labelKo}
                <span className="ml-1.5 opacity-60">{ASPECT_PRESETS[key].ratio}</span>
              </button>
            ))}
          </div>

          <span className="text-xs text-ink-faint">
            {preset.width} × {preset.height}px
          </span>

          {generating ? (
            <span className="text-xs font-medium text-accent">
              생성 중 {done}/{total}
            </span>
          ) : (
            done > 0 && (
              <span
                className="text-xs text-ink-faint"
                title={`성공한 ${done}컷 기준 추정치입니다. 실패한 요청은 과금되지 않습니다.`}
              >
                사용 비용 약{" "}
                <span className="font-medium text-ink-soft">{formatKrw(spentUsd)}</span>
              </span>
            )
          )}

          <div className="ml-auto flex gap-2">
            <button
              type="button"
              onClick={reset}
              className="rounded-full border border-line px-4 py-2 text-xs text-ink-soft hover:bg-white"
            >
              처음부터
            </button>
            <button
              type="button"
              disabled={heroStatus === "pending"}
              onClick={() => void regenerateHero()}
              className="rounded-full border border-line px-4 py-2 text-xs text-ink-soft hover:bg-white disabled:opacity-40"
            >
              착용컷 다시 생성
            </button>
            <button
              type="button"
              disabled={exporting || generating}
              onClick={() => void handleExport()}
              className="rounded-full bg-ink px-5 py-2 text-xs font-semibold text-linen hover:bg-[#2c261e] disabled:bg-[#cdc5b8]"
            >
              {exporting ? "내보내는 중…" : "PNG 내보내기"}
            </button>
          </div>
        </div>

        {(error || exportError) && (
          <div className="shrink-0 border-b border-[#e8cfc2] bg-[#fbeae4] px-6 py-3 text-sm leading-relaxed text-[#8d4426]">
            {exportError ?? error}
          </div>
        )}

        <div ref={stageRef} className="relative min-h-0 flex-1 overflow-hidden p-6">
          <div
            className="absolute left-1/2 top-1/2"
            style={{
              width: preset.baseWidth,
              height: baseHeight,
              transform: `translate(-50%, -50%) scale(${scale})`,
              transformOrigin: "center",
            }}
          >
            <PosterCanvas
              ref={posterRef}
              preset={preset}
              title={analysis.title}
              heroImage={heroImage}
              items={items}
              showPlaceholders
            />
          </div>
        </div>

        {/* 내보내기 전용 사본. 미리보기는 축소해 보여주지만 이 사본은 실제 출력
            해상도로 렌더되므로 확대에 따른 화질 손실이 없다. */}
        {exporting && (
          <div className="pointer-events-none fixed left-[-100000px] top-0" aria-hidden>
            <PosterCanvas
              ref={exportRef}
              preset={{ ...preset, baseWidth: preset.width }}
              title={analysis.title}
              heroImage={heroImage}
              items={items}
              showPlaceholders={false}
            />
          </div>
        )}
      </div>

      <AttributePanel />
    </div>
  );
}
