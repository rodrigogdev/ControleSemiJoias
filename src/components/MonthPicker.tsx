"use client";

import { useRouter } from "next/navigation";

export function MonthPicker({
  month,
  status,
  basePath,
  showLabel = true,
  className,
  extraParams,
}: {
  month: string;
  status?: string;
  basePath: string;
  showLabel?: boolean;
  className?: string;
  extraParams?: Record<string, string | undefined>;
}) {
  const router = useRouter();

  function navigate(next: string) {
    const q = new URLSearchParams({ month: next });
    if (status) {
      q.set("status", status);
    }
    if (extraParams) {
      for (const [key, value] of Object.entries(extraParams)) {
        if (value) {
          q.set(key, value);
        }
      }
    }
    router.push(`${basePath}?${q.toString()}`);
  }

  const input = (
    <input
      type="month"
      value={month}
      onChange={(e) => {
        const next = e.target.value;
        if (!next) {
          return;
        }
        navigate(next);
      }}
      className={
        className ??
        "w-full rounded-lg border border-g-border bg-g-surface px-3 py-2 text-sm text-g-text"
      }
    />
  );

  if (!showLabel) {
    return input;
  }

  return (
    <label className="flex flex-col gap-1 text-sm text-g-text-secondary">
      Mês / ano
      {input}
    </label>
  );
}