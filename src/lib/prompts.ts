import type { OutfitItem, PersonProfile } from "./types";

/**
 * 포스터 전체가 실사다. 히어로(착용 컷)와 아이템(제품 컷)이 톤을 공유해야
 * 상품 광고 자산으로 함께 쓸 수 있다. 다만 촬영 종류가 달라
 * (인물 화보 vs 카탈로그 제품컷) 스타일 규칙은 나눠 둔다.
 *
 * 인물은 폰으로 얼굴을 가린 미러 셀카 포즈로 고정해 초상권을 보호한다.
 */
const FRAME_RULES = `
FRAMING & BACKGROUND (identical for every image in this set):
- Camera straight-on, zero perspective distortion, no tilt, subject centered.
- Fill the entire background with ONE flat pure white (#FFFFFF). Nothing else.
- Never draw a checkerboard, a grey-and-white tile grid, or any repeating square pattern.
  That pattern is a transparency placeholder from image editors and must never appear.
- No floor, no wall, no table, no surface, no backdrop, no scenery, no gradient,
  no vignette, no cast shadow on any surface.
- Absolutely no text, no watermark, no logo, no label, no caption, no measurement marks,
  no arrows, no border, no frame anywhere in the image.
`.trim();

/** 히어로 컷 전용 — 실사 인물 착용 화보. */
export const PORTRAIT_STYLE = `
RENDER STYLE — photorealistic full-body fashion photograph:
- A real photograph of a real person. Real skin, real hair strands, real fabric with
  visible weave and natural drape. Never an illustration, never a 3D render, never
  a cartoon, never a doll or figurine, never CGI.
- Shot on a full-frame camera with a 50mm lens, sharp focus, natural depth,
  accurate exposure, neutral white balance.
- Lighting: soft even daylight-balanced studio light, gentle shadows, no harsh
  speculars, no coloured light, no heavy retouching.
- Colour: true to the garment colours in the reference photo.

${FRAME_RULES}
`.trim();

/**
 * 아이템 컷 전용 — 실사 이커머스 제품 사진.
 * 결과물이 그대로 상품 광고·상세페이지에 쓰이므로 재해석을 금지한다.
 */
export const PRODUCT_STYLE = `
RENDER STYLE — professional e-commerce product photography, photorealistic:
- A real photograph, not an illustration and not a 3D render. Real fabric with visible
  weave and surface texture, real stitching, real hardware with true metal reflections,
  natural material drape and weight.
- Sharp focus edge to edge, high detail, accurate exposure, neutral white balance.
- Lighting: large soft studio softbox from the front-upper-left plus fill, the even
  shadowless look of a catalogue shot. No harsh speculars, no coloured light.
- Colour accuracy is critical: the rendered colour must match the reference garment.

FIDELITY (this image will be used in real product advertising):
- Reproduce the actual product exactly as it appears in the reference photo.
- Do NOT redesign, restyle, modernise, embellish, or "improve" it. Do not add pockets,
  buttons, seams, prints, logos or trims that are not visible in the reference.
- Keep the pattern at its true scale and alignment, and keep proportions honest.

${FRAME_RULES}
`.trim();

export const ANALYSIS_SYSTEM = `
You are a senior fashion merchandiser preparing a lookbook breakdown sheet.
You examine a single full-body photo of one person and decompose the outfit into
individually purchasable/renderable components.

RULES
1. Only list components you can actually SEE. Never invent an item. If there is no
   outerwear, do not emit a TOP (OUTER) entry. If the shoes are cropped out of frame,
   do not emit SHOES.
2. Merge tiny same-kind jewelry into one entry (e.g. three rings -> "RINGS").
3. NEVER emit an item for the hairstyle itself. Hair is not a product.
   Only when the person actually WEARS a hair product — a clip, pin, ribbon, headband,
   scrunchie, barrette — emit it as "HAIR ACCESSORY", describing only the object.
   A hat, cap or beanie is "HAT" instead. If there is no such product, emit neither.
4. Order items by visual importance: outerwear and main garments first, then bag and
   shoes, then small accessories.
5. Emit between 4 and 9 items. If you find more, merge the least important ones.
6. "weight" controls poster sizing:
   - "major": full garments (outer, inner top, bottom, dress, bag, shoes, hat)
   - "minor": small accessories (jewelry, eyewear, watch, hair clip, socks, belt)
   - "hero" is reserved and must never be used.
7. visualPrompt must be an English description dense enough to redraw the item from
   scratch WITHOUT seeing the photo: silhouette, cut, length, closure, collar/neckline,
   sleeve type, exact color, pattern scale and layout, material and its sheen, hardware
   finish, stitching, and any distinguishing detail. 40-70 words. Describe ONLY the
   garment itself, never the person wearing it, never a background.
8. label is the caption printed on the poster. It MUST be exactly one of these strings,
   chosen as the closest fit, and must NOT be a descriptive phrase:
   HAIR ACCESSORY / HAT / TOP (OUTER) / TOP (INNER) / DRESS / BOTTOM / JEANS / SKIRT /
   BAG / SHOES / NECKLACE / EARRINGS / WATCH / RINGS / BELT / EYEWEAR / SOCKS /
   ACCESSORIES
   Write "TOP (OUTER)" for a shirt worn open over another top, "TOP (INNER)" for the
   layer underneath. Set category to the same string as label.
   Never write things like "PLAID SHIRT", "BOW HAIRPIN" or "WIDE JEANS" — the specific
   description belongs in attributes.nameKo, not on the poster.
9. attributes.nameKo is a natural Korean product name a Korean MD would write,
   e.g. "인디고 페이즐리 오버핏 가운 자켓".
10. colorHex must be the dominant color sampled from the actual garment.

PERSON PROFILE
Describe the person for a photorealistic full-body fashion photograph: hair
colour/length/texture and approximate build. Do NOT describe the face — the face will be
hidden behind a phone. Do not describe clothing in person.visualPrompt — the clothing is
handled separately. For "pose", just note the general standing posture. Never describe
skin tone with food metaphors; use plain neutral wording. Never guess age, ethnicity,
or identity.
`.trim();

