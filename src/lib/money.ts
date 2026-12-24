export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatBRL(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function splitAmount(total: number, parts: number): number[] {
  if (parts < 1) {
    throw new Error("parts must be >= 1");
  }
  const totalCents = Math.round(total * 100);
  const base = Math.floor(totalCents / parts);
  const remainder = totalCents - base * parts;
  const amounts: number[] = [];
  for (let i = 0; i < parts; i += 1) {
    let cents = base;
    if (i === parts - 1) {
      cents += remainder;
    }
    amounts.push(cents / 100);
  }
  return amounts;
}