"use client";

import { create } from "zustand";
import type { KeySettings, Provider, QualityKey } from "../types";
import { urlToDataUrl } from "./compose";
import { deleteSavedProduct, listSavedProducts } from "./savedProducts";
import type { CatalogProduct, FitAspectKey, ProductInfo, ViewKey } from "./types";

type Step = "setup" | "review" | "result";

/** 분석까지 끝나 입힐 준비가 된 제품 하나. */
export interface SelectedProduct {
  /** 카탈로그 id */
  id: string;
  name: string;
  /** data URL (public/products 의 URL 도 여기서는 data URL 로 바뀐 뒤다) */
  image: string;
  info: ProductInfo;
}

/**
 * API 키는 sessionStorage 에만 둔다. 탭을 닫으면 사라져 공용 PC 에 남지 않고,
 * 서버로는 요청 본문에 실려 그 요청을 처리할 때만 쓰이고 저장되지 않는다.
 * 룩북 앱과 키를 공유하지 않도록 저장 키 이름을 따로 쓴다.
 */
const KEY_STORAGE = "fitting-room-keys";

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

/** 동시 요청이 많으면 속도 제한에 걸린다. 3개씩 흘려보낸다. */
async function pool<T>(tasks: Array<() => Promise<T>>, size = 3) {
  const queue = [...tasks];
  await Promise.all(
    Array.from({ length: Math.min(size, queue.length) }, async () => {
      while (queue.length) {
        const task = queue.shift();
        if (task) await task();
      }
    }),
  );
}

interface State {
  step: Step;
  /** 소비자 전신 사진 (data URL) */
  personImage?: string;
  catalog: CatalogProduct[];
  catalogLoaded: boolean;
  /** 고른 제품들의 카탈로그 id. 순서가 곧 착용 우선순위다. */
  selectedIds: string[];
  /** 분석까지 끝난 제품들 (review·result 단계에서 쓰인다) */
  products: SelectedProduct[];
  note: string;
  quality: QualityKey;
  aspect: FitAspectKey;
  view: ViewKey;
  sheet?: string;
  sheetDemo?: boolean;
  analyzing: boolean;
  generating: boolean;
  error?: string;
  keys: KeySettings;
  /** sessionStorage 를 읽어온 뒤인지. 서버 렌더와 첫 클라이언트 렌더를 맞추기 위해 필요하다. */
  keysHydrated: boolean;

  setPerson: (dataUrl?: string) => void;
  loadCatalog: () => Promise<void>;
  addUserProduct: (name: string, dataUrl: string) => void;
  removeUserProduct: (id: string) => void;
  removeSaved: (id: string) => Promise<void>;
  toggle: (id: string) => void;
  selectAll: () => void;
  clearSelection: () => void;
  setNote: (note: string) => void;
  setQuality: (quality: QualityKey) => void;
  setAspect: (aspect: FitAspectKey) => void;
  setView: (view: ViewKey) => void;
  setKeys: (patch: Partial<KeySettings>) => void;
  hydrateKeys: () => void;
  updateProduct: (id: string, patch: Partial<ProductInfo>) => void;
  updateAttribute: (id: string, patch: Partial<ProductInfo["attributes"]>) => void;
  dropProduct: (id: string) => void;
  analyze: () => Promise<void>;
  generate: () => Promise<void>;
  backToReview: () => void;
  reset: () => void;
}

