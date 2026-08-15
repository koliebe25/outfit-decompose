"use client";

import { useStore } from "@/lib/store";
import { downloadItemImage, exportCsv, exportJson } from "@/lib/exporters";
import { formatKrw, imageCostUsd } from "@/lib/pricing";

export function AttributePanel() {
  const { items, analysis, regenerateItem, quality, keys } = useStore();
  if (!analysis) return null;

  const perCut = imageCostUsd(keys.provider, quality, false);

  return (
    <aside className="flex w-[360px] shrink-0 flex-col border-l border-line bg-white/70">
      <div className="border-b border-line px-5 py-4">
        <h3 className="text-sm font-bold text-ink">아이템 속성</h3>
        <p className="mt-1 text-xs text-ink-faint">
          포스터에는 라벨만 인쇄됩니다. 상세 데이터는 여기서 확인하고 내보내세요.
          <br />
          <span className="text-ink-soft">다시 생성</span>은 컷당 약 {formatKrw(perCut)}가
          추가로 듭니다.
        </p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => exportJson(analysis, items)}
            className="flex-1 rounded-lg border border-line py-2 text-xs font-medium text-ink-soft hover:bg-white"
          >
            JSON
          </button>
          <button
            type="button"
            onClick={() => exportCsv(items)}
            className="flex-1 rounded-lg border border-line py-2 text-xs font-medium text-ink-soft hover:bg-white"
          >
            CSV
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id} className="rounded-xl border border-line bg-white p-3">
              <div className="flex items-start gap-3">
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-linen">
                  {item.image && (
                    <img src={item.image} alt="" className="h-full w-full object-contain" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                    {item.label}
                  </p>
                  <p className="truncate text-sm font-medium text-ink">
                    {item.attributes.nameKo}
                  </p>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span
                      className="h-3 w-3 rounded-full border border-black/5"
                      style={{ background: item.attributes.colorHex }}
                    />
                    <span className="text-[11px] text-ink-faint">
                      {item.attributes.colorName} · {item.attributes.colorHex}
                    </span>
                  </div>
                </div>
              </div>

              <dl className="mt-3 grid grid-cols-[54px_1fr] gap-x-2 gap-y-1 text-[11px] leading-relaxed">
                {(
                  [
                    ["소재", item.attributes.material],
                    ["핏", item.attributes.fit],
                    ["패턴", item.attributes.pattern],
                    ["디테일", item.attributes.details],
                  ] as const
                ).map(([key, value]) =>
                  value ? (
                    <div key={key} className="contents">
                      <dt className="text-ink-faint">{key}</dt>
                      <dd className="text-ink-soft">{value}</dd>
                    </div>
                  ) : null,
                )}
              </dl>

              {item.attributes.styleKeywords.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {item.attributes.styleKeywords.map((keyword) => (
                    <span
                      key={keyword}
                      className="rounded-full bg-linen px-2 py-0.5 text-[10px] text-ink-soft"
                    >
                      {keyword}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  disabled={item.status === "pending"}
                  onClick={() => void regenerateItem(item.id)}
                  className="flex-1 rounded-lg border border-line py-1.5 text-[11px] text-ink-soft hover:bg-linen disabled:opacity-40"
                >
                  {item.status === "pending" ? "생성 중…" : "다시 생성"}
                </button>
                <button
                  type="button"
                  disabled={!item.image}
                  onClick={() => downloadItemImage(item)}
                  className="flex-1 rounded-lg border border-line py-1.5 text-[11px] text-ink-soft hover:bg-linen disabled:opacity-40"
                >
                  PNG 저장
                </button>
              </div>

              {item.error && (
                <p className="mt-2 text-[11px] text-[#9d4b2c]">{item.error}</p>
              )}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
