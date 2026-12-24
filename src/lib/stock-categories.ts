export const STOCK_CATEGORY_SUGGESTIONS = [
  "Brinco",
  "Argola",
  "Anel",
  "Pulseira",
  "Colar",
  "Choker",
  "Gargantilha",
  "Tornozeleira",
  "Bracelete",
  "Piranha",
  "Conjunto",
  "Relógio",
  "Laço",
  "Acerto financeiro",
  "Outros",
] as const;

function normalizeDescription(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

export function inferStockCategory(description: string): string {
  const d = normalizeDescription(description);
  if (!d) {
    return "Outros";
  }
  if (d.includes("acerto financeiro")) {
    return "Acerto financeiro";
  }
  if (d.startsWith("brinco")) {
    return "Brinco";
  }
  if (d.startsWith("argolinha") || d.startsWith("argolha") || d.startsWith("argola")) {
    return "Argola";
  }
  if (d.startsWith("anel")) {
    return "Anel";
  }
  if (d.startsWith("pulseira")) {
    return "Pulseira";
  }
  if (d.startsWith("choker")) {
    return "Choker";
  }
  if (d.startsWith("gargantilha")) {
    return "Gargantilha";
  }
  if (d.startsWith("colar")) {
    return "Colar";
  }
  if (d.startsWith("tornozeleira")) {
    return "Tornozeleira";
  }
  if (d.startsWith("bracelete")) {
    return "Bracelete";
  }
  if (d.startsWith("piranha")) {
    return "Piranha";
  }
  if (d.startsWith("relogio")) {
    return "Relógio";
  }
  if (d.startsWith("conjunto") || d.startsWith("trio ")) {
    return "Conjunto";
  }
  if (d.startsWith("laco") || d.startsWith("laço")) {
    return "Laço";
  }
  return "Outros";
}