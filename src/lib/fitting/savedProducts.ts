"use client";

import type { ProductInfo } from "./types";

/**
 * Outfit Decompose 에서 분해한 제품컷을 Fitting Room 으로 넘기는 보관함.
 *
 * localStorage 를 쓰지 않는 이유는 용량이다. 제품컷은 한 장이 수백 KB 라
 * 5MB 한도에 금방 부딪히고, 넘치는 순간 조용히 저장이 실패한다.
 * IndexedDB 는 그런 제약이 없어 착장 여러 벌을 쌓아둘 수 있다.
 *
 * 브라우저 안에만 남고 서버로 올라가지 않는다.
 */

const DB_NAME = "fitting-room";
const DB_VERSION = 1;
const STORE = "products";

export interface SavedProduct {
  id: string;
  /** 목록에 뜨는 이름 (한국어 상품명) */
  name: string;
  /** 제품컷 이미지 (data URL, 1024px 로 줄여 저장) */
  image: string;
  /** 분석 결과. 이게 있어서 Fitting Room 에서 다시 분석하지 않아도 된다. */
  info: ProductInfo;
  /** 어느 착장에서 왔는지 */
  from?: string;
  savedAt: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("보관함을 열지 못했습니다."));
  });
}

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>) {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = work(tx.objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error("보관함 작업에 실패했습니다."));
        tx.oncomplete = () => db.close();
      }),
  );
}

export async function saveProduct(product: SavedProduct): Promise<void> {
  await run("readwrite", (store) => store.put(product));
}

/** 최근에 저장한 것이 앞에 오도록 정렬해 돌려준다. */
export async function listSavedProducts(): Promise<SavedProduct[]> {
  try {
    const all = await run<SavedProduct[]>("readonly", (store) => store.getAll());
    return all.sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    // 시크릿 모드 등에서 IndexedDB 가 막혀도 앱은 계속 동작해야 한다.
    return [];
  }
}

export async function deleteSavedProduct(id: string): Promise<void> {
  await run("readwrite", (store) => store.delete(id));
}
