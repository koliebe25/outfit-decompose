"use client";

import { useState } from "react";
import { USD_KRW, estimateRun, formatKrw, formatUsd } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { CATEGORY_SLOTS, type OutfitItem } from "@/lib/types";

function Row({ item }: { item: OutfitItem }) {
  const [open, setOpen] = useState(false);
  const { updateItem, removeItem, moveItem } = useStore();

  return (
    <li className="rounded-2xl border border-line bg-white">
      <div className="flex items-center gap-3 px-4 py-3">
        <span
          className="h-6 w-6 shrink-0 rounded-full border border-black/5"
          style={{ background: item.attributes.colorHex }}
        />
        <div className="min-w-0 flex-1">
          <input
            value={item.label}
            onChange={(e) => updateItem(item.id, { label: e.target.value.toUpperCase() })}
            className="w-full bg-transparent text-sm font-bold uppercase tracking-[0.12em] text-ink outline-none"
          />
          <p className="truncate text-xs text-ink-faint">{item.attributes.nameKo}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => moveItem(item.id, -1)}
            className="h-7 w-7 rounded-lg text-ink-faint hover:bg-linen"
            aria-label="위로"
          >
            ↑
          </button>
          <button
            type="button"
            onClick={() => moveItem(item.id, 1)}
            className="h-7 w-7 rounded-lg text-ink-faint hover:bg-linen"
            aria-label="아래로"
          >
            ↓
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="h-7 rounded-lg px-2 text-xs text-ink-soft hover:bg-linen"
          >
            {open ? "접기" : "상세"}
          </button>
          <button
            type="button"
            onClick={() => removeItem(item.id)}
            className="h-7 w-7 rounded-lg text-ink-faint hover:bg-[#fbeae4] hover:text-[#9d4b2c]"
            aria-label="삭제"
          >
            ×
          </button>
        </div>
      </div>

      {open && (
        <div className="space-y-3 border-t border-line px-4 py-4">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-soft">카테고리</span>
            <select
              value={item.category}
              onChange={(e) => updateItem(item.id, { category: e.target.value })}
              className="w-full rounded-lg border border-line bg-linen px-3 py-2 text-sm outline-none"
            >
              {CATEGORY_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-soft">
              포스터 크기 비중
            </span>
            <select
              value={item.weight}
              onChange={(e) =>
                updateItem(item.id, { weight: e.target.value as OutfitItem["weight"] })
              }
              className="w-full rounded-lg border border-line bg-linen px-3 py-2 text-sm outline-none"
            >
              <option value="major">크게 (주요 의류)</option>
              <option value="minor">작게 (액세서리)</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-soft">
              한국어 상품명
            </span>
            <input
              value={item.attributes.nameKo}
              onChange={(e) =>
                updateItem(item.id, {
                  attributes: { ...item.attributes, nameKo: e.target.value },
                })
              }
              className="w-full rounded-lg border border-line bg-linen px-3 py-2 text-sm outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-soft">
              이미지 생성 묘사 (영문) — 고칠수록 결과가 정확해집니다
            </span>
            <textarea
              value={item.visualPrompt}
              onChange={(e) => updateItem(item.id, { visualPrompt: e.target.value })}
              rows={5}
              className="w-full resize-y rounded-lg border border-line bg-linen px-3 py-2 text-xs leading-relaxed outline-none"
            />
          </label>
        </div>
      )}
    </li>
  );
}

function CostBreakdown() {
  const { items, quality, keys } = useStore();
  const est = estimateRun(keys.provider, quality, items.length);
  const other = quality === "pro" ? "standard" : "pro";
  const otherEst = estimateRun(keys.provider, other, items.length);

  return (
    <div className="mt-6 rounded-2xl border border-line bg-white/70 px-5 py-4">
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-bold text-ink">예상 비용</span>
        <span className="font-display text-2xl text-ink">{formatKrw(est.total)}</span>
      </div>

      <dl className="mt-3 space-y-1.5 text-xs">
        <div className="flex justify-between text-ink-soft">
          <dt>착용컷 1장</dt>
          <dd>{formatKrw(est.hero)}</dd>
        </div>
        <div className="flex justify-between text-ink-soft">
          <dt>제품컷 {items.length}장</dt>
          <dd>{formatKrw(est.items)}</dd>
        </div>
      </dl>

      <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-ink-faint">
        {quality === "pro" ? "프로" : "스탠다드"} 화질 ·{" "}
        {keys.provider === "openai" ? "OpenAI" : "Gemini"} 기준 ({formatUsd(est.total)},
        1 USD = ₩{USD_KRW.toLocaleString("ko-KR")}).{" "}
        {quality === "pro" ? "스탠다드" : "프로"}로 바꾸면 {formatKrw(otherEst.total)} 입니다.
      </p>
    </div>
  );
}

export function ItemEditor() {
  const { items, addItem, analysis, generateAll, reset } = useStore();

  return (
    <div className="mx-auto w-full max-w-2xl py-8">
      <div className="mb-6">
        <h2 className="font-display text-3xl text-ink">분해된 아이템 {items.length}개</h2>
        <p className="mt-2 text-sm text-ink-soft">
          빠진 항목은 추가하고, 필요 없는 항목은 지운 뒤 생성하세요.
        </p>
        {analysis && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {analysis.moodKeywords.map((keyword) => (
              <span
                key={keyword}
                className="rounded-full bg-white px-3 py-1 text-xs text-ink-soft"
              >
                #{keyword}
              </span>
            ))}
            <span className="ml-1 flex gap-1">
              {analysis.paletteHex.map((hex) => (
                <span
                  key={hex}
                  title={hex}
                  className="h-5 w-5 rounded-full border border-black/5"
                  style={{ background: hex }}
                />
              ))}
            </span>
          </div>
        )}
      </div>

      <ul className="space-y-2">
        {items.map((item) => (
          <Row key={item.id} item={item} />
        ))}
      </ul>

      <button
        type="button"
        onClick={addItem}
        className="mt-3 w-full rounded-2xl border border-dashed border-line py-3 text-sm text-ink-soft hover:bg-white"
      >
        + 아이템 추가
      </button>

      <CostBreakdown />

      <div className="mt-5 flex gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-full border border-line px-6 py-4 text-sm text-ink-soft hover:bg-white"
        >
          처음부터
        </button>
        <button
          type="button"
          disabled={items.length === 0}
          onClick={() => void generateAll()}
          className="flex-1 rounded-full bg-ink px-6 py-4 text-sm font-semibold text-linen transition hover:bg-[#2c261e] disabled:bg-[#cdc5b8]"
        >
          룩북 생성 (착용컷 1 + 제품컷 {items.length})
        </button>
      </div>
    </div>
  );
}
