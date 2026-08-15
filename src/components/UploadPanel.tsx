"use client";

import { useRef, useState } from "react";
import { downscaleUpload } from "@/lib/imageProcessing";
import { analysisCostUsd, formatKrw } from "@/lib/pricing";
import { useStore } from "@/lib/store";

export function UploadPanel() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const { sourceImage, setSource, analyze, analyzing, error, keys } = useStore();

  const accept = async (file?: File) => {
    if (!file || !file.type.startsWith("image/")) return;
    setSource(await downscaleUpload(file));
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-6 py-10">
      <div className="text-center">
        <h2 className="font-display text-3xl text-ink">인물 사진을 올려주세요</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          전신이 나온 사진일수록 정확합니다. 신발까지 프레임에 들어와야
          <br />
          아이템이 빠짐없이 분해됩니다.
        </p>
      </div>

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void accept(e.dataTransfer.files?.[0]);
        }}
        className={`relative flex aspect-[3/4] w-full max-w-sm items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed transition ${
          dragging ? "border-accent bg-white" : "border-line bg-white/60 hover:bg-white"
        }`}
      >
        {sourceImage ? (
          <img src={sourceImage} alt="업로드한 사진" className="h-full w-full object-cover" />
        ) : (
          <div className="px-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-linen-deep text-2xl">
              ↑
            </div>
            <p className="text-sm font-medium text-ink">클릭하거나 드래그해서 올리기</p>
            <p className="mt-1 text-xs text-ink-faint">JPG · PNG · WEBP</p>
          </div>
        )}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void accept(e.target.files?.[0])}
      />

      {error && (
        <p className="w-full rounded-xl bg-[#fbeae4] px-4 py-3 text-center text-sm text-[#9d4b2c]">
          {error}
        </p>
      )}

      <button
        type="button"
        disabled={!sourceImage || analyzing}
        onClick={() => void analyze()}
        className="w-full max-w-sm rounded-full bg-ink px-6 py-4 text-sm font-semibold text-linen transition hover:bg-[#2c261e] disabled:cursor-not-allowed disabled:bg-[#cdc5b8]"
      >
        {analyzing ? "착장 분석 중…" : "착장 분석 시작"}
      </button>

      <p className="-mt-3 text-xs text-ink-faint">
        분석 예상 비용 약 {formatKrw(analysisCostUsd(keys.provider))}
        <span className="mx-1.5 opacity-50">·</span>
        이미지 생성은 다음 단계에서 별도
      </p>
    </div>
  );
}
