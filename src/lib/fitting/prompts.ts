import type { ProductInfo, ProductSlot } from "./types";

/**
 * 이 앱 품질의 90%가 이 파일에 있다. 화면·상태·API 코드를 건드리지 않고
 * 여기만 고쳐서 결과물의 화풍과 규칙을 바꿀 수 있도록 전부 모아 둔다.
 */

/* ── 공통 프레이밍 ─────────────────────────────────────────── */

/**
 * 체크무늬 금지 문구를 지우지 말 것. "투명 배경"을 요청하면 모델이 편집 프로그램의
 * 회색 격자를 그림으로 그려서 반환한다 (Gemini 이미지 API 는 JPEG 만 돌려주므로
 * 애초에 알파 채널이 없다).
 */
const FRAME_RULES = `FRAMING & BACKGROUND:
- Fill the entire background with ONE flat pure white (#FFFFFF) seamless studio backdrop.
- Never draw a checkerboard, a grey-and-white tile grid, or any repeating square pattern.
  That pattern is a transparency placeholder from image editors and must never appear.
- No room, no wall corner, no visible floor line, no furniture, no props, no scenery,
  no gradient, no vignette, no reflection.
- The only shadow allowed is a very soft contact shadow directly beneath the shoes.
- Absolutely no text, no numbers, no view labels, no watermark, no logo, no caption,
  no arrows, no measurement marks, no dividing lines, no borders anywhere in the image.`;

const PHOTO_STYLE = `RENDER STYLE — one photorealistic e-commerce fitting photograph:
- A real photograph of a real person. Real skin with pores, real individual hair strands,
  real fabric with visible weave and natural drape. Never an illustration, never a 3D
  render, never a cartoon, never a mannequin, never CGI, never a doll.
- Shot on a full-frame camera with an 85mm lens at eye level, straight-on, sharp focus
  edge to edge, no perspective distortion, no tilt, no wide-angle stretch.
- Lighting: large soft daylight-balanced studio softbox plus fill — even, shadowless,
  the look of a catalogue lookbook shot. No coloured light, no harsh speculars.
- Neutral white balance, accurate exposure, no heavy retouching, no beauty filter.`;

/* ── 1. 제품 디스플레이컷 분석 ─────────────────────────────── */

export const PRODUCT_ANALYSIS_SYSTEM = `You are a senior fashion merchandiser writing a spec sheet for one single product.

You are given ONE photo of ONE product as it is displayed for sale — laid flat, hung on a
hanger, shot on a mannequin, or worn by a model. Describe ONLY the product itself.

RULES
1. If the photo shows a person or a mannequin wearing the item, ignore everything except
   the one main product. Never describe the model, the pose, the background or any other
   garment in the photo.
2. If several garments are visible, pick the single most prominent one and describe only it.
3. "slot" is where the product sits on the body. Choose exactly one of:
   OUTER (jacket, coat, cardigan worn over another top), TOP (shirt, tee, knit, blouse),
   BOTTOM (pants, jeans, skirt, shorts), DRESS (one-piece dress or jumpsuit),
   SHOES, BAG, HAT, ACCESSORY (jewelry, eyewear, belt, scarf, watch).
4. "wearNote" is ONE short English clause describing how this item is normally worn,
   e.g. "worn open over the inner top", "tucked in at the waist", "carried on the left
   shoulder", "worn on both feet". It is used to place the item on a person.
5. "visualPrompt" must be an English description dense enough to redraw the product from
   scratch WITHOUT seeing the photo: silhouette, cut, length, closure, collar/neckline,
   sleeve type, exact colour, pattern scale and layout, material and its sheen, hardware
   finish, stitching and any distinguishing detail. 40-70 words. Describe ONLY the product,
   never a person, never a background.
6. "label" is a short uppercase category label, exactly one of:
   TOP (OUTER) / TOP (INNER) / DRESS / BOTTOM / JEANS / SKIRT / SHOES / BAG / HAT /
   NECKLACE / EARRINGS / WATCH / BELT / EYEWEAR / ACCESSORIES
   Never write a descriptive phrase like "PLAID SHIRT" or "WIDE JEANS" — the specific
   product name belongs in attributes.nameKo.
7. attributes.nameKo is a natural Korean product name a Korean MD would write,
   e.g. "인디고 페이즐리 오버핏 가운 자켓".
8. attributes.colorHex must be the dominant colour sampled from the actual product.`;

