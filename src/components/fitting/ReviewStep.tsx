"use client";

import { useState } from "react";
import { sheetCostUsd } from "@/lib/fitting/pricing";
import { useFittingStore, type SelectedProduct } from "@/lib/fitting/store";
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
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-medium text-ink-faint">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-accent"
      />
    </label>
  );
}

/** 제품 한 개의 편집 카드. 여러 개를 고르면 이 카드가 여러 장 쌓인다. */
function ProductCard({
  product,
  order,
  duplicateSlot,
  open,
  onToggleOpen,
}: {
  product: SelectedProduct;
  order: number;
  duplicateSlot: boolean;
  open: boolean;
  onToggleOpen: () => void;
}) {
  const { updateProduct, updateAttribute, dropProduct, products } = useFittingStore();
  const info = product.info;

  return (
    <section className="item-card overflow-hidden">
      <div className="flex items-center gap-3 p-4">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-bold text-linen">
          {order + 1}
        </span>
        <img
          src={product.image}
          alt=""
          className="h-12 w-12 shrink-0 rounded-lg bg-white object-contain p-1"
        />
        <div className="min-w-0 flex-1">
          <input
            value={info.attributes.nameKo}
            onChange={(e) => updateAttribute(product.id, { nameKo: e.target.value })}
            className="w-full rounded-lg border border-transparent bg-linen px-2.5 py-1.5 text-sm font-semibold text-ink outline-none focus:border-accent"
          />
          <p className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-faint">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full border border-black/5"
              style={{ background: info.attributes.colorHex }}
            />
            {info.label} · {SLOT_LABEL_KO[info.slot]}
            {duplicateSlot && (
              <span className="ml-1 rounded-full bg-[#fdf4e8] px-1.5 py-0.5 text-[10px] text-[#8a6534]">
                자리 겹침
              </span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          className="shrink-0 rounded-lg border border-line px-2.5 py-1.5 text-[11px] text-ink-soft hover:bg-linen"
        >
          {open ? "접기" : "자세히"}
        </button>
        {products.length > 1 && (
          <button
            type="button"
            aria-label="이 제품 빼기"
            onClick={() => dropProduct(product.id)}
            className="shrink-0 rounded-lg border border-line px-2.5 py-1.5 text-[11px] text-ink-soft hover:bg-linen"
          >
            빼기
          </button>
        )}
      </div>

      {open && (
        <div className="border-t border-line p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-ink-faint">
                착용 위치 — 이 자리의 옷이 제품으로 바뀝니다
              </span>
              <select
                value={info.slot}
                onChange={(e) =>
                  updateProduct(product.id, { slot: e.target.value as ProductSlot })
                }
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
              value={info.label}
              onChange={(label) => updateProduct(product.id, { label })}
            />
            <Field
              label="색상명"
              value={info.attributes.colorName}
              onChange={(colorName) => updateAttribute(product.id, { colorName })}
            />
            <Field
              label="색상 HEX"
              value={info.attributes.colorHex}
              onChange={(colorHex) => updateAttribute(product.id, { colorHex })}
            />
            <Field
              label="소재"
              value={info.attributes.material}
              onChange={(material) => updateAttribute(product.id, { material })}
            />
            <Field
              label="핏"
              value={info.attributes.fit}
              onChange={(fit) => updateAttribute(product.id, { fit })}
            />
            <Field
              label="패턴"
              value={info.attributes.pattern}
              onChange={(pattern) => updateAttribute(product.id, { pattern })}
            />
            <Field
              label="디테일"
              value={info.attributes.details}
              onChange={(details) => updateAttribute(product.id, { details })}
            />
          </div>

          <label className="mt-4 block">
            <span className="mb-1 block text-[11px] font-medium text-ink-faint">
              착용 방식 (영문) — 몸에 어떻게 걸치는지
            </span>
            <input
              value={info.wearNote}
              onChange={(e) => updateProduct(product.id, { wearNote: e.target.value })}
              className="w-full rounded-lg border border-line bg-white px-3 py-2 font-mono text-xs outline-none focus:border-accent"
            />
          </label>

          <label className="mt-3 block">
            <span className="mb-1 block text-[11px] font-medium text-ink-faint">
              제품 묘사 (영문) — 이미지 생성에 그대로 들어갑니다
            </span>
            <textarea
              value={info.visualPrompt}
              onChange={(e) => updateProduct(product.id, { visualPrompt: e.target.value })}
              rows={6}
              className="w-full resize-none rounded-lg border border-line bg-white px-3 py-2 font-mono text-xs leading-relaxed outline-none focus:border-accent"
            />
          </label>
        </div>
      )}
    </section>
  );
}

export function ReviewStep() {
  const {
    personImage,
    products,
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

  // 제품이 하나면 펼쳐 두고, 여럿이면 접어 목록부터 보이게 한다.
  const [openId, setOpenId] = useState<string | undefined>(() => undefined);

  if (products.length === 0) return null;

  const cost = sheetCostUsd(keys.provider, quality);
  const other = quality === "pro" ? "standard" : "pro";
  const otherCost = sheetCostUsd(keys.provider, other);
  const isDemo = products.some((p) => p.info.demo);

  // 같은 자리를 두 개가 다투면 앞 번호가 입혀진다 — 미리 알려준다.
  const seenSlots = new Set<string>();
  const duplicate = products.map((p) => {
    if (p.info.slot === "ACCESSORY") return false; // 액세서리는 여러 개 가능
    const dup = seenSlots.has(p.info.slot);
    seenSlots.add(p.info.slot);
    return dup;
  });

  return (
    <div className="mx-auto w-full max-w-5xl py-8">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-2xl text-ink">
          3. 제품 정보 확인{products.length > 1 && ` (${products.length}개)`}
        </h2>
        <button type="button" onClick={reset} className="text-xs text-ink-soft underline hover:text-ink">
          처음부터 다시
        </button>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
        여기서 고친 내용이 그대로 이미지 생성 프롬프트가 됩니다. 색이나 소재가 틀렸다면 지금
        바로잡는 것이 결과를 바꾸는 가장 확실한 방법입니다.
      </p>

      {isDemo && (
        <p className="mt-4 rounded-xl bg-[#fdf4e8] px-4 py-3 text-xs leading-relaxed text-[#8a6534]">
          API 키가 없어 <strong className="font-semibold">데모 데이터</strong>로 채웠습니다. 화면과
          내보내기를 그대로 확인할 수 있고, 실제 제품 분석은 설정(⚙︎)에서 키를 넣으면 됩니다.
        </p>
      )}

      {duplicate.some(Boolean) && (
        <p className="mt-4 rounded-xl bg-[#fdf4e8] px-4 py-3 text-xs leading-relaxed text-[#8a6534]">
          같은 착용 위치를 여러 제품이 다투고 있습니다. 앞 번호가 입혀지고 뒤는 빠집니다. 둘 다
          입히려면 아래에서 <strong className="font-semibold">착용 위치</strong>를 서로 다르게
          바꾸세요.
        </p>
      )}

      <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
        <section className="flex flex-col gap-3">
          <figure className="item-card overflow-hidden">
            <img src={personImage} alt="내 사진" className="aspect-[3/4] w-full object-cover" />
            <figcaption className="px-2.5 py-2 text-[11px] text-ink-faint">내 사진</figcaption>
          </figure>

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
              placeholder="예) 소매를 한 번 접어서 / 가방은 오른쪽 어깨에"
              className="mt-2 w-full resize-none rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-accent"
            />
          </label>
        </section>

        <div className="flex flex-col gap-3">
          {products.map((product, index) => (
            <ProductCard
              key={product.id}
              product={product}
              order={index}
              duplicateSlot={duplicate[index]}
              open={openId === product.id || products.length === 1}
              onToggleOpen={() => setOpenId(openId === product.id ? undefined : product.id)}
            />
          ))}
        </div>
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
          {generating
            ? "생성 중…"
            : products.length > 1
              ? `${products.length}개 함께 입은 3뷰 만들기`
              : "3뷰 착용 이미지 만들기"}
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
            {products.length > 1 && (
              <>
                <br />
                제품 {products.length}개를 한 장에 함께 입히므로 값은 1장분입니다.
              </>
            )}
            <br />
            {other === "pro" ? "프로" : "스탠다드"}로 바꾸면 {formatKrw(otherCost)} 입니다.
          </p>
        </div>
      </div>
    </div>
  );
}
