"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { Card } from "@/components/ui";

export function CollapsibleCard({
  title,
  subtitle,
  defaultOpen = true,
  children,
}: {
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <Card className="mb-6 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-start justify-between gap-3 p-5 text-left"
        aria-expanded={open}
      >
        <div className="min-w-0">
          <h2 className="text-base font-medium">{title}</h2>
          {subtitle ? (
            <p className="mt-1 text-sm text-g-text-secondary">{subtitle}</p>
          ) : null}
        </div>
        <Icon
          name={open ? "expand_less" : "expand_more"}
          className="mt-0.5 shrink-0 text-[24px] text-g-text-secondary"
        />
      </button>
      {open ? <div className="border-t border-g-border">{children}</div> : null}
    </Card>
  );
}