import type { AnalysisResult, OutfitItem } from "./types";

/**
 * GEMINI_API_KEY 가 없을 때 쓰이는 데모 데이터.
 * 키 발급 전에도 레이아웃·비율·내보내기를 그대로 확인할 수 있게 한다.
 */

type MockSeed = Pick<OutfitItem, "label" | "category" | "weight"> & {
  nameKo: string;
  colorHex: string;
  material: string;
  fit: string;
  pattern: string;
  details: string;
  keywords: string[];
};

const SEEDS: MockSeed[] = [
  {
    label: "HAIR",
    category: "HAIR",
    weight: "major",
    nameKo: "웨이브 미디엄 레이어드",
    colorHex: "#6b4a35",
    material: "-",
    fit: "-",
    pattern: "-",
    details: "가르마 반묶음, 끝단 웨이브",
    keywords: ["내추럴", "웨이브"],
  },
  {
    label: "TOP (OUTER)",
    category: "TOP (OUTER)",
    weight: "major",
    nameKo: "인디고 페이즐리 오버핏 가운 자켓",
    colorHex: "#26364f",
    material: "레이온 혼방",
    fit: "오버핏",
    pattern: "페이즐리",
    details: "골드 트리밍 밴딩, 오픈 프론트",
    keywords: ["보헤미안", "레이어드"],
  },
  {
    label: "TOP (INNER)",
    category: "TOP (INNER)",
    weight: "major",
    nameKo: "블랙 코튼 슬림 캐미솔",
    colorHex: "#141414",
    material: "코튼 저지",
    fit: "슬림",
    pattern: "무지",
    details: "얇은 스트랩, 라운드 넥",
    keywords: ["베이직", "미니멀"],
  },
  {
    label: "JEANS",
    category: "JEANS",
    weight: "major",
    nameKo: "라이트 워시 와이드 데님",
    colorHex: "#8fa8c4",
    material: "데님",
    fit: "와이드 스트레이트",
    pattern: "무지",
    details: "하이라이즈, 페이드 워싱",
    keywords: ["데일리", "와이드"],
  },
  {
    label: "BAG",
    category: "BAG",
    weight: "major",
    nameKo: "블랙 레더 호보 숄더백",
    colorHex: "#1b1b1b",
    material: "소가죽",
    fit: "미디엄",
    pattern: "무지",
    details: "커브드 실루엣, 골드 버클",
    keywords: ["모던", "데일리"],
  },
  {
    label: "SHOES",
    category: "SHOES",
    weight: "major",
    nameKo: "블랙 앤 화이트 로우 스니커즈",
    colorHex: "#2a2a2a",
    material: "레더",
    fit: "true to size",
    pattern: "컬러 블록",
    details: "패널 배색, 화이트 미드솔",
    keywords: ["스트릿", "캐주얼"],
  },
  {
    label: "NECKLACE",
    category: "NECKLACE",
    weight: "minor",
    nameKo: "골드 체인 스톤 펜던트 목걸이",
    colorHex: "#c9a227",
    material: "골드 도금",
    fit: "-",
    pattern: "-",
    details: "블랙 스톤 드롭 펜던트",
    keywords: ["레이어드", "골드"],
  },
  {
    label: "EARRINGS",
    category: "EARRINGS",
    weight: "minor",
    nameKo: "골드 트위스트 후프 이어링",
    colorHex: "#cba53a",
    material: "골드 도금",
    fit: "-",
    pattern: "-",
    details: "볼드 트위스트 링",
    keywords: ["볼드", "골드"],
  },
];

export function mockAnalysis(): AnalysisResult {
  return {
    title: "Outfit Details",
    moodKeywords: ["보헤미안", "캐주얼", "데일리", "레이어드"],
    paletteHex: ["#26364f", "#8fa8c4", "#141414", "#c9a227", "#e8e2d6"],
    person: {
      visualPrompt: "A stylized character with long wavy brown hair, mirror-selfie pose.",
      hair: "Long wavy brown hair, half-tied",
      pose: "Standing, holding a phone up for a mirror selfie, one hand in pocket",
      bodyType: "Slim, average height",
    },
    items: SEEDS.map((seed, index) => ({
      id: `mock-${index}`,
      label: seed.label,
      category: seed.category,
      weight: seed.weight,
      visualPrompt: `${seed.nameKo} — ${seed.details}`,
      status: "idle",
      attributes: {
        nameKo: seed.nameKo,
        colorName: seed.colorHex,
        colorHex: seed.colorHex,
        material: seed.material,
        fit: seed.fit,
        pattern: seed.pattern,
        details: seed.details,
        styleKeywords: seed.keywords,
      },
    })),
  };
}

/** 레이아웃 확인용 자리표시 이미지. 실제 생성물과 같은 자리를 차지한다. */
export function mockImage(label: string, hex: string, portrait: boolean) {
  const w = portrait ? 600 : 800;
  const h = portrait ? 900 : 800;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <rect x="${w * 0.12}" y="${h * 0.1}" width="${w * 0.76}" height="${h * 0.8}" rx="${w * 0.08}" fill="${hex}" opacity="0.9"/>
    <text x="50%" y="50%" text-anchor="middle" font-family="sans-serif" font-size="${w * 0.07}" fill="#ffffff" opacity="0.85">DEMO</text>
    <text x="50%" y="58%" text-anchor="middle" font-family="sans-serif" font-size="${w * 0.045}" fill="#ffffff" opacity="0.7">${label}</text>
  </svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}
