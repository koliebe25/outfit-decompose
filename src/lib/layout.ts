import type { AspectKey, AspectPreset } from "./types";

/**
 * 포스터는 baseWidth x baseHeight 의 고정 픽셀 캔버스로 렌더된 뒤
 * CSS transform 으로만 축소되어 화면에 보인다. 내보낼 때는
 * width / baseWidth 배율로 그대로 확대되므로 레이아웃이 비율에 상관없이 일치한다.
 */
export const ASPECT_PRESETS: Record<AspectKey, AspectPreset> = {
  portrait: {
    key: "portrait",
    labelKo: "세로",
    ratio: "9:16",
    baseWidth: 900,
    height: 3200,
    width: 1800,
    heroFlex: 0.44,
    itemColumns: 2,
  },
  square: {
    key: "square",
    labelKo: "정방형",
    ratio: "1:1",
    baseWidth: 1200,
    width: 2400,
    height: 2400,
    heroFlex: 0.36,
    itemColumns: 2,
  },
  landscape: {
    key: "landscape",
    labelKo: "가로",
    ratio: "16:9",
    baseWidth: 1600,
    width: 3200,
    height: 1800,
    heroFlex: 0.24,
    itemColumns: 3,
  },
};

export const ASPECT_ORDER: AspectKey[] = ["portrait", "square", "landscape"];

export function baseHeightOf(preset: AspectPreset) {
  return Math.round((preset.baseWidth * preset.height) / preset.width);
}

/**
 * 아이템이 적으면 열을 줄여야 카드가 허전하게 늘어지지 않는다.
 * 세로 포스터에 아이템 3개면 1열이 훨씬 안정적이다.
 */
export function columnsFor(preset: AspectPreset, itemCount: number) {
  if (itemCount <= 3) return Math.min(preset.itemColumns, 1);
  if (itemCount <= 5) return Math.min(preset.itemColumns, 2);
  return preset.itemColumns;
}

/** 카드가 차지하는 그리드 행 수. 주요 의류는 두 배로 크게 잡는다. */
export function spanFor(weight: string) {
  return weight === "minor" ? 1 : 2;
}

/**
 * 카드들이 아이템 영역 높이를 정확히 채우도록 필요한 행 수를 구한다.
 * CSS 다단(column-count)은 콘텐츠 높이만큼만 차지해 포스터 하단이 비어버리므로,
 * 행 높이를 1fr 로 고정한 그리드에 배치한다.
 */
export function rowsFor(weights: string[], columns: number) {
  const totalSpan = weights.reduce((sum, weight) => sum + spanFor(weight), 0);
  return Math.max(1, Math.ceil(totalSpan / columns));
}
