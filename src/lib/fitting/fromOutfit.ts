import type { OutfitItem } from "../types";
import type { ProductInfo, ProductSlot } from "./types";

/**
 * 룩북 앱의 아이템을 Fitting Room 의 제품으로 옮긴다.
 *
 * 두 앱의 속성 구조(ItemAttributes / ProductAttributes)가 같아서 실제로 채워야 하는 것은
 * 두 개뿐이다 — 몸의 어느 자리에 놓이는지(slot)와 어떻게 걸치는지(wearNote).
 * 이 둘이 있어야 "이 자리의 옷만 교체" 규칙이 성립한다.
 */

const CATEGORY_TO_SLOT: Record<string, ProductSlot> = {
  "TOP (OUTER)": "OUTER",
  "TOP (INNER)": "TOP",
  DRESS: "DRESS",
  BOTTOM: "BOTTOM",
  JEANS: "BOTTOM",
  SKIRT: "BOTTOM",
  SHOES: "SHOES",
  BAG: "BAG",
  HAT: "HAT",
};

const WEAR_NOTE: Record<ProductSlot, string> = {
  OUTER: "worn open over the inner top",
  TOP: "worn on the upper body",
  BOTTOM: "worn on the lower body, at the natural waist",
  DRESS: "worn as a one-piece over the body",
  SHOES: "worn on both feet",
  BAG: "carried on one shoulder",
  HAT: "worn on the head, leaving the hair visible around it",
  ACCESSORY: "worn in its natural position on the body",
};

/** 목록에 없는 라벨(목걸이·시계·벨트 등)은 전부 액세서리로 본다. */
export function slotOf(category: string): ProductSlot {
  return CATEGORY_TO_SLOT[category.toUpperCase()] ?? "ACCESSORY";
}

export function toProductInfo(item: OutfitItem): ProductInfo {
  const slot = slotOf(item.category);
  return {
    label: item.label,
    slot,
    wearNote: WEAR_NOTE[slot],
    visualPrompt: item.visualPrompt,
    attributes: { ...item.attributes },
  };
}
