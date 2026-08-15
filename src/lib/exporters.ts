"use client";

import { toSvg } from "html-to-image";
import type { AnalysisResult, AspectPreset, OutfitItem } from "./types";

function triggerDownload(href: string, filename: string) {
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  link.click();
}

function stamp() {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
}

function decodeSvg(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("포스터를 이미지로 변환하지 못했습니다."));
    img.src = url;
  });
}

/**
 * node 는 내보내기 전용으로 실제 출력 해상도에 맞춰 렌더된 포스터다.
 *
 * html-to-image 의 toPng/toCanvas 는 내부적으로 requestAnimationFrame 을 기다리는데,
 * 브라우저 탭이 백그라운드면 rAF 가 실행되지 않아 영영 끝나지 않는다. 사용자가
 * 내보내는 동안 다른 탭을 봐도 멈추지 않도록 래스터화는 직접 처리한다.
 */
export async function exportPoster(node: HTMLElement, preset: AspectPreset) {
  const svgUrl = await toSvg(node, {
    width: preset.width,
    height: preset.height,
    style: { transform: "none", transformOrigin: "top left", margin: "0" },
  });

  const img = await decodeSvg(svgUrl);
  const canvas = document.createElement("canvas");
  canvas.width = preset.width;
  canvas.height = preset.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("캔버스를 만들 수 없습니다.");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw new Error("PNG 변환에 실패했습니다.");

  const url = URL.createObjectURL(blob);
  triggerDownload(url, `outfit-decompose-${preset.ratio.replace(":", "x")}-${stamp()}.png`);
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function exportJson(analysis: AnalysisResult, items: OutfitItem[]) {
  const payload = {
    title: analysis.title,
    moodKeywords: analysis.moodKeywords,
    paletteHex: analysis.paletteHex,
    person: analysis.person,
    items: items.map(({ label, category, weight, visualPrompt, attributes }) => ({
      label,
      category,
      weight,
      visualPrompt,
      ...attributes,
    })),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  triggerDownload(URL.createObjectURL(blob), `outfit-decompose-${stamp()}.json`);
}

const CSV_HEADERS = [
  "label",
  "category",
  "상품명",
  "컬러명",
  "컬러HEX",
  "소재",
  "핏",
  "패턴",
  "디테일",
  "스타일키워드",
];

function csvCell(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

export function exportCsv(items: OutfitItem[]) {
  const rows = items.map((item) =>
    [
      item.label,
      item.category,
      item.attributes.nameKo,
      item.attributes.colorName,
      item.attributes.colorHex,
      item.attributes.material,
      item.attributes.fit,
      item.attributes.pattern,
      item.attributes.details,
      item.attributes.styleKeywords.join(" / "),
    ]
      .map(csvCell)
      .join(","),
  );
  // 엑셀이 UTF-8 로 인식하도록 BOM 을 붙인다.
  const csv = `﻿${CSV_HEADERS.map(csvCell).join(",")}\n${rows.join("\n")}`;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  triggerDownload(URL.createObjectURL(blob), `outfit-decompose-${stamp()}.csv`);
}

export function downloadItemImage(item: OutfitItem) {
  if (!item.image) return;
  triggerDownload(item.image, `${item.label.replace(/\W+/g, "-").toLowerCase()}.png`);
}