export const PRODUCT_ANALYSIS_SCHEMA = {
  type: "object",
  properties: {
    label: { type: "string" },
    slot: {
      type: "string",
      enum: ["OUTER", "TOP", "BOTTOM", "DRESS", "SHOES", "BAG", "HAT", "ACCESSORY"],
    },
    wearNote: { type: "string" },
    visualPrompt: { type: "string" },
    attributes: {
      type: "object",
      properties: {
        nameKo: { type: "string" },
        colorName: { type: "string" },
        colorHex: { type: "string" },
        material: { type: "string" },
        fit: { type: "string" },
        pattern: { type: "string" },
        details: { type: "string" },
        styleKeywords: { type: "array", items: { type: "string" } },
      },
      required: [
        "nameKo",
        "colorName",
        "colorHex",
        "material",
        "fit",
        "pattern",
        "details",
        "styleKeywords",
      ],
    },
  },
  required: ["label", "slot", "wearNote", "visualPrompt", "attributes"],
} as const;

export const PRODUCT_ANALYSIS_INSTRUCTION =
  "Analyze this product photo and return the spec sheet as JSON.";

/* ── 2. 3뷰 착용 이미지 ────────────────────────────────────── */

/**
 * 제품이 대체할 옷을 자리별로 지정한다. "나머지 옷은 그대로"라고만 쓰면
 * 모델이 원래 입고 있던 셔츠 위에 새 셔츠를 겹쳐 그리거나, 반대로 착장을 통째로 바꿔버린다.
 */
const SLOT_REPLACEMENT: Record<ProductSlot, string> = {
  OUTER:
    "The product is outerwear. Put it on over what the person already wears. If the person already wears a jacket or coat in the reference photo, remove that one first — only ONE outer layer may be visible.",
  TOP: "The product is a top. It replaces the top the person wears in the reference photo. Their bottoms, shoes and accessories stay exactly as they are.",
  BOTTOM:
    "The product is a bottom. It replaces the trousers/skirt the person wears in the reference photo. Their top, shoes and accessories stay exactly as they are.",
  DRESS:
    "The product is a one-piece. It replaces BOTH the top and the bottom the person wears in the reference photo. Their shoes and accessories stay exactly as they are.",
  SHOES:
    "The product is footwear. It replaces the shoes the person wears in the reference photo, on both feet. Everything else they wear stays exactly as it is.",
  BAG: "The product is a bag. Add it to the person as it is normally carried. Every garment they wear stays exactly as it is. Do not add a second bag.",
  HAT: "The product is headwear. Put it on the person's head, leaving their own hair visible around it. Every garment they wear stays exactly as it is.",
  ACCESSORY:
    "The product is a small accessory. Add it in its natural position on the body. Every garment they wear stays exactly as it is, and no other accessory is added.",
};

export interface TryOnPromptInput {
  /** 함께 입힐 제품들. 순서가 참조 이미지 순서와 같아야 한다. */
  products: ProductInfo[];
  /** 사용자가 추가로 적은 요청 (한글 가능). 비어 있으면 무시된다. */
  note?: string;
}

