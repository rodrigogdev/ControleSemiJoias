"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";

const MIN_LEN = 3;
const DEBOUNCE_MS = 300;

export function DebouncedQueryFilter({
  basePath,
  placeholder,
  className,
}: {
  basePath: string;
  placeholder: string;
  className?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlQ = searchParams.get("q") ?? "";
  const [value, setValue] = useState(urlQ);
  const lastPushedQ = useRef<string | null>(urlQ.length >= MIN_LEN ? urlQ : null);

  useEffect(() => {
    const fromUrl = searchParams.get("q") ?? "";
    const normalized = fromUrl.length >= MIN_LEN ? fromUrl : null;
    if (normalized !== lastPushedQ.current) {
      lastPushedQ.current = normalized;
      setValue(fromUrl);
    }
  }, [searchParams]);

  useEffect(() => {
    const handle = setTimeout(() => {
      const trimmed = value.trim();
      const nextQ = trimmed.length >= MIN_LEN ? trimmed : null;
      if (nextQ === lastPushedQ.current) {
        return;
      }
      lastPushedQ.current = nextQ;
      const params = new URLSearchParams(searchParams.toString());
      if (nextQ) {
        params.set("q", nextQ);
      } else {
        params.delete("q");
      }
      const qs = params.toString();
      router.replace(`${basePath}${qs ? `?${qs}` : ""}`);
    }, DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [value, router, searchParams, basePath]);

  function clear() {
    lastPushedQ.current = null;
    setValue("");
    const params = new URLSearchParams(searchParams.toString());
    params.delete("q");
    const qs = params.toString();
    router.replace(`${basePath}${qs ? `?${qs}` : ""}`);
  }

  return (
    <div className={`relative w-full ${className ?? ""}`}>
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-g-border bg-g-surface py-2 pl-3 pr-10 text-sm outline-none focus:border-g-blue"
        autoComplete="off"
      />
      {value.length > 0 ? (
        <button
          type="button"
          onClick={clear}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-g-text-secondary hover:bg-[#f1f3f4]"
          aria-label="Limpar filtro"
        >
          <Icon name="close" className="text-[18px]" />
        </button>
      ) : null}
    </div>
  );
}