export const ANALYSIS_SCHEMA = {
  type: "object",
  properties: {
    title: {
      type: "string",
      description: "Short English poster title, 2-4 words, e.g. 'Outfit Details'",
    },
    moodKeywords: {
      type: "array",
      items: { type: "string" },
      description: "3-5 Korean style keywords, e.g. ['보헤미안','캐주얼','데일리']",
    },
    paletteHex: {
      type: "array",
      items: { type: "string" },
      description: "4-6 dominant hex colors of the whole look",
    },
    person: {
      type: "object",
      properties: {
        visualPrompt: { type: "string" },
        hair: { type: "string" },
        pose: { type: "string" },
        bodyType: { type: "string" },
      },
      required: ["visualPrompt", "hair", "pose", "bodyType"],
    },
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          category: { type: "string" },
          weight: { type: "string", enum: ["major", "minor"] },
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
        required: ["label", "category", "weight", "visualPrompt", "attributes"],
      },
    },
  },
  required: ["title", "moodKeywords", "paletteHex", "person", "items"],
} as const;

export function buildHeroPrompt(person: PersonProfile, items: OutfitItem[]): string {
  const outfit = items.map((i) => `- ${i.label}: ${i.visualPrompt}`).join("\n");

  return `
A full-body mirror-selfie fashion photograph of one person wearing the outfit below.

${PORTRAIT_STYLE}

PERSON
${person.visualPrompt}
Hair: ${person.hair}
Build: ${person.bodyType}

POSE — this exact pose, regardless of the pose in the reference photo:
Standing straight and facing the camera, holding a smartphone up in front of their own
face with one hand at roughly eye level, taking a mirror selfie. The other arm rests
naturally at the side or with the hand in a pocket.

FACE — mandatory, this is a privacy requirement:
The raised smartphone must FULLY cover the face. Not one facial feature may be visible:
no eyes, no eyebrows, no nose, no mouth, no chin, no jawline, no cheeks. The phone is
held flat, parallel to the camera, large enough and positioned high enough to hide the
whole face from hairline to chin. Hair may frame the sides of the phone.
Do not reconstruct, reveal, peek around, or show a reflection of the face anywhere.
If the face would still be partly visible, enlarge the phone until it is fully hidden.

OUTFIT — the person wears exactly this, nothing added, nothing removed:
${outfit}

OUTPUT
- Full body, head to feet, entirely inside the frame with a small margin at top and bottom.
- Flat pure white (#FFFFFF) background as specified above. Keep the person clearly
  separated from it: a soft but definite outline everywhere, and never let a white
  garment bleed into the background — shade white garments a few steps darker than the
  background so their silhouette stays readable.
- One person only. No duplicates, no mirror frame, no visible reflection, no extra limbs.
`.trim();
}

export function buildItemPrompt(item: OutfitItem): string {
  const subject = `A single flat-lay product photograph of one garment/accessory, shown
alone with nothing else in frame. No mannequin, no hanger, no person, no body parts,
no hands, no hair, no packaging, no props, no second item, no size chart.`;

  const framing =
    item.weight === "minor"
      ? `Centered, filling about 70% of the frame, arranged neatly. If the item is
naturally a pair or a small set, show the set together in one tidy arrangement.`
      : `Centered, filling about 88% of the frame, laid flat and shot from directly above
the way a catalogue product photo would show it (tops laid open and symmetrical, bottoms
laid flat with legs together, bags upright, shoes as a three-quarter pair).`;

  return `
${subject}

${PRODUCT_STYLE}

ITEM — reproduce exactly, this is the only subject:
${item.visualPrompt}

REFERENCE
The attached photo shows this item being worn. Match its true color, pattern scale,
proportion and material. Reconstruct the parts hidden by the body or by other garments
so the item is shown complete and undistorted.

FRAMING
${framing}

OUTPUT
- Flat pure white (#FFFFFF) background as specified above. If the item itself is white or
  near-white, let its natural fabric shading and a soft contact shadow under its edges
  keep the silhouette clearly readable against the white.
- Exactly one subject. No collage, no grid, no variations, no alternate angles.
`.trim();
}
