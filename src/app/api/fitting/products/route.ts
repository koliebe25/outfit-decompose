import { readdir } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import type { CatalogProduct } from "@/lib/fitting/types";

export const runtime = "nodejs";
// 폴더에 파일을 넣으면 새로고침만으로 반영되도록 캐시하지 않는다.
export const dynamic = "force-dynamic";

const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif"]);

/** "sand-linen-blazer.jpg" → "Sand Linen Blazer" */
function displayName(filename: string) {
  return path
    .parse(filename)
    .name.replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * public/products 에 넣어둔 기본 제품 목록.
 * 폴더가 없거나 읽을 수 없어도 앱은 사용자가 직접 올린 제품으로 계속 동작해야 하므로
 * 오류 대신 빈 목록을 돌려준다.
 */
export async function GET() {
  try {
    const dir = path.join(process.cwd(), "public", "products");
    const entries = await readdir(dir, { withFileTypes: true });

    const products: CatalogProduct[] = entries
      .filter((entry) => entry.isFile() && IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase()))
      .sort((a, b) => a.name.localeCompare(b.name, "ko"))
      .map((entry) => ({
        id: `builtin-${entry.name}`,
        source: "builtin",
        name: displayName(entry.name),
        image: `/products/${encodeURIComponent(entry.name)}`,
      }));

    return NextResponse.json({ products });
  } catch {
    return NextResponse.json({ products: [] });
  }
}
