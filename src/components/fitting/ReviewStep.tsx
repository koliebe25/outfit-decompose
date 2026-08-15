"use client";

import { sheetCostUsd } from "@/lib/fitting/pricing";
import { useFittingStore } from "@/lib/fitting/store";
import { PRODUCT_SLOTS, SLOT_LABEL_KO, type ProductSlot } from "@/lib/fitting/types";
import { formatKrw, formatUsd, USD_KRW } from "@/lib/pricing";
import type { QualityKey } from "@/lib/types";

const QUALITIES: Array<{ key: QualityKey; label: string; hint: string }> = [
  { key: "standard", label: "스탠다드", hint: "1K · 초안" },
  { key: "pro", label: "프로", hint: "2K · 광고용" },
];

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-medium text-ink-faint">{label}</span>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-accent"
      />
    </label>
  );
}

export function ReviewStep() {
  const {
    personImage,
    productImage,
    product,
    updateProduct,
    updateAttribute,
    note,
    setNote,
    quality,
    setQuality,
    generate,
    generating,
    error,
    keys,
    reset,
  } = useFittingStore();

  if (!product) return null;

  const cost = sheetCostUsd(keys.provider, quality);
  const other = quality === "pro" ? "standard" : "pro";
  const otherCost = sheetCostUsd(keys.provider, other);

  return (
    <div className="mx-auto w-full max-w-5xl py-8">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-2xl text-ink">3. 제품 정보 확인</h2>
        <button
          type="button"
          onClick={reset}
          className="text-xs text-ink-soft underline hover:text-ink"
        >
          처음부터 다시
        </button>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
        여기서 고친 내용이 그대로 이미지 생성 프롬프트가 됩니다. 색이나 소재가 틀렸다면 지금
        바로잡는 것이 결과를 바꾸는 가장 확실한 방법입니다.
      </p>

      {product.demo && (
        <p className="mt-4 rounded-xl bg-[#fdf4e8] px-4 py-3 text-xs leading-relaxed text-[#8a6534]">
          API 키가 없어 <strong className="font-semibold">데모 데이터</strong>로 채웠습니다. 화면과
          내보내기를 그대로 확인할 수 있고, 실제 제품 분석은 설정(⚙︎)에서 키를 넣으면 됩니다.
        </p>
      )}

      <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
        <section className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <figure className="item-card overflow-hidden">
              <img src={personImage} alt="내 사진" className="aspect-[3/4] w-full object-cover" />
              <figcaption className="px-2.5 py-2 text-[11px] text-ink-faint">내 사진</figcaption>
            </figure>
            <figure className="item-card overflow-hidden">
              <img
                src={productImage}
                alt="선택한 제품"
                className="aspect-[3/4] w-full bg-white object-contain p-2"
              />
              <figcaption className="px-2.5 py-2 text-[11px] text-ink-faint">제품</figcaption>
            </figure>
          </div>

          <div className="item-card p-4">
            <span className="text-[11px] font-medium text-ink-faint">화질</span>
            <div className="mt-2 flex rounded-full bg-linen p-1">
              {QUALITIES.map((q) => (
                <button
                  key={q.key}
                  type="button"
                  onClick={() => setQuality(q.key)}
                  className={`flex-1 rounded-full px-3 py-2 text-xs font-medium transition ${
                    quality === q.key ? "bg-ink text-linen" : "text-ink-soft hover:bg-white"
                  }`}
                >
                  {q.label} {formatKrw(sheetCostUsd(keys.provider, q.key))}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-ink-faint">
              {QUALITIES.find((q) => q.key === quality)?.hint}
            </p>
          </div>

          <label className="item-card block p-4">
            <span className="text-[11px] font-medium text-ink-faint">추가 요청 (선택)</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="예) 소매를 한 번 접어서 / 안에 흰 티를 입은 상태로"
              className="mt-2 w-full resize-none rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-accent"
            />
          </label>
        </section>

        <section className="item-card p-5">
          <div className="flex items-center gap-3">
            <span
              className="h-8 w-8 shrink-0 rounded-full border border-line"
              style={{ background: product.attributes.colorHex }}
            />
            <input
              value={product.attributes.nameKo}
              onChange={(e) => updateAttribute({ nameKo: e.target.value })}
              className="w-full rounded-lg border border-transparent bg-linen px-3 py-2 text-base font-semibold text-ink outline-none focus:border-accent"
            />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-ink-faint">
                착용 위치 — 이 자리의 옷이 제품으로 바뀝니다
              </span>
              <select
                value={product.slot}
                onChange={(e) => updateProduct({ slot: e.target.value as ProductSlot })}
                className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-accent"
              >
                {PRODUCT_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {SLOT_LABEL_KO[slot]} ({slot})
                  </option>
                ))}
              </select>
            </label>
            <Field
              label="라벨"
              value={product.label}
              onChange={(label) => updateProduct({ label })}
            />
            <Field
              label="색상명"
              value={product.attributes.colorName}
              onChange={(colorName) => updateAttribute({ colorName })}
            />
            <Field
              label="색상 HEX"
              value={product.attributes.colorHex}
              onChange={(colorHex) => updateAttribute({ colorHex })}
            />
            <Field
              label="소재"
              value={product.attributes.material}
              onChange={(material) => updateAttribute({ material })}
            />
            <Field
              label="핏"
              value={product.attributes.fit}
              onChange={(fit) => updateAttribute({ fit })}
            />
            <Field
              label="패턴"
              value={product.attributes.pattern}
              onChange={(pattern) => updateAttribute({ pattern })}
            />
            <Field
              label="디테일"
              value={product.attributes.details}
              onChange={(details) => updateAttribute({ details })}
            />
          </div>

          <label className="mt-4 block">
            <span className="mb-1 block text-[11px] font-medium text-ink-faint">
              착용 방식 (영문) — 몸에 어떻게 걸치는지
            </span>
            <input
              value={product.wearNote}
              onChange={(e) => updateProduct({ wearNote: e.target.value })}
              className="w-full rounded-lg border border-line bg-white px-3 py-2 font-mono text-xs outline-none focus:border-accent"
            />
          </label>

          <label className="mt-3 block">
            <span className="mb-1 block text-[11px] font-medium text-ink-faint">
              제품 묘사 (영문) — 이미지 생성에 그대로 들어갑니다
            </span>
            <textarea
              value={product.visualPrompt}
              onChange={(e) => updateProduct({ visualPrompt: e.target.value })}
              rows={6}
              className="w-full resize-none rounded-lg border border-line bg-white px-3 py-2 font-mono text-xs leading-relaxed outline-none focus:border-accent"
            />
          </label>
        </section>
      </div>

      {error && (
        <p className="mt-6 rounded-xl bg-[#fbeae4] px-4 py-3 text-center text-sm text-[#9d4b2c]">
          {error}
        </p>
      )}

      <div className="mt-8 flex flex-col items-center">
        <button
          type="button"
          disabled={generating}
          onClick={() => void generate()}
          className="w-full max-w-sm rounded-full bg-ink px-6 py-4 text-sm font-semibold text-linen transition hover:bg-[#2c261e] disabled:cursor-not-allowed disabled:bg-[#cdc5b8]"
        >
          {generating ? "생성 중…" : "3뷰 착용 이미지 만들기"}
        </button>

        <div className="mt-4 w-full max-w-sm rounded-2xl border border-line bg-white/70 px-4 py-3 text-xs text-ink-soft">
          <div className="flex justify-between font-medium text-ink">
            <span>예상 비용</span>
            <span>{formatKrw(cost)}</span>
          </div>
          <div className="mt-1 flex justify-between">
            <span>3뷰 시트 1장 (정면·뒷면·우측)</span>
            <span>{formatKrw(cost)}</span>
          </div>
          <p className="mt-2 leading-relaxed text-ink-faint">
            {quality === "pro" ? "프로" : "스탠다드"} 화질 ·{" "}
            {keys.provider === "openai" ? "OpenAI" : "Gemini"} 기준 ({formatUsd(cost)}, 1 USD = ₩
            {USD_KRW.toLocaleString("ko-KR")}).
            <br />
            {other === "pro" ? "프로" : "스탠다드"}로 바꾸면 {formatKrw(otherCost)} 입니다.
          </p>
        </div>
      </div>
    </div>
  );
}
