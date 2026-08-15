"use client";

import { useEffect, useRef, useState } from "react";
import { fileToDataUrl } from "@/lib/fitting/compose";
import { productAnalysisCostUsd } from "@/lib/fitting/pricing";
import { useFittingStore } from "@/lib/fitting/store";
import { formatKrw } from "@/lib/pricing";

export function SetupStep() {
  const personInput = useRef<HTMLInputElement>(null);
  const productInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  const {
    personImage,
    setPerson,
    catalog,
    catalogLoaded,
    loadCatalog,
    addUserProduct,
    removeUserProduct,
    removeSaved,
    selectedId,
    select,
    analyze,
    analyzing,
    error,
    keys,
  } = useFittingStore();

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const acceptPerson = async (file?: File) => {
    if (!file || !file.type.startsWith("image/")) return;
    setBusy(true);
    try {
      setPerson(await fileToDataUrl(file));
    } finally {
      setBusy(false);
    }
  };

  const acceptProduct = async (file?: File) => {
    if (!file || !file.type.startsWith("image/")) return;
    setBusy(true);
    try {
      addUserProduct(file.name.replace(/\.[^.]+$/, ""), await fileToDataUrl(file));
    } finally {
      setBusy(false);
    }
  };

  const selected = catalog.find((p) => p.id === selectedId);
  const ready = Boolean(personImage && selected);
  // 보관함 제품은 분석이 끝난 채로 들어오므로 분석을 다시 부르지 않는다.
  const alreadyAnalyzed = Boolean(selected?.info);

  return (
    <div className="mx-auto w-full max-w-5xl py-8">
      <div className="grid gap-8 md:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        {/* 1. 내 사진 */}
        <section>
          <h2 className="font-display text-2xl text-ink">1. 내 전신 사진</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
            머리부터 신발까지 나온 정면 사진이 가장 정확합니다.
          </p>

          <button
            type="button"
            onClick={() => personInput.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void acceptPerson(e.dataTransfer.files?.[0]);
            }}
            className={`relative mt-4 flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed transition ${
              dragging ? "border-accent bg-white" : "border-line bg-white/60 hover:bg-white"
            }`}
          >
            {personImage ? (
              <img src={personImage} alt="업로드한 전신 사진" className="h-full w-full object-cover" />
            ) : (
              <div className="px-8 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-linen-deep text-2xl">
                  ↑
                </div>
                <p className="text-sm font-medium text-ink">클릭하거나 드래그해서 올리기</p>
                <p className="mt-1 text-xs text-ink-faint">JPG · PNG · WEBP</p>
              </div>
            )}
          </button>

          {personImage && (
            <button
              type="button"
              onClick={() => setPerson(undefined)}
              className="mt-2 w-full rounded-lg border border-line px-3 py-2 text-xs text-ink-soft hover:bg-white"
            >
              사진 바꾸기
            </button>
          )}

          <input
            ref={personInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void acceptPerson(e.target.files?.[0])}
          />

          <p className="mt-3 rounded-xl bg-[#fdf4e8] px-3 py-2.5 text-[11px] leading-relaxed text-[#8a6534]">
            얼굴이 그대로 살아나는 이미지가 만들어집니다.
            <br />
            <strong className="font-semibold">본인 사진</strong>, 또는 동의를 받은 사진만 올려 주세요.
          </p>
        </section>

        {/* 2. 제품 고르기 */}
        <section>
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-2xl text-ink">2. 입어볼 제품</h2>
            <span className="text-xs text-ink-faint">한 번에 1개</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
            디스플레이 제품샷을 고르세요. 없으면 직접 올려 카탈로그에 추가할 수 있습니다.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => productInput.current?.click()}
              className="flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-white/60 text-ink-soft transition hover:bg-white"
            >
              <span className="text-2xl">＋</span>
              <span className="text-xs font-medium">제품 사진 올리기</span>
            </button>

            {catalog.map((product) => {
              const active = product.id === selectedId;
              return (
                <div key={product.id} className="relative">
                  <button
                    type="button"
                    onClick={() => select(product.id)}
                    className={`item-card flex aspect-square w-full flex-col overflow-hidden transition ${
                      active ? "ring-2 ring-ink" : "hover:opacity-90"
                    }`}
                  >
                    <img
                      src={product.image}
                      alt={product.name}
                      className="min-h-0 flex-1 w-full object-contain p-2"
                    />
                    <span className="block truncate px-2.5 pb-2 text-left text-[11px] text-ink-soft">
                      {product.name}
                    </span>
                  </button>

                  {product.source === "saved" && (
                    <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-full bg-ink/85 px-2 py-0.5 text-[10px] font-medium text-linen">
                      분석 완료
                    </span>
                  )}

                  {product.source !== "builtin" && (
                    <button
                      type="button"
                      aria-label="제품 삭제"
                      onClick={() =>
                        product.source === "saved"
                          ? void removeSaved(product.id)
                          : removeUserProduct(product.id)
                      }
                      className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-xs text-ink-soft shadow hover:bg-white"
                    >
                      ✕
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {catalogLoaded && catalog.length === 0 ? (
            <p className="mt-3 text-xs leading-relaxed text-ink-faint">
              기본 제품이 없습니다. 제품 사진을 올리거나,{" "}
              <code className="rounded bg-linen-deep px-1 py-0.5">public/products</code> 폴더에
              이미지를 넣어두면 여기에 자동으로 나타납니다. Outfit Decompose 에서 분해한
              제품컷을 보관함에 넣어도 여기에 뜹니다.
            </p>
          ) : (
            <p className="mt-3 text-xs leading-relaxed text-ink-faint">
              <span className="rounded-full bg-ink/85 px-2 py-0.5 text-[10px] font-medium text-linen">
                분석 완료
              </span>{" "}
              표시는 Outfit Decompose 에서 분해해 보관한 제품입니다. 색·소재·핏이 이미 분석되어
              있어 <strong className="font-semibold">분석 비용 없이</strong> 바로 입어볼 수
              있습니다.
            </p>
          )}

          <input
            ref={productInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void acceptProduct(e.target.files?.[0])}
          />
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
          disabled={!ready || analyzing || busy}
          onClick={() => void analyze()}
          className="w-full max-w-sm rounded-full bg-ink px-6 py-4 text-sm font-semibold text-linen transition hover:bg-[#2c261e] disabled:cursor-not-allowed disabled:bg-[#cdc5b8]"
        >
          {analyzing
            ? "제품 분석 중…"
            : alreadyAnalyzed
              ? "저장된 정보로 바로 다음으로"
              : "제품 분석하고 다음으로"}
        </button>
        <p className="mt-3 text-xs text-ink-faint">
          {alreadyAnalyzed ? (
            <>분석이 끝난 제품이라 이 단계는 무료입니다</>
          ) : (
            <>분석 예상 비용 약 {formatKrw(productAnalysisCostUsd(keys.provider))}</>
          )}
          <span className="mx-1.5 opacity-50">·</span>
          이미지 생성 비용은 다음 단계에서 확인합니다
        </p>
      </div>
    </div>
  );
}
