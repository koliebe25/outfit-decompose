export const CATEGORY_SLOTS = [
  "HAIR ACCESSORY",
  "HAT",
  "TOP (OUTER)",
  "TOP (INNER)",
  "DRESS",
  "BOTTOM",
  "JEANS",
  "SKIRT",
  "BAG",
  "SHOES",
  "NECKLACE",
  "EARRINGS",
  "WATCH",
  "RINGS",
  "BELT",
  "EYEWEAR",
  "SOCKS",
  "ACCESSORIES",
] as const;

export type CategorySlot = (typeof CATEGORY_SLOTS)[number];

/** 아이템이 포스터에서 차지하는 시각적 비중. 레이아웃 그리드의 span 을 결정한다. */
export type ItemWeight = "hero" | "major" | "minor";

export interface OutfitItem {
  id: string;
  /** 포스터에 인쇄되는 영문 라벨 */
  label: string;
  category: CategorySlot | string;
  weight: ItemWeight;
  /** 이미지 생성 프롬프트에 쓰이는 상세 시각 묘사 (영문) */
  visualPrompt: string;
  attributes: ItemAttributes;
  /** data:image/png;base64,... */
  image?: string;
  status: "idle" | "pending" | "done" | "error";
  error?: string;
  /** 사용자가 직접 추가한 항목인지 */
  userAdded?: boolean;
}

export interface ItemAttributes {
  /** 한국어 표시명 (사이드패널·CSV용) */
  nameKo: string;
  colorName: string;
  colorHex: string;
  material: string;
  fit: string;
  pattern: string;
  details: string;
  styleKeywords: string[];
}

export interface PersonProfile {
  /** 3D 캐릭터 변환 프롬프트에 쓰이는 인물 묘사 (영문) */
  visualPrompt: string;
  hair: string;
  pose: string;
  bodyType: string;
}

export interface AnalysisResult {
  /** API 키가 없어 데모 데이터로 채워진 결과인지 */
  demo?: boolean;
  title: string;
  moodKeywords: string[];
  paletteHex: string[];
  person: PersonProfile;
  items: OutfitItem[];
}

export type AspectKey = "portrait" | "square" | "landscape";

export interface AspectPreset {
  key: AspectKey;
  labelKo: string;
  ratio: string;
  /** 내보내기 기준 픽셀 크기 */
  width: number;
  height: number;
  /** 화면 미리보기 기준 CSS 픽셀 폭 (내보낼 때 배율로 스케일업) */
  baseWidth: number;
  heroFlex: number;
  itemColumns: number;
}

export type QualityKey = "standard" | "pro";

export type Provider = "gemini" | "openai";

/** 사용자가 직접 넣은 키. 브라우저 세션에만 두고 서버에 저장하지 않는다. */
export interface KeySettings {
  provider: Provider;
  geminiKey: string;
  openaiKey: string;
}

export interface GenerateRequestItem {
  id: string;
  label: string;
  category: string;
  visualPrompt: string;
}
