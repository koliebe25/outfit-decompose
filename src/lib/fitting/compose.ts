"use client";

import { VIEW_PRESETS } from "./aspects";
import type { FitAspect, ViewKey } from "./types";

/**
 * 브라우저 캔버스에서만 도는 코드. 생성 이미지는 흰 배경 그대로 두고
 * 비율만 맞춘다 — 배경을 지우지 않으므로 "흰 옷이 배경과 함께 사라지는" 경로 자체가 없다.
 */

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("이미지를 불러오지 못했습니다."));
    image.src = src;
  });
}

/** 3뷰 시트에서 잘라낼 원본 영역. all 이면 전체. */
function sourceRect(image: HTMLImageElement, view: ViewKey) {
  const preset = VIEW_PRESETS.find((v) => v.key === view);
  if (!preset || preset.third === undefined) {
    return { sx: 0, sy: 0, sw: image.naturalWidth, sh: image.naturalHeight };
  }
  const third = image.naturalWidth / 3;
  return {
    sx: Math.round(third * preset.third),
    sy: 0,
    sw: Math.round(third),
    sh: image.naturalHeight,
  };
}

export interface ComposeOptions {
  image: string;
  aspect: FitAspect;
  view: ViewKey;
  /** 캔버스 가장자리 여백 비율 (0~0.2) */
  margin?: number;
}

/** 선택한 비율의 흰 캔버스 한가운데에 이미지를 잘리지 않게 앉힌 PNG data URL. */
export async function composeExport({
  image,
  aspect,
  view,
  margin = 0.05,
}: ComposeOptions): Promise<string> {
  const source = await loadImage(image);
  const canvas = document.createElement("canvas");
  canvas.width = aspect.width;
  canvas.height = aspect.height;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("캔버스를 만들 수 없습니다.");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";

  const { sx, sy, sw, sh } = sourceRect(source, view);
  const boxW = canvas.width * (1 - margin * 2);
  const boxH = canvas.height * (1 - margin * 2);
  const scale = Math.min(boxW / sw, boxH / sh);
  const drawW = sw * scale;
  const drawH = sh * scale;

  ctx.drawImage(
    source,
    sx,
    sy,
    sw,
    sh,
    (canvas.width - drawW) / 2,
    (canvas.height - drawH) / 2,
    drawW,
    drawH,
  );

  return canvas.toDataURL("image/png");
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/** 업로드한 파일을 data URL 로. 긴 변 1600px 로 줄여 요청 크기를 줄인다. */
export async function fileToDataUrl(file: File, maxEdge = 1600): Promise<string> {
  const raw = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("파일을 읽지 못했습니다."));
    reader.readAsDataURL(file);
  });

  const image = await loadImage(raw);
  const longest = Math.max(image.naturalWidth, image.naturalHeight);
  if (longest <= maxEdge) return raw;

  const scale = maxEdge / longest;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return raw;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.92);
}

/**
 * 이미 data URL 인 이미지를 줄인다. 제품컷 원본은 1K~2K PNG 라 그대로 저장하면
 * 무겁고, 참조 이미지로 쓰는 데는 1024px 이면 충분하다.
 */
export async function downscaleDataUrl(dataUrl: string, maxEdge = 1024): Promise<string> {
  const image = await loadImage(dataUrl);
  const longest = Math.max(image.naturalWidth, image.naturalHeight);
  const scale = Math.min(1, maxEdge / longest);

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;

  // 제품컷은 흰 배경이므로 투명 영역이 검게 남지 않도록 흰색을 먼저 깐다.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.92);
}

/** public/products 의 이미지는 URL 이라 서버로 보내기 전에 data URL 로 바꿔야 한다. */
export async function urlToDataUrl(url: string): Promise<string> {
  if (url.startsWith("data:")) return url;
  const response = await fetch(url);
  if (!response.ok) throw new Error("제품 이미지를 불러오지 못했습니다.");
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("제품 이미지를 읽지 못했습니다."));
    reader.readAsDataURL(blob);
  });
}
