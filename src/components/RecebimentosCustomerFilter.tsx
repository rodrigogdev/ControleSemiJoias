"use client";

import { DebouncedQueryFilter } from "@/components/DebouncedQueryFilter";

export function RecebimentosCustomerFilter() {
  return (
    <DebouncedQueryFilter
      basePath="/recebimentos"
      placeholder="Filtrar por cliente"
      className="max-w-md"
    />
  );
}