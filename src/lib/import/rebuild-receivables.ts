import { getDb } from "@/lib/db";
import {
  applyPaymentScheduleImport,
  parsePaymentScheduleRows,
} from "@/lib/import/receivables";
import * as XLSX from "xlsx";

function sheetRows(wb: XLSX.WorkBook, name: string): unknown[][] {
  const sheet = wb.Sheets[name];
  if (!sheet) {
    return [];
  }
  return XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null }) as unknown[][];
}

function cellStr(v: unknown): string {
  if (v === null || v === undefined) {
    return "";
  }
  return String(v).trim();
}

function cellNum(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export function rebuildReceivablesFromWorkbook(buffer: Buffer): number {
  const wb = XLSX.read(buffer, { type: "buffer", cellDates: true });
  const db = getDb();
  const map = new Map<number, number>();

  const customerRows = sheetRows(wb, "Clientes");
  for (let i = 2; i < customerRows.length; i += 1) {
    const row = customerRows[i];
    const legacyId = cellNum(row?.[0]);
    const name = cellStr(row?.[1]);
    if (!legacyId || !name) {
      continue;
    }
    const match = db
      .prepare(`SELECT id FROM customers WHERE name = ? COLLATE NOCASE`)
      .get(name) as { id: number } | undefined;
    if (match) {
      map.set(legacyId, match.id);
    }
  }

  const schedule = parsePaymentScheduleRows(sheetRows(wb, "Recebimentos"));
  return applyPaymentScheduleImport(db, map, schedule);
}