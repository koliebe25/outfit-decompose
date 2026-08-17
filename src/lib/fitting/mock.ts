import type { ProductInfo } from "./types";

/**
 * 키가 하나도 없을 때 쓰는 데모 데이터.
 * 돈을 한 푼도 쓰지 않고 업로드 → 확인 → 결과 → 내보내기까지 전 과정을 돌려볼 수 있어야 한다.
 * 공개 배포 시 방문자의 기본 경험이 바로 이 모드다.
 */

export function mockProduct(): ProductInfo {
  return {
    demo: true,
    label: "TOP (OUTER)",
    slot: "OUTER",
    wearNote: "worn open over the inner top",
    visualPrompt:
      "A relaxed single-breasted blazer in warm sand-beige linen-blend twill, hip length, notched lapel, two-button front left open, straight shoulders with light padding, two flap pockets and one welt chest pocket, tonal topstitching, matte horn-look buttons, softly rumpled natural drape.",
    attributes: {
      nameKo: "샌드 베이지 린넨 싱글 블레이저",
      colorName: "샌드 베이지",
      colorHex: "#c9b191",
      material: "린넨 혼방 트윌",
      fit: "릴랙스드",
      pattern: "무지",
      details: "노치드 라펠, 투버튼, 플랩 포켓",
      styleKeywords: ["미니멀", "데일리", "오피스"],
    },
  };
}

/** 3뷰 시트 자리표시 이미지 (16:9). 비율·3등분 크롭·내보내기를 그대로 확인할 수 있다. */
export function mockSheet(colorHex = "#c9b191"): string {
  const w = 1536;
  const h = 864;
  const views = ["FRONT", "BACK", "RIGHT"];

  const figures = views
    .map((name, index) => {
      const cx = w * ((index * 2 + 1) / 6);
      const skin = index === 1 ? "#c9b6a4" : "#d8c3b0";
      return `
    <g>
      <circle cx="${cx}" cy="${h * 0.2}" r="${h * 0.072}" fill="${skin}"/>
      <path d="M ${cx - h * 0.075} ${h * 0.26} h ${h * 0.15} v ${h * 0.005} a ${h * 0.08} ${h * 0.08} 0 0 1 -${h * 0.15} 0 z" fill="#b9a08a" opacity="0.55"/>
      <rect x="${cx - h * 0.115}" y="${h * 0.27}" width="${h * 0.23}" height="${h * 0.3}" rx="${h * 0.03}" fill="${colorHex}"/>
      <rect x="${cx - h * 0.075}" y="${h * 0.55}" width="${h * 0.15}" height="${h * 0.24}" rx="${h * 0.02}" fill="#8c93a5"/>
      <rect x="${cx - h * 0.072}" y="${h * 0.79}" width="${h * 0.06}" height="${h * 0.028}" rx="${h * 0.012}" fill="#4a4540"/>
      <rect x="${cx + h * 0.012}" y="${h * 0.79}" width="${h * 0.06}" height="${h * 0.028}" rx="${h * 0.012}" fill="#4a4540"/>
      <ellipse cx="${cx}" cy="${h * 0.825}" rx="${h * 0.1}" ry="${h * 0.012}" fill="#000000" opacity="0.07"/>
      <text x="${cx}" y="${h * 0.9}" text-anchor="middle" font-family="sans-serif" font-size="${h * 0.035}" fill="#9a9086">${name}</text>
    </g>`;
    })
    .join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <rect width="${w}" height="${h}" fill="#ffffff"/>
    ${figures}
    <text x="${w / 2}" y="${h * 0.08}" text-anchor="middle" font-family="sans-serif" font-size="${h * 0.045}" fill="#c4bcb2" letter-spacing="6">DEMO</text>
  </svg>`;

  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}
