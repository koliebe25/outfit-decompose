"use client";

import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import type { KeySettings as KeyValues, Provider } from "@/lib/types";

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
    hint: "분석 flash-lite · 생성 Nano Banana 2 Lite",
  },
  {
    key: "openai",
    label: "OpenAI",
    placeholder: "sk-…",
    issueUrl: "https://platform.openai.com/api-keys",
    hint: "분석 gpt-5.4-nano · 생성 gpt-image-1-mini",
  },
];

export function KeySettings() {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const { keys, setKeys, keysHydrated, hydrateKeys } = useStore();

  /**
   * 패널을 여는 동안은 입력을 draft 에만 담는다. 한 글자마다 저장되면
   * 사용자가 "저장했는지" 알 수 없고 되돌릴 수도 없다.
   */
  const [draft, setDraft] = useState<KeyValues>(keys);

  const openPanel = () => {
    setDraft(keys);
    setSaved(false);
    setOpen(true);
  };
  const close = () => setOpen(false);
  const save = () => {
    setKeys(draft);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1600);
  };
  const clear = () => {
    const empty: KeyValues = { ...draft, geminiKey: "", openaiKey: "" };
    setDraft(empty);
    setKeys(empty); // 지우기는 되돌릴 것이 없으므로 즉시 반영한다
  };

  const dirty =
    draft.provider !== keys.provider ||
    draft.geminiKey !== keys.geminiKey ||
    draft.openaiKey !== keys.openaiKey;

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
        onClick={() => (open ? close() : openPanel())}
        className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
          open ? "border-ink bg-ink text-linen" : "border-line bg-white text-ink-soft hover:bg-linen"
        }`}
      >
        <span>⚙︎</span>
        <span>{usingOwnKey ? `내 ${keys.provider === "openai" ? "OpenAI" : "Gemini"} 키` : "기본 키"}</span>
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="닫기"
            onClick={close}
            className="fixed inset-0 z-10 cursor-default"
          />
          <div className="absolute right-0 z-20 mt-2 w-[400px] rounded-2xl border border-line bg-white p-5 shadow-xl">
            <h3 className="text-sm font-bold text-ink">API 키</h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-soft">
              비워두면 앱에 내장된 Gemini 키를 씁니다. 크레딧이 떨어졌다면 본인 키를
              넣어 계속 사용하세요.
            </p>

            <div className="mt-4 flex rounded-full bg-linen p-1">
              {PROVIDERS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, provider: p.key }))}
                  className={`flex-1 rounded-full px-3 py-2 text-xs font-medium transition ${
                    draft.provider === p.key ? "bg-ink text-linen" : "text-ink-soft hover:bg-white"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {PROVIDERS.filter((p) => p.key === draft.provider).map((p) => (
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
                    value={p.key === "openai" ? draft.openaiKey : draft.geminiKey}
                    onChange={(e) =>
                      setDraft((d) =>
                        p.key === "openai"
                          ? { ...d, openaiKey: e.target.value }
                          : { ...d, geminiKey: e.target.value },
                      )
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") save();
                    }}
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

                {p.key === "openai" && !draft.openaiKey.trim() && (
                  <p className="mt-3 rounded-lg bg-[#fdf4e8] px-3 py-2 text-[11px] leading-relaxed text-[#8a6534]">
                    OpenAI 는 내장 키가 없습니다. 본인 키를 입력해야 동작합니다.
                  </p>
                )}
              </div>
            ))}

            <div className="mt-4 border-t border-line pt-3">
              <p className="text-[11px] leading-relaxed text-ink-faint">
                키는 이 브라우저 탭에만 보관되고 서버에 저장되지 않습니다.
                {dirty && (
                  <span className="ml-1 font-medium text-accent">저장하지 않은 변경이 있습니다.</span>
                )}
              </p>

              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={clear}
                  className="rounded-lg border border-line px-3 py-2 text-[11px] text-ink-soft hover:bg-linen"
                >
                  키 지우기
                </button>
                <button
                  type="button"
                  onClick={close}
                  className="rounded-lg border border-line px-3 py-2 text-[11px] text-ink-soft hover:bg-linen"
                >
                  닫기
                </button>
                <button
                  type="button"
                  onClick={save}
                  disabled={!dirty}
                  className="flex-1 rounded-lg bg-ink px-3 py-2 text-[11px] font-semibold text-linen transition hover:bg-[#2c261e] disabled:cursor-not-allowed disabled:bg-[#cdc5b8]"
                >
                  {saved ? "✓ 저장됨" : "저장"}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
