"use client";

import { useEffect, useState } from "react";
import { useFittingStore } from "@/lib/fitting/store";
import type { Provider } from "@/lib/types";

const PROVIDERS: Array<{
  key: Provider;
  label: string;
  placeholder: string;
  issueUrl: string;
  hint: string;
}> = [
  {
    key: "gemini",
    label: "Google Gemini",
    placeholder: "AIza… 또는 발급받은 키",
    issueUrl: "https://aistudio.google.com/apikey",
    hint: "분석 gemini-3.7-flash · 생성 Nano Banana",
  },
  {
    key: "openai",
    label: "OpenAI",
    placeholder: "sk-…",
    issueUrl: "https://platform.openai.com/api-keys",
    hint: "분석 gpt-5.6-terra · 생성 gpt-image-2",
  },
];

export function FittingKeySettings() {
  const [open, setOpen] = useState(false);
  const { keys, setKeys, keysHydrated, hydrateKeys } = useFittingStore();

  // 저장된 키는 마운트 후에 읽는다. 첫 렌더에서 읽으면 서버 렌더 결과와
  // 라벨이 달라져 hydration mismatch 가 난다.
  useEffect(() => {
    hydrateKeys();
  }, [hydrateKeys]);

  const usingOwnKey =
    keysHydrated &&
    (keys.provider === "openai" ? Boolean(keys.openaiKey.trim()) : Boolean(keys.geminiKey.trim()));

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
          open ? "border-ink bg-ink text-linen" : "border-line bg-white text-ink-soft hover:bg-linen"
        }`}
      >
        <span>⚙︎</span>
        <span>
          {usingOwnKey ? `내 ${keys.provider === "openai" ? "OpenAI" : "Gemini"} 키` : "기본 키"}
        </span>
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="닫기"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-10 cursor-default"
          />
          <div className="absolute right-0 z-20 mt-2 w-[400px] rounded-2xl border border-line bg-white p-5 shadow-xl">
            <h3 className="text-sm font-bold text-ink">API 키</h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-soft">
              키가 없으면 데모 모드로 동작합니다. 실제 이미지를 만들려면 본인 키를 넣어 주세요.
            </p>

            <div className="mt-4 flex rounded-full bg-linen p-1">
              {PROVIDERS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setKeys({ provider: p.key })}
                  className={`flex-1 rounded-full px-3 py-2 text-xs font-medium transition ${
                    keys.provider === p.key ? "bg-ink text-linen" : "text-ink-soft hover:bg-white"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {PROVIDERS.filter((p) => p.key === keys.provider).map((p) => (
              <div key={p.key} className="mt-4">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-ink-soft">
                    {p.label} API 키
                  </span>
                  <input
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={p.placeholder}
                    value={p.key === "openai" ? keys.openaiKey : keys.geminiKey}
                    onChange={(e) =>
                      setKeys(
                        p.key === "openai"
                          ? { openaiKey: e.target.value }
                          : { geminiKey: e.target.value },
                      )
                    }
                    className="w-full rounded-lg border border-line bg-linen px-3 py-2 font-mono text-xs outline-none focus:border-accent"
                  />
                </label>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[11px] text-ink-faint">{p.hint}</span>
                  <a
                    href={p.issueUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] font-medium text-accent underline"
                  >
                    키 발급받기 ↗
                  </a>
                </div>

                {p.key === "openai" && !keys.openaiKey.trim() && (
                  <p className="mt-3 rounded-lg bg-[#fdf4e8] px-3 py-2 text-[11px] leading-relaxed text-[#8a6534]">
                    OpenAI 는 내장 키가 없습니다. 본인 키를 입력해야 동작합니다.
                  </p>
                )}
              </div>
            ))}

            <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
              <p className="text-[11px] leading-relaxed text-ink-faint">
                키는 이 브라우저 탭에만 보관되고
                <br />
                서버에 저장되지 않습니다.
              </p>
              <button
                type="button"
                onClick={() => setKeys({ geminiKey: "", openaiKey: "" })}
                className="shrink-0 rounded-lg border border-line px-3 py-1.5 text-[11px] text-ink-soft hover:bg-linen"
              >
                키 지우기
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
