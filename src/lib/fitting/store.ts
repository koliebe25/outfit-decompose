"use client";

import { create } from "zustand";
import type { KeySettings, Provider, QualityKey } from "../types";
import { urlToDataUrl } from "./compose";
import { deleteSavedProduct, listSavedProducts } from "./savedProducts";
import type {
  CatalogProduct,
  FitAspectKey,
  ProductInfo,
  ViewKey,
} from "./types";

type Step = "setup" | "review" | "result";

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

interface State {
  step: Step;
  /** 소비자 전신 사진 (data URL) */
  personImage?: string;
  catalog: CatalogProduct[];
  catalogLoaded: boolean;
  selectedId?: string;
  /** 선택한 제품 이미지를 data URL 로 확보해 둔 것 */
  productImage?: string;
  product?: ProductInfo;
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
  select: (id: string) => void;
  setNote: (note: string) => void;
  setQuality: (quality: QualityKey) => void;
  setAspect: (aspect: FitAspectKey) => void;
  setView: (view: ViewKey) => void;
  setKeys: (patch: Partial<KeySettings>) => void;
  hydrateKeys: () => void;
  updateProduct: (patch: Partial<ProductInfo>) => void;
  updateAttribute: (patch: Partial<ProductInfo["attributes"]>) => void;
  analyze: () => Promise<void>;
  generate: () => Promise<void>;
  backToReview: () => void;
  reset: () => void;
}

export const useFittingStore = create<State>((set, get) => ({
  step: "setup",
  catalog: [],
  catalogLoaded: false,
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
      return {
        catalog: [...state.catalog, product],
        selectedId: product.id,
        productImage: dataUrl,
        product: undefined,
        error: undefined,
      };
    }),

  removeUserProduct: (id) =>
    set((state) => ({
      catalog: state.catalog.filter((p) => p.id !== id),
      selectedId: state.selectedId === id ? undefined : state.selectedId,
      productImage: state.selectedId === id ? undefined : state.productImage,
      product: state.selectedId === id ? undefined : state.product,
    })),

  removeSaved: async (id) => {
    await deleteSavedProduct(id);
    set((state) => ({
      catalog: state.catalog.filter((p) => p.id !== id),
      selectedId: state.selectedId === id ? undefined : state.selectedId,
      productImage: state.selectedId === id ? undefined : state.productImage,
      product: state.selectedId === id ? undefined : state.product,
    }));
  },

  select: (id) => {
    const item = get().catalog.find((p) => p.id === id);
    if (!item) return;
    // 분석 결과는 제품에 종속이므로 제품이 바뀌면 버린다.
    // 단, 보관함 제품은 분석이 끝난 채로 들어오므로 그대로 가져다 쓴다.
    set({
      selectedId: id,
      product: item.info ? { ...item.info } : undefined,
      productImage: item.image.startsWith("data:") ? item.image : undefined,
      error: undefined,
    });
  },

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

  updateProduct: (patch) =>
    set((state) => (state.product ? { product: { ...state.product, ...patch } } : state)),

  updateAttribute: (patch) =>
    set((state) =>
      state.product
        ? { product: { ...state.product, attributes: { ...state.product.attributes, ...patch } } }
        : state,
    ),

  analyze: async () => {
    const { personImage, selectedId, catalog, keys } = get();
    const item = catalog.find((p) => p.id === selectedId);
    if (!personImage || !item) return;

    set({ analyzing: true, error: undefined });
    try {
      // public/products 의 제품은 URL 이라 서버로 보내기 전에 data URL 로 바꾼다.
      const productImage = await urlToDataUrl(item.image);

      // 보관함 제품은 Outfit Decompose 에서 이미 분석을 마쳤다. 다시 부르지 않는다.
      if (item.info) {
        set({ product: { ...item.info }, productImage, step: "review" });
        return;
      }

      const product = await postJson<ProductInfo>("/api/fitting/analyze", {
        image: productImage,
        ...credentialsOf(keys),
      });
      set({ product, productImage, step: "review" });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "제품 분석에 실패했습니다." });
    } finally {
      set({ analyzing: false });
    }
  },

  generate: async () => {
    const { personImage, productImage, product, note, quality, keys } = get();
    if (!personImage || !productImage || !product) return;

    set({ generating: true, step: "result", error: undefined, sheet: undefined });
    try {
      const { image, demo } = await postJson<{ image: string; demo?: boolean }>(
        "/api/fitting/generate",
        {
          personImage,
          productImage,
          product,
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
      selectedId: undefined,
      productImage: undefined,
      product: undefined,
      note: "",
      sheet: undefined,
      sheetDemo: undefined,
      error: undefined,
    }),
}));
