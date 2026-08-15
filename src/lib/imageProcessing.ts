/**
 * Gemini 이미지 API 는 JPEG 만 반환하므로 알파 채널이 없다. 그래서 생성물은 순백
 * 배경으로 받고, 여기서 후처리한다.
 *
 * - 아이템: 포스터에서 흰 카드 위에 놓이므로 배경을 뺄 필요가 없다. 여백만 잘라
 *   카드를 꽉 채우게 한다. 흰 옷이 배경과 함께 지워질 위험이 없다.
 * - 히어로: 리넨 질감 배경 위에 서야 하므로 흰 배경을 실제로 걷어낸다.
 */

const BG_TOLERANCE = 26;
const ALPHA_THRESHOLD = 10;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("이미지를 불러오지 못했습니다."));
    img.src = src;
  });
}

function colorDistance(d: Uint8ClampedArray, a: number, b: number) {
  return (
    Math.abs(d[a] - d[b]) + Math.abs(d[a + 1] - d[b + 1]) + Math.abs(d[a + 2] - d[b + 2])
  );
}

/** 테두리가 이미 투명하면 모델이 알파를 제대로 준 것이므로 건드리지 않는다. */
function borderIsTransparent(data: Uint8ClampedArray, w: number, h: number) {
  let transparent = 0;
  let total = 0;
  const step = Math.max(1, Math.floor(w / 64));
  for (let x = 0; x < w; x += step) {
    for (const y of [0, h - 1]) {
      if (data[(y * w + x) * 4 + 3] < ALPHA_THRESHOLD) transparent++;
      total++;
    }
  }
  for (let y = 0; y < h; y += step) {
    for (const x of [0, w - 1]) {
      if (data[(y * w + x) * 4 + 3] < ALPHA_THRESHOLD) transparent++;
      total++;
    }
  }
  return total > 0 && transparent / total > 0.9;
}

function knockoutBackground(data: Uint8ClampedArray, w: number, h: number) {
  const removed = new Uint8Array(w * h);
  const queue: number[] = [];

  const seed = (x: number, y: number) => {
    const p = y * w + x;
    if (removed[p]) return;
    removed[p] = 1;
    queue.push(p);
  };

  // 네 변 전체를 시드로 삼는다. 코너 하나만 쓰면 그라데이션 배경에서 새어나간다.
  for (let x = 0; x < w; x++) {
    seed(x, 0);
    seed(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    seed(0, y);
    seed(w - 1, y);
  }

  const seedColorIndex = queue.length ? queue[0] * 4 : 0;

  let head = 0;
  while (head < queue.length) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;

    const neighbors = [
      x > 0 ? p - 1 : -1,
      x < w - 1 ? p + 1 : -1,
      y > 0 ? p - w : -1,
      y < h - 1 ? p + w : -1,
    ];

    for (const n of neighbors) {
      if (n < 0 || removed[n]) continue;
      if (colorDistance(data, n * 4, seedColorIndex) > BG_TOLERANCE) continue;
      removed[n] = 1;
      queue.push(n);
    }
  }

  // 제거 영역과 맞닿은 경계 픽셀은 반투명으로 깎아 계단현상을 줄인다.
  for (let p = 0; p < w * h; p++) {
    if (!removed[p]) continue;
    data[p * 4 + 3] = 0;
  }
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      if (removed[p] || data[p * 4 + 3] === 0) continue;
      const touching =
        removed[p - 1] + removed[p + 1] + removed[p - w] + removed[p + w];
      if (touching >= 2) data[p * 4 + 3] = Math.min(data[p * 4 + 3], 150);
    }
  }
}

/**
 * 잘라낼 범위를 구한다. 투명 픽셀은 물론, 배경색과 사실상 같은 픽셀도 여백으로 본다.
 * 배경을 지우지 않는 경우(아이템)에도 여백만 정확히 잘라내기 위해 필요하다.
 */
function trimBounds(data: Uint8ClampedArray, w: number, h: number) {
  const bg = [data[0], data[1], data[2]];
  const isMargin = (p: number) => {
    const i = p * 4;
    if (data[i + 3] < ALPHA_THRESHOLD) return true;
    return (
      Math.abs(data[i] - bg[0]) + Math.abs(data[i + 1] - bg[1]) + Math.abs(data[i + 2] - bg[2]) <=
      BG_TOLERANCE
    );
  };

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (isMargin(y * w + x)) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) return null;
  return { minX, minY, maxX, maxY };
}

/**
 * 여백을 잘라내고, knockout 이면 균일한 배경을 투명하게 만든다.
 * 실패하면 원본을 그대로 돌려주어 파이프라인이 끊기지 않게 한다.
 */
export async function cleanupCutout(dataUrl: string, knockout = false): Promise<string> {
  try {
    const img = await loadImage(dataUrl);
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return dataUrl;
    ctx.drawImage(img, 0, 0);

    const w = canvas.width;
    const h = canvas.height;
    const imageData = ctx.getImageData(0, 0, w, h);

    if (knockout && !borderIsTransparent(imageData.data, w, h)) {
      knockoutBackground(imageData.data, w, h);
    }

    const bounds = trimBounds(imageData.data, w, h);
    if (!bounds) return dataUrl;

    ctx.putImageData(imageData, 0, 0);

    const pad = Math.round(Math.max(w, h) * 0.015);
    const sx = Math.max(0, bounds.minX - pad);
    const sy = Math.max(0, bounds.minY - pad);
    const sw = Math.min(w - sx, bounds.maxX - bounds.minX + 1 + pad * 2);
    const sh = Math.min(h - sy, bounds.maxY - bounds.minY + 1 + pad * 2);

    const out = document.createElement("canvas");
    out.width = sw;
    out.height = sh;
    const outCtx = out.getContext("2d");
    if (!outCtx) return dataUrl;
    outCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);

    return out.toDataURL("image/png");
  } catch {
    return dataUrl;
  }
}

/** 업로드 사진을 긴 변 기준으로 줄여 API 페이로드를 가볍게 만든다. */
export async function downscaleUpload(file: File, maxEdge = 1600): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("파일을 읽지 못했습니다."));
    reader.readAsDataURL(file);
  });

  const img = await loadImage(dataUrl);
  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
  if (scale === 1) return dataUrl;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.92);
}
