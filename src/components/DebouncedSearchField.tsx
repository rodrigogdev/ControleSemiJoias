"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";

const DEFAULT_MIN = 3;
const DEFAULT_MS = 300;

export function DebouncedSearchField({
  placeholder,
  onDebouncedChange,
  minLength = DEFAULT_MIN,
  debounceMs = DEFAULT_MS,
  className,
}: {
  placeholder: string;
  onDebouncedChange: (query: string) => void;
  minLength?: number;
  debounceMs?: number;
  className?: string;
}) {
  const [value, setValue] = useState("");

  useEffect(() => {
    const handle = setTimeout(() => {
      const trimmed = value.trim();
      onDebouncedChange(trimmed.length >= minLength ? trimmed : "");
    }, debounceMs);
    return () => clearTimeout(handle);
  }, [value, minLength, debounceMs, onDebouncedChange]);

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
          onClick={() => setValue("")}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-g-text-secondary hover:bg-[#f1f3f4]"
          aria-label="Limpar busca"
        >
          <Icon name="close" className="text-[18px]" />
        </button>
      ) : null}
    </div>
  );
}