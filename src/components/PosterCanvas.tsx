"use client";

import { forwardRef } from "react";
import type { AspectPreset, OutfitItem } from "@/lib/types";
import { baseHeightOf, columnsFor, rowsFor, spanFor } from "@/lib/layout";

interface Props {
  preset: AspectPreset;
  title: string;
  heroImage?: string;
  items: OutfitItem[];
  showPlaceholders: boolean;
}

function GutterArrows({ height }: { height: number }) {
  const marks = [0.24, 0.5, 0.76];
  return (
    <svg
      width="46"
      height={height}
      viewBox={`0 0 46 ${height}`}
      fill="none"
      style={{ overflow: "visible" }}
      aria-hidden
    >
      <path
        d={`M23 ${height * 0.06} L23 ${height * 0.94}`}
        stroke="#cdbfa9"
        strokeWidth="2"
        strokeDasharray="2 12"
        strokeLinecap="round"
      />
      {marks.map((t, i) => {
        const y = height * t;
        const dir = i % 2 === 0 ? 1 : -1;
        return (
          <g key={t}>
            <path
              d={`M8 ${y + 18 * dir} C 20 ${y + 6 * dir}, 26 ${y - 6 * dir}, 38 ${y - 16 * dir}`}
              stroke="#b3a58d"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d={`M38 ${y - 16 * dir} l -9 1.5 M38 ${y - 16 * dir} l 1.5 9`}
              stroke="#b3a58d"
              strokeWidth="2.4"
              strokeLinecap="round"
              transform={dir === 1 ? undefined : `rotate(180 38 ${y - 16 * dir})`}
            />
          </g>
        );
      })}
    </svg>
  );
}

function ItemCard({ item, showPlaceholder }: { item: OutfitItem; showPlaceholder: boolean }) {
  return (
    <div
      className="item-card flex flex-col px-5 pb-5 pt-4"
      style={{ gridRow: `span ${spanFor(item.weight)}` }}
    >
      <div className="mb-3 flex shrink-0 items-center gap-2">
        <span className="h-[7px] w-[7px] rounded-full bg-[#c9a37a]" />
        <span className="text-[13px] font-bold uppercase tracking-[0.16em] text-[#4a4238]">
          {item.label}
        </span>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl">
        {item.image ? (
          <img
            src={item.image}
            alt={item.label}
            className="absolute inset-0 h-full w-full object-contain"
          />
        ) : (
          showPlaceholder && (
            <div
              className={`absolute inset-0 overflow-hidden rounded-xl bg-[#f0eae0] ${
                item.status === "pending" ? "shimmer" : ""
              }`}
            >
              {item.status === "error" && (
                <div className="flex h-full items-center justify-center px-3 text-center text-[11px] leading-snug text-[#a3877a]">
                  생성 실패
                </div>
              )}
            </div>
          )
        )}
      </div>
    </div>
  );
}

/**
 * 포스터 본체. 화면에서는 부모가 transform:scale 로 축소해 보여주고,
 * 내보낼 때는 이 노드를 그대로 배율만 올려 캡처한다.
 */
export const PosterCanvas = forwardRef<HTMLDivElement, Props>(function PosterCanvas(
  { preset, title, heroImage, items, showPlaceholders },
  ref,
) {
  const baseHeight = baseHeightOf(preset);
  const columns = columnsFor(preset, items.length);
  const rows = rowsFor(
    items.map((i) => i.weight),
    columns,
  );
  const pad = Math.round(preset.baseWidth * 0.045);

  return (
    <div
      ref={ref}
      className="poster-texture relative flex overflow-hidden"
      style={{
        width: preset.baseWidth,
        height: baseHeight,
        padding: pad,
        gap: pad * 0.5,
      }}
    >
      <div
        className="relative flex shrink-0 items-center justify-center"
        style={{ width: `${preset.heroFlex * 100}%` }}
      >
        {heroImage ? (
          <img
            src={heroImage}
            alt="3D character"
            className="max-h-full max-w-full object-contain"
            style={{ filter: "drop-shadow(0 24px 30px rgba(74,58,38,0.16))" }}
          />
        ) : (
          showPlaceholders && (
            <div className="relative h-[92%] w-[78%] overflow-hidden rounded-3xl bg-[#eae3d7] shimmer" />
          )
        )}
      </div>

      <div className="flex shrink-0 items-center justify-center" style={{ width: 46 }}>
        <GutterArrows height={baseHeight - pad * 2} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="mb-5 flex items-baseline justify-end gap-3">
          <span className="font-hand text-[26px] leading-none text-[#c2a883]">♡</span>
          <h1
            className="font-display text-right leading-[1.05] text-[#221d16]"
            style={{ fontSize: Math.round(preset.baseWidth * 0.062) }}
          >
            {title}
          </h1>
        </div>
        <div
          className="grid min-h-0 flex-1"
          style={{
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
            gridAutoFlow: "row dense",
            gap: pad * 0.5,
          }}
        >
          {items.map((item) => (
            <ItemCard key={item.id} item={item} showPlaceholder={showPlaceholders} />
          ))}
        </div>
      </div>
    </div>
  );
});
