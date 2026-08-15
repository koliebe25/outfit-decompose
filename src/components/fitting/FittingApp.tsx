"use client";

import { useFittingStore } from "@/lib/fitting/store";
import { FittingKeySettings } from "./FittingKeySettings";
import { ResultStep } from "./ResultStep";
import { ReviewStep } from "./ReviewStep";
import { SetupStep } from "./SetupStep";

const STEPS = [
  { key: "setup", label: "사진 · 제품" },
  { key: "review", label: "제품 확인" },
  { key: "result", label: "결과" },
] as const;

export function FittingApp() {
  const step = useFittingStore((state) => state.step);
  const activeIndex = STEPS.findIndex((s) => s.key === step);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-linen/85 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-3.5">
          <div className="min-w-0">
            <h1 className="font-display text-lg leading-tight text-ink">Fitting Room</h1>
            <p className="truncate text-[11px] text-ink-faint">
              내 사진 + 제품컷 → 정면·뒷면·우측 착용 이미지
            </p>
          </div>

          <nav className="hidden items-center gap-1.5 sm:flex">
            {STEPS.map((s, index) => (
              <span
                key={s.key}
                className={`rounded-full px-3 py-1.5 text-[11px] font-medium transition ${
                  index === activeIndex
                    ? "bg-ink text-linen"
                    : index < activeIndex
                      ? "text-ink-soft"
                      : "text-ink-faint"
                }`}
              >
                {index + 1}. {s.label}
              </span>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <a
              href="/"
              className="whitespace-nowrap rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink-soft transition hover:bg-linen"
            >
              ↩ Outfit Decompose
            </a>
            <FittingKeySettings />
          </div>
        </div>
      </header>

      <main className="px-5 pb-20">
        {step === "setup" && <SetupStep />}
        {step === "review" && <ReviewStep />}
        {step === "result" && <ResultStep />}
      </main>

      <footer className="border-t border-line px-5 py-6">
        <p className="mx-auto max-w-5xl text-[11px] leading-relaxed text-ink-faint">
          생성 이미지는 AI 가 만든 것으로 실제 착용감과 다를 수 있습니다. 상품 상세페이지에 쓸
          때는 원본 제품 사진과 함께 배치하고, 사람 사진은 본인 또는 동의를 받은 것만
          사용하세요.
        </p>
      </footer>
    </div>
  );
}
