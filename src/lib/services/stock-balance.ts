import { getDb } from "@/lib/db";
import { addMonths, parseDateOnly, toDateOnly, todayISO } from "@/lib/dates";
import { inferStockCategory } from "@/lib/stock-categories";
import { getStockSummaryByCategory } from "@/lib/services/stock";

export type StockBalanceSituation =
  | "ok"
  | "repor"
  | "desbalanceado"
  | "risco"
  | "sem_estoque"
  | "sem_giro"
  | "excesso"
  | "neutro";

export type StockBalanceRow = {
  category: string;
  soldPieces: number;
  soldSharePercent: number;
  availablePieces: number;
  stockSharePercent: number;
  monthsCover: number | null;
  balanceIndexPercent: number | null;
  situation: StockBalanceSituation;
  situationLabel: string;
};

const MIN_SOLD_FOR_DEMAND = 5;
const MIN_AVAILABLE_STAGNANT = 3;
const MIN_AVAILABLE_SURPLUS = 5;

function salePeriodStart(months: number): string {
  return toDateOnly(addMonths(parseDateOnly(todayISO()), -months));
}

function isNonProductLine(description: string): boolean {
  const d = description
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
  return /^(combinado|parcelado|cartao|a vista|avista)$/.test(d);
}

function soldPiecesByCategory(months: number): Map<string, number> {
  const since = salePeriodStart(months);
  const rows = getDb()
    .prepare(
      `SELECT sl.description, si.category
       FROM sale_lines sl
       JOIN sales s ON s.id = sl.sale_id AND s.status = 'active'
       LEFT JOIN stock_items si ON si.id = sl.stock_item_id
       WHERE s.sale_date >= ? AND s.sale_date >= '2000-01-01'`,
    )
    .all(since) as { description: string; category: string | null }[];

  const counts = new Map<string, number>();
  for (const row of rows) {
    if (isNonProductLine(row.description)) {
      continue;
    }
    const trimmed = row.category?.trim();
    const category = trimmed || inferStockCategory(row.description);
    if (category === "Acerto financeiro") {
      continue;
    }
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  return counts;
}

function classifyRow(input: {
  category: string;
  soldPieces: number;
  availablePieces: number;
  soldShare: number;
  stockShare: number;
  months: number;
}): Pick<StockBalanceRow, "situation" | "situationLabel" | "monthsCover" | "balanceIndexPercent"> {
  const { soldPieces, availablePieces, soldShare, stockShare, months } = input;
  const velocity = soldPieces / months;
  const monthsCover =
    soldPieces > 0 ? availablePieces / velocity : availablePieces > 0 ? null : 0;
  const balanceIndexPercent =
    soldShare > 0 && stockShare >= 0
      ? Math.round((stockShare / soldShare) * 100)
      : null;

  if (soldPieces > 0 && availablePieces === 0) {
    return {
      situation: "sem_estoque",
      situationLabel: "Sem estoque",
      monthsCover: 0,
      balanceIndexPercent,
    };
  }

  if (soldPieces >= MIN_SOLD_FOR_DEMAND) {
    if (monthsCover !== null && monthsCover < 1) {
      return {
        situation: "risco",
        situationLabel: "Risco alto",
        monthsCover,
        balanceIndexPercent,
      };
    }
    if (balanceIndexPercent !== null && balanceIndexPercent < 50) {
      return {
        situation: "desbalanceado",
        situationLabel: "Desbalanceado",
        monthsCover,
        balanceIndexPercent,
      };
    }
    if (
      (monthsCover !== null && monthsCover < 2) ||
      (balanceIndexPercent !== null && balanceIndexPercent < 80)
    ) {
      return {
        situation: "repor",
        situationLabel: "Repor",
        monthsCover,
        balanceIndexPercent,
      };
    }
    if (balanceIndexPercent !== null && balanceIndexPercent > 200 && availablePieces >= MIN_AVAILABLE_SURPLUS) {
      return {
        situation: "excesso",
        situationLabel: "Excesso",
        monthsCover,
        balanceIndexPercent,
      };
    }
    return {
      situation: "ok",
      situationLabel: "Ok",
      monthsCover,
      balanceIndexPercent,
    };
  }

  if (soldPieces === 0 && availablePieces >= MIN_AVAILABLE_STAGNANT) {
    return {
      situation: "sem_giro",
      situationLabel: "Sem giro",
      monthsCover,
      balanceIndexPercent,
    };
  }

  if (soldPieces > 0 && balanceIndexPercent !== null && balanceIndexPercent > 200 && availablePieces >= MIN_AVAILABLE_SURPLUS) {
    return {
      situation: "excesso",
      situationLabel: "Excesso",
      monthsCover,
      balanceIndexPercent,
    };
  }

  return {
    situation: soldPieces > 0 || availablePieces > 0 ? "ok" : "neutro",
    situationLabel: soldPieces > 0 || availablePieces > 0 ? "Ok" : "—",
    monthsCover,
    balanceIndexPercent,
  };
}

const situationOrder: Record<StockBalanceSituation, number> = {
  sem_estoque: 0,
  risco: 1,
  desbalanceado: 2,
  repor: 3,
  excesso: 4,
  sem_giro: 5,
  ok: 6,
  neutro: 7,
};

export function getStockBalanceAnalysis(months: number): {
  months: number;
  sinceDate: string;
  rows: StockBalanceRow[];
  alertCount: number;
  totalSold: number;
  totalAvailable: number;
} {
  const soldMap = soldPiecesByCategory(months);
  const stockRows = getStockSummaryByCategory();
  const stockMap = new Map(stockRows.map((r) => [r.category, r.pieces]));

  const categories = new Set<string>([...soldMap.keys(), ...stockMap.keys()]);
  categories.delete("Acerto financeiro");

  let totalSold = 0;
  let totalAvailable = 0;
  for (const cat of categories) {
    totalSold += soldMap.get(cat) ?? 0;
    totalAvailable += stockMap.get(cat) ?? 0;
  }

  const rows: StockBalanceRow[] = [];
  for (const category of categories) {
    const soldPieces = soldMap.get(category) ?? 0;
    const availablePieces = stockMap.get(category) ?? 0;
    const soldShare = totalSold > 0 ? soldPieces / totalSold : 0;
    const stockShare = totalAvailable > 0 ? availablePieces / totalAvailable : 0;
    const classified = classifyRow({
      category,
      soldPieces,
      availablePieces,
      soldShare,
      stockShare,
      months,
    });
    rows.push({
      category,
      soldPieces,
      soldSharePercent: totalSold > 0 ? Math.round(soldShare * 1000) / 10 : 0,
      availablePieces,
      stockSharePercent:
        totalAvailable > 0 ? Math.round(stockShare * 1000) / 10 : 0,
      monthsCover: classified.monthsCover,
      balanceIndexPercent: classified.balanceIndexPercent,
      situation: classified.situation,
      situationLabel: classified.situationLabel,
    });
  }

  rows.sort((a, b) => {
    const sa = situationOrder[a.situation];
    const sb = situationOrder[b.situation];
    if (sa !== sb) {
      return sa - sb;
    }
    return b.soldPieces - a.soldPieces;
  });

  const alertCount = rows.filter((r) =>
    ["sem_estoque", "risco", "desbalanceado", "repor"].includes(r.situation),
  ).length;

  return {
    months,
    sinceDate: salePeriodStart(months),
    rows,
    alertCount,
    totalSold,
    totalAvailable,
  };
}