"use client";

import { ItemEditor } from "@/components/ItemEditor";
import { KeySettings } from "@/components/KeySettings";
import { formatKrw, imageCostUsd } from "@/lib/pricing";
import { ResultView } from "@/components/ResultView";
import { UploadPanel } from "@/components/UploadPanel";
import { useStore } from "@/lib/store";

const STEPS = [
  { key: "upload", label: "사진 업로드" },
  { key: "review", label: "아이템 확인" },
  { key: "result", label: "룩북 생성" },
] as const;

export default function Home() {
  const { step, quality, setQuality, analysis, keys } = useStore();

  return (
    <main className="flex h-screen flex-col">
      {analysis?.demo && (
        <div className="shrink-0 bg-[#3d342a] px-6 py-2 text-center text-xs text-[#efe6d6]">
          데모 모드 — <code className="font-mono">.env.local</code> 에 GEMINI_API_KEY 를
          넣으면 실제 3D 이미지가 생성됩니다. 지금은 레이아웃 확인용 자리표시 이미지입니다.
        </div>
      )}
      <header className="flex shrink-0 items-center gap-6 border-b border-line px-6 py-4">
        <div>
          <h1 className="font-display text-lg leading-none text-ink">Outfit Decompose</h1>
          <p className="mt-1 text-[11px] tracking-wide text-ink-faint">
            디지털 룩북 스튜디오
          </p>
        </div>

        <nav className="flex items-center gap-2">
          {STEPS.map((s, index) => {
            const currentIndex = STEPS.findIndex((x) => x.key === step);
            const state =
              index === currentIndex ? "current" : index < currentIndex ? "done" : "todo";
            return (
              <div key={s.key} className="flex items-center gap-2">
                {index > 0 && <span className="text-ink-faint">·</span>}
                <span
                  className={`text-xs ${
                    state === "current"
                      ? "font-semibold text-ink"
                      : state === "done"
                        ? "text-ink-soft"
                        : "text-ink-faint"
                  }`}
                >
                  {s.label}
                </span>
              </div>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <a
            href="/fitting"
            className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink-soft transition hover:bg-linen"
          >
            Fitting Room ↗
          </a>
          <KeySettings />
          <span className="text-xs text-ink-faint">화질</span>
          <div className="flex rounded-full bg-white p-1">
            {(
              [
                ["standard", "스탠다드", "빠르고 저렴"],
                ["pro", "프로", "2K · 최고 품질"],
              ] as const
            ).map(([key, label, hint]) => (
              <button
                key={key}
                type="button"
                title={`${hint} · 이미지 1장당 약 ${formatKrw(imageCostUsd(keys.provider, key, false))}`}
                onClick={() => setQuality(key)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  quality === key ? "bg-ink text-linen" : "text-ink-soft hover:bg-linen"
                }`}
              >
                {label}
                <span className="ml-1.5 opacity-60">
                  {formatKrw(imageCostUsd(keys.provider, key, false))}
                </span>
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-hidden">
        {step === "result" ? (
          <ResultView />
        ) : (
          <div className="h-full overflow-y-auto px-6">
            {step === "upload" ? <UploadPanel /> : <ItemEditor />}
          </div>
        )}
      </div>
    </main>
  );
}