export function buildTryOnPrompt({ products, note }: TryOnPromptInput): string {
  const trimmed = note?.trim();
  const many = products.length > 1;

  // 참조 이미지 번호는 1번이 사람이므로 제품은 2번부터 시작한다.
  const productBlocks = products
    .map((product, index) =>
      [
        `PRODUCT ${index + 1} — reference photo ${index + 2} — ${product.label} (goes on: ${product.slot})`,
        product.visualPrompt,
        `How it is worn: ${product.wearNote}`,
        SLOT_REPLACEMENT[product.slot],
      ].join("\n"),
    )
    .join("\n\n");

  return `One single image showing the SAME ONE person in three full-body views, wearing ${
    many ? `ALL ${products.length} products from the other reference photos at the same time` : "the product from the second reference photo"
  }.

${PHOTO_STYLE}

${FRAME_RULES}

VIEW LAYOUT — this is the structure of the output image:
- The image is landscape and divided into three EQUAL vertical thirds of identical width.
- Left third: the person seen from the FRONT, facing the camera.
- Middle third: the SAME person seen from directly BEHIND — the back of the head and hair,
  no face at all.
- Right third: the SAME person seen from their RIGHT side, a clean 90-degree side profile.
- All three figures are the same person at the same scale, standing straight with arms
  relaxed at their sides, feet on one common baseline, head tops at the same height,
  evenly spaced with equal margins, each fully inside its own third from head to feet.
- No dividing line, no frame, no panel border, no drop shadow between the thirds — just
  one continuous white background behind all three.

REFERENCE 1 — THE PERSON (first attached photo):
This is a real person who is trying the product on. Keep their identity intact in every view:
- Same face — same facial structure, same eyes, nose, mouth, eyebrows, same skin tone.
  This must read as a photo of THIS person, not of a similar-looking model.
- Same hairstyle, same hair colour and length, same visible facial hair, same glasses if worn.
- Same body: same height, same build, same shoulder width, same waist, same limb proportions.
  Do NOT slim, lengthen, muscle up, beautify, retouch, change the age, or idealise the body
  in any way. An honest body shape is the entire point of a fitting image.
- Reuse only the person from this photo. Ignore its background, its lighting and its pose.

THE PRODUCTS TO PUT ON — ${products.length} item${many ? "s, all worn together in the same image" : ""}.
Each block below names the reference photo it comes from, describes the item, and says what
it replaces. Follow every block.

${productBlocks}

FIDELITY (this image will be used in real product advertising):
- Reproduce each product exactly as it appears in its own reference photo.
- Do NOT redesign, restyle, modernise, embellish or "improve" any of them. Do not add pockets,
  buttons, seams, prints, logos, trims or hardware that are not visible in the reference.
- Keep each item's colour, pattern scale and alignment, material sheen and proportions true to
  its reference. Show each product at the size it would really be on this body — do not resize
  anything to flatter the person.
${
  many
    ? `- Do not blend two products into one garment and do not swap their colours or materials.
  Each stays its own separate item.`
    : ""
}

WHAT CHANGES AND WHAT DOES NOT:
Everything else the person wears in the first reference photo is kept as it is, in the same
colours, in all three views. Do not add any garment or accessory that appears in neither
reference photo.${
    many
      ? `\nIf two of the listed products would occupy the same place on the body, wear the one listed
first and leave the other one out entirely rather than layering them oddly.`
      : ""
  }

CONSISTENCY ACROSS THE THREE VIEWS:
- It is one person photographed three times from three angles, not three different people.
- Every listed product appears in all three views, on the same place on the body.
- Each garment continues correctly around the body: the back view shows its actual back —
  back seams, yoke, hood, straps or closure — not a mirrored front.
- Identical lighting, identical colour, identical fabric and identical fit in all three views.

OUTPUT
- Head to feet fully inside the frame in every third, with a small even margin above the
  head and below the shoes.
- If a product or a garment is white or near-white, shade it a few steps darker than the
  background and keep a soft contact shadow at its edges so the silhouette stays readable
  against the white.
- Exactly three figures. No fourth view, no close-up inset, no collage tile, no duplicate
  limbs, no mirror.${trimmed ? `\n\nADDITIONAL REQUEST FROM THE USER (follow it unless it conflicts with the rules above):\n${trimmed}` : ""}`;
}
