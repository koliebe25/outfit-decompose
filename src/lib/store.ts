"use client";

import { create } from "zustand";
import { cleanupCutout } from "./imageProcessing";
import type {
  AnalysisResult,
  AspectKey,
  KeySettings,
  OutfitItem,
  Provider,
  QualityKey,
} from "./types";

type Step = "upload" | "review" | "result";

/**
 * API 키는 sessionStorage 에만 둔다. 탭을 닫으면 사라지므로 공용 PC 에 남지 않고,
 * 서버로는 요청 본문에 실려 그 요청을 처리할 때만 쓰이고 저장되지 않는다.
 */
const KEY_STORAGE = "outfit-decompose-keys";

const EMPTY_KEYS: KeySettings = { provider: "gemini", geminiKey: "", openaiKey: "" };

function loadKeys(): KeySettings {
  try {
    const raw = window.sessionStorage.getItem(KEY_STORAGE);
    return raw ? { ...EMPTY_KEYS, ...(JSON.parse(raw) as Partial<KeySettings>) } : EMPTY_KEYS;
  } catch {
    return EMPTY_KEYS;
  }
}

function persistKeys(keys: KeySettings) {
  try {
    window.sessionStorage.setItem(KEY_STORAGE, JSON.stringify(keys));
  } catch {
    // 시크릿 모드 등에서 저장이 막혀도 이번 세션 동안은 메모리 상태로 동작한다.
  }
}

interface State {
  step: Step;
  sourceImage?: string;
  analysis?: AnalysisResult;
  items: OutfitItem[];
  heroImage?: string;
  heroStatus: OutfitItem["status"];
  aspect: AspectKey;
  quality: QualityKey;
  analyzing: boolean;
  generating: boolean;
  error?: string;
  keys: KeySettings;
  /** sessionStorage 를 읽어온 뒤인지. 서버 렌더와 첫 클라이언트 렌더를 맞추기 위해 필요하다. */
  keysHydrated: boolean;

  setSource: (dataUrl: string) => void;
  setAspect: (aspect: AspectKey) => void;
  setQuality: (quality: QualityKey) => void;
  setKeys: (patch: Partial<KeySettings>) => void;
  hydrateKeys: () => void;
  analyze: () => Promise<void>;
  updateItem: (id: string, patch: Partial<OutfitItem>) => void;
  removeItem: (id: string) => void;
  addItem: () => void;
  moveItem: (id: string, direction: -1 | 1) => void;
  generateAll: () => Promise<void>;
  regenerateItem: (id: string) => Promise<void>;
  regenerateHero: () => Promise<void>;
  reset: () => void;
}

/** 선택한 프로바이더에 맞는 키만 실어 보낸다. 빈 문자열이면 서버 내장 키가 쓰인다. */
function credentialsOf(keys: KeySettings): { provider: Provider; apiKey: string } {
  return {
    provider: keys.provider,
    apiKey: keys.provider === "openai" ? keys.openaiKey.trim() : keys.geminiKey.trim(),
  };
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await response.json();
  if (!response.ok) throw new Error(json.error ?? "요청에 실패했습니다.");
  return json as T;
}

/** 동시 요청이 많으면 무료 등급에서 바로 429 가 난다. 3개씩 흘려보낸다. */
async function pool<T>(tasks: Array<() => Promise<T>>, size = 3) {
  const queue = [...tasks];
  const workers = Array.from({ length: Math.min(size, queue.length) }, async () => {
    while (queue.length) {
      const task = queue.shift();
      if (task) await task();
    }
  });
  await Promise.all(workers);
}

