import type { FitAspect, ViewPreset } from "./types";

/** 내보내기 비율 3종. 생성 이미지를 자르지 않고 흰 여백으로 채워 맞춘다. */
export const FIT_ASPECTS: FitAspect[] = [
  {
    key: "square",
    labelKo: "정사각",
    ratio: "1:1",
    useKo: "네이버·쿠팡 대표 이미지",
    width: 1600,
    height: 1600,
  },
  {
    key: "portrait45",
    labelKo: "세로",
    ratio: "4:5",
    useKo: "인스타그램 피드",
    width: 1600,
    height: 2000,
  },
  {
    key: "portrait34",
    labelKo: "세로 긴",
    ratio: "3:4",
    useKo: "상세페이지 본문",
    width: 1500,
    height: 2000,
  },
];

/** 시트를 가로 3등분해 한 뷰만 꺼낼 수 있다. 프롬프트가 3등분 배치를 강제한다. */
export const VIEW_PRESETS: ViewPreset[] = [
  { key: "all", labelKo: "3뷰 전체" },
  { key: "front", labelKo: "정면", third: 0 },
  { key: "back", labelKo: "뒷면", third: 1 },
  { key: "side", labelKo: "우측면", third: 2 },
];
