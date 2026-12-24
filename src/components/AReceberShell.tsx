"use client";

import { CollapsibleCard } from "@/components/CollapsibleCard";
import type { ReactNode } from "react";

export function AReceberShell({
  subtitle,
  children,
}: {
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <CollapsibleCard title="À receber" subtitle={subtitle}>
      {children}
    </CollapsibleCard>
  );
}