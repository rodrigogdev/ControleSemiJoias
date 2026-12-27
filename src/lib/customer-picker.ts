import type { Customer } from "@/lib/types";

export function filterCustomersForPicker(
  customers: Customer[],
  query: string,
): Customer[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return [];
  }
  return customers.filter(
    (c) =>
      c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q),
  );
}