export const useFittingStore = create<State>((set, get) => ({
  step: "setup",
  catalog: [],
  catalogLoaded: false,
  selectedIds: [],
  products: [],
  note: "",
  // 기본은 가장 싼 티어(Nano Banana 2 Lite). 광고용 최종본은 "프로"로 올려서 뽑는다.
  quality: "standard",
  aspect: "portrait45",
  view: "all",
  analyzing: false,
  generating: false,
  // 서버 렌더와 첫 클라이언트 렌더가 같아야 하므로 여기서는 저장소를 읽지 않는다.
  keys: EMPTY_KEYS,
  keysHydrated: false,

  setPerson: (dataUrl) => set({ personImage: dataUrl, error: undefined }),

  loadCatalog: async () => {
    if (get().catalogLoaded) return;

    // 보관함(Outfit Decompose 에서 넘어온 제품)이 먼저 보이도록 앞에 놓는다.
    const saved: CatalogProduct[] = (await listSavedProducts()).map((product) => ({
      id: product.id,
      source: "saved",
      name: product.name,
      image: product.image,
      info: product.info,
    }));

    let builtin: CatalogProduct[] = [];
    try {
      const response = await fetch("/api/fitting/products");
      const json = (await response.json()) as { products?: CatalogProduct[] };
      builtin = json.products ?? [];
    } catch {
      // 폴더가 없거나 읽지 못해도 사용자가 직접 올릴 수 있으므로 조용히 넘어간다.
    }

    // 사용자가 이미 올린 제품은 남긴다.
    set((state) => ({
      catalog: [...saved, ...builtin, ...state.catalog.filter((p) => p.source === "user")],
      catalogLoaded: true,
    }));
  },

  addUserProduct: (name, dataUrl) =>
    set((state) => {
      const product: CatalogProduct = {
        id: `user-${Date.now()}-${state.catalog.length}`,
        source: "user",
        name,
        image: dataUrl,
      };
      // 방금 올린 것은 바로 선택해 준다.
      return {
        catalog: [...state.catalog, product],
        selectedIds: [...state.selectedIds, product.id],
        error: undefined,
      };
    }),

  removeUserProduct: (id) =>
    set((state) => ({
      catalog: state.catalog.filter((p) => p.id !== id),
      selectedIds: state.selectedIds.filter((s) => s !== id),
    })),

  removeSaved: async (id) => {
    await deleteSavedProduct(id);
    set((state) => ({
      catalog: state.catalog.filter((p) => p.id !== id),
      selectedIds: state.selectedIds.filter((s) => s !== id),
    }));
  },

  toggle: (id) =>
    set((state) => ({
      selectedIds: state.selectedIds.includes(id)
        ? state.selectedIds.filter((s) => s !== id)
        : [...state.selectedIds, id],
      error: undefined,
    })),

  selectAll: () => set((state) => ({ selectedIds: state.catalog.map((p) => p.id) })),
  clearSelection: () => set({ selectedIds: [] }),

  setNote: (note) => set({ note }),
  setQuality: (quality) => set({ quality }),
  setAspect: (aspect) => set({ aspect }),
  setView: (view) => set({ view }),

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

  updateProduct: (id, patch) =>
    set((state) => ({
      products: state.products.map((p) =>
        p.id === id ? { ...p, info: { ...p.info, ...patch } } : p,
      ),
    })),

  updateAttribute: (id, patch) =>
    set((state) => ({
      products: state.products.map((p) =>
        p.id === id
          ? { ...p, info: { ...p.info, attributes: { ...p.info.attributes, ...patch } } }
          : p,
      ),
    })),

  dropProduct: (id) =>
    set((state) => ({
      products: state.products.filter((p) => p.id !== id),
      selectedIds: state.selectedIds.filter((s) => s !== id),
    })),

  analyze: async () => {
    const { personImage, selectedIds, catalog, keys } = get();
    const chosen = selectedIds
      .map((id) => catalog.find((p) => p.id === id))
      .filter((p): p is CatalogProduct => Boolean(p));
    if (!personImage || chosen.length === 0) return;

    set({ analyzing: true, error: undefined });
    try {
      const analyzed: SelectedProduct[] = new Array(chosen.length);

      await pool(
        chosen.map((item, index) => async () => {
          // public/products 의 제품은 URL 이라 서버로 보내기 전에 data URL 로 바꾼다.
          const image = await urlToDataUrl(item.image);

          // 보관함 제품은 Outfit Decompose 에서 이미 분석을 마쳤다. 다시 부르지 않는다.
          const info = item.info
            ? { ...item.info }
            : await postJson<ProductInfo>("/api/fitting/analyze", {
                image,
                ...credentialsOf(keys),
              });

          analyzed[index] = { id: item.id, name: item.name, image, info };
        }),
      );

      set({ products: analyzed.filter(Boolean), step: "review" });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "제품 분석에 실패했습니다." });
    } finally {
      set({ analyzing: false });
    }
  },

  generate: async () => {
    const { personImage, products, note, quality, keys } = get();
    if (!personImage || products.length === 0) return;

    set({ generating: true, step: "result", error: undefined, sheet: undefined });
    try {
      const { image, demo } = await postJson<{ image: string; demo?: boolean }>(
        "/api/fitting/generate",
        {
          personImage,
          productImages: products.map((p) => p.image),
          products: products.map((p) => p.info),
          note,
          quality,
          ...credentialsOf(keys),
        },
      );
      set({ sheet: image, sheetDemo: demo });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "이미지 생성에 실패했습니다.",
        step: "review",
      });
    } finally {
      set({ generating: false });
    }
  },

  backToReview: () => set({ step: "review", error: undefined }),

  reset: () =>
    set({
      step: "setup",
      personImage: undefined,
      selectedIds: [],
      products: [],
      note: "",
      sheet: undefined,
      sheetDemo: undefined,
      error: undefined,
    }),
}));
