/**
 * Fitting Room — 소비자 전신 사진 + 제품 디스플레이컷 → 3뷰 착용 이미지 1장.
 *
 * 룩북 앱(src/lib/*)과 같은 저장소에 있지만 상태·프롬프트·화면을 공유하지 않는다.
 * 공통으로 쓰는 것은 오류 해석(errors.ts)과 단가표(pricing.ts)뿐이다.
 */

/** 제품이 몸에서 차지하는 자리. 어떤 옷을 대체할지 프롬프트가 이 값으로 결정된다. */
export const PRODUCT_SLOTS = [
  "OUTER",
  "TOP",
  "BOTTOM",
  "DRESS",
  "SHOES",
  "BAG",
  "HAT",
  "ACCESSORY",
] as const;

export type ProductSlot = (typeof PRODUCT_SLOTS)[number];

export const SLOT_LABEL_KO: Record<ProductSlot, string> = {
  OUTER: "아우터",
  TOP: "상의",
  BOTTOM: "하의",
  DRESS: "원피스",
  SHOES: "신발",
  BAG: "가방",
  HAT: "모자",
  ACCESSORY: "액세서리",
};

/** 카탈로그에 뜨는 제품 한 칸. */
export interface CatalogProduct {
  id: string;
  /**
   * builtin = public/products 폴더에서 읽어온 것
   * user    = 이 브라우저에서 올린 것
   * saved   = Outfit Decompose 에서 분해해 보관함에 넣은 것
   */
  source: "builtin" | "user" | "saved";
  name: string;
  /** builtin 은 "/products/xxx.jpg", 나머지는 data URL */
  image: string;
  /**
   * 이미 분석이 끝난 제품이면 그 결과. 있으면 분석 요청을 건너뛰므로 비용이 들지 않는다.
   * (saved 제품만 가진다)
   */
  info?: ProductInfo;
}

export interface ProductAttributes {
  nameKo: string;
  colorName: string;
  colorHex: string;
  material: string;
  fit: string;
  pattern: string;
  details: string;
  styleKeywords: string[];
}

/** 제품 디스플레이컷 1장을 분석한 결과. 사용자가 손으로 고칠 수 있다. */
export interface ProductInfo {
  /** API 키가 없어 데모 데이터로 채워진 결과인지 */
  demo?: boolean;
  /** 화면에 뜨는 영문 라벨 (예: "TOP (OUTER)") */
  label: string;
  slot: ProductSlot;
  /** 이 제품을 어떻게 입는지 (영문 한 줄). 예: "worn open over the inner top" */
  wearNote: string;
  /** 이미지 생성 프롬프트에 그대로 들어가는 상세 묘사 (영문 40~70단어) */
  visualPrompt: string;
  attributes: ProductAttributes;
}

/** 내보내기 비율. 생성 이미지를 자르지 않고 흰 여백을 채워 맞춘다. */
export type FitAspectKey = "square" | "portrait45" | "portrait34";

export interface FitAspect {
  key: FitAspectKey;
  labelKo: string;
  ratio: string;
  useKo: string;
  width: number;
  height: number;
}

/** 3뷰 시트에서 잘라낼 조각. all 은 시트 전체. */
export type ViewKey = "all" | "front" | "back" | "side";

export interface ViewPreset {
  key: ViewKey;
  labelKo: string;
  /** 시트를 가로 3등분했을 때의 인덱스. all 이면 undefined */
  third?: 0 | 1 | 2;
}