export const useStore = create<State>((set, get) => ({
  step: "upload",
  items: [],
  heroStatus: "idle",
  aspect: "portrait",
  // 기본은 가장 싼 티어(Nano Banana 2 Lite). 광고용 최종본은 "프로"로 올려서 뽑는다.
  quality: "standard",
  analyzing: false,
  generating: false,
  // 서버 렌더와 첫 클라이언트 렌더가 같아야 하므로 여기서는 저장소를 읽지 않는다.
  // 실제 값은 마운트 후 hydrateKeys() 로 채워진다.
  keys: EMPTY_KEYS,
  keysHydrated: false,

  setSource: (dataUrl) => set({ sourceImage: dataUrl, error: undefined }),
  setAspect: (aspect) => set({ aspect }),
  setQuality: (quality) => set({ quality }),
  setKeys: (patch) =>
    set((state) => {
      const keys = { ...state.keys, ...patch };
      persistKeys(keys);
      return { keys };
    }),

  hydrateKeys: () => {
    // 한 번만. 저장이 막힌 환경(시크릿 모드)에서 재마운트 시 입력값이 날아가지 않게 한다.
    if (get().keysHydrated) return;
    set({ keys: loadKeys(), keysHydrated: true });
  },

  analyze: async () => {
    const { sourceImage, keys } = get();
    if (!sourceImage) return;
    set({ analyzing: true, error: undefined });
    try {
      const analysis = await postJson<AnalysisResult>("/api/analyze", {
        image: sourceImage,
        ...credentialsOf(keys),
      });
      set({ analysis, items: analysis.items, step: "review" });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "분석에 실패했습니다." });
    } finally {
      set({ analyzing: false });
    }
  },

  updateItem: (id, patch) =>
    set((state) => ({
      items: state.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    })),

  removeItem: (id) => set((state) => ({ items: state.items.filter((i) => i.id !== id) })),

  addItem: () =>
    set((state) => ({
      items: [
        ...state.items,
        {
          id: `custom-${Date.now()}`,
          label: "NEW ITEM",
          category: "ACCESSORIES",
          weight: "minor",
          visualPrompt: "",
          userAdded: true,
          status: "idle",
          attributes: {
            nameKo: "새 아이템",
            colorName: "",
            colorHex: "#cccccc",
            material: "",
            fit: "",
            pattern: "",
            details: "",
            styleKeywords: [],
          },
        },
      ],
    })),

  moveItem: (id, direction) =>
    set((state) => {
      const index = state.items.findIndex((i) => i.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= state.items.length) return state;
      const items = [...state.items];
      [items[index], items[target]] = [items[target], items[index]];
      return { items };
    }),

  regenerateItem: async (id) => {
    const { sourceImage, quality, items, keys } = get();
    const item = items.find((i) => i.id === id);
    if (!sourceImage || !item) return;
    get().updateItem(id, { status: "pending", error: undefined });
    try {
      const { image } = await postJson<{ image: string }>("/api/generate", {
        kind: "item",
        sourceImage,
        quality,
        item,
        ...credentialsOf(keys),
      });
      get().updateItem(id, { image: await cleanupCutout(image), status: "done" });
    } catch (error) {
      get().updateItem(id, {
        status: "error",
        error: error instanceof Error ? error.message : "생성 실패",
      });
    }
  },

  regenerateHero: async () => {
    const { sourceImage, quality, analysis, items, keys } = get();
    if (!sourceImage || !analysis) return;
    set({ heroStatus: "pending" });
    try {
      const { image } = await postJson<{ image: string }>("/api/generate", {
        kind: "hero",
        sourceImage,
        quality,
        person: analysis.person,
        items,
        ...credentialsOf(keys),
      });
      // 히어로는 리넨 배경 위에 서므로 흰 배경을 실제로 걷어낸다.
      set({ heroImage: await cleanupCutout(image, true), heroStatus: "done" });
    } catch (error) {
      set({
        heroStatus: "error",
        error: error instanceof Error ? error.message : "히어로 컷 생성 실패",
      });
    }
  },

  generateAll: async () => {
    const { items } = get();
    set({
      generating: true,
      step: "result",
      error: undefined,
      heroStatus: "pending",
      items: items.map((item) => ({ ...item, status: "pending", error: undefined })),
    });

    const tasks = [
      () => get().regenerateHero(),
      ...get().items.map((item) => () => get().regenerateItem(item.id)),
    ];
    await pool(tasks, 3);
    set({ generating: false });
  },

  reset: () =>
    set({
      step: "upload",
      sourceImage: undefined,
      analysis: undefined,
      items: [],
      heroImage: undefined,
      heroStatus: "idle",
      error: undefined,
    }),
}));
