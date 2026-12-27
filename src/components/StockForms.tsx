"use client";

import { useActionState, useId, useState } from "react";
import { saveStockBatchAction, saveStockItemAction } from "@/app/actions";
import { CASH_ACCOUNT_KEYS, cashAccountLabel } from "@/lib/cash-accounts";
import { Button, Field, inputClass } from "@/components/ui";
import { inferStockCategory } from "@/lib/stock-categories";

function CategoryInput({
  listId,
  value,
  onChange,
  onSuggestFromDescription,
}: {
  listId: string;
  value: string;
  onChange: (value: string) => void;
  onSuggestFromDescription?: () => void;
}) {
  return (
    <input
      name="category"
      list={listId}
      className={inputClass}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onSuggestFromDescription}
      placeholder="Ex.: Brinco"
      required
    />
  );
}

export function StockItemForm({
  nextCode,
  defaultEntryDate,
  categories,
}: {
  nextCode: string;
  defaultEntryDate: string;
  categories: string[];
}) {
  const [state, action, pending] = useActionState(saveStockItemAction, null);
  const listId = useId();
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");

  function suggestCategory() {
    if (description.trim()) {
      setCategory(inferStockCategory(description));
    }
  }

  return (
    <form action={action} className="grid gap-3 md:grid-cols-3">
      <datalist id={listId}>
        {categories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <Field label="Código" className="md:col-span-3">
        <p className="rounded-lg border border-dashed border-g-border bg-[#f8f9fa] px-3 py-2 text-sm text-g-text-secondary">
          Gerado automaticamente · próximo:{" "}
          <span className="font-medium text-g-text">{nextCode}</span>
        </p>
      </Field>
      <Field label="Descrição" className="md:col-span-2">
        <input
          name="description"
          required
          className={inputClass}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          onBlur={suggestCategory}
        />
      </Field>
      <Field label="Categoria">
        <CategoryInput
          listId={listId}
          value={category}
          onChange={setCategory}
          onSuggestFromDescription={suggestCategory}
        />
      </Field>
      <Field label="Nº pedido">
        <input name="orderNumber" className={inputClass} />
      </Field>
      <Field label="Fornecedor">
        <input name="supplier" className={inputClass} />
      </Field>
      <Field label="Preço compra">
        <input name="purchasePrice" type="number" step="0.01" required className={inputClass} />
      </Field>
      <Field label="Preço venda">
        <input name="salePrice" type="number" step="0.01" required className={inputClass} />
      </Field>
      <Field label="Data de entrada">
        <input
          name="entryDate"
          type="date"
          required
          className={inputClass}
          defaultValue={defaultEntryDate}
        />
      </Field>
      <Field label="Forma de pagamento" className="md:col-span-3">
        <select name="cashAccount" className={inputClass} defaultValue="pix">
          {CASH_ACCOUNT_KEYS.map((k) => (
            <option key={k} value={k}>
              {cashAccountLabel[k]}
            </option>
          ))}
        </select>
      </Field>
      <div className="md:col-span-3">
        <Button type="submit" disabled={pending}>
          Adicionar item
        </Button>
        {state?.error ? <p className="mt-2 text-sm text-g-red">{state.error}</p> : null}
      </div>
    </form>
  );
}

type BatchLine = {
  description: string;
  category: string;
  purchasePrice: string;
  salePrice: string;
};

export function StockBatchForm({
  defaultEntryDate,
  categories,
}: {
  defaultEntryDate: string;
  categories: string[];
}) {
  const [state, action, pending] = useActionState(saveStockBatchAction, null);
  const listId = useId();
  const [lines, setLines] = useState<BatchLine[]>([
    { description: "", category: "", purchasePrice: "", salePrice: "" },
  ]);

  function updateLine(index: number, patch: Partial<BatchLine>) {
    setLines((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...patch };
      return next;
    });
  }

  function suggestCategoryForLine(index: number) {
    const desc = lines[index]?.description.trim();
    if (desc) {
      updateLine(index, { category: inferStockCategory(desc) });
    }
  }

  return (
    <form
      action={(fd) => {
        fd.set(
          "linesJson",
          JSON.stringify(
            lines
              .filter((l) => l.description.trim())
              .map((l) => ({
                description: l.description,
                category: l.category.trim() || undefined,
                purchasePrice: Number(l.purchasePrice),
                salePrice: Number(l.salePrice),
              })),
          ),
        );
        action(fd);
      }}
      className="space-y-3"
    >
      <datalist id={listId}>
        {categories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <p className="text-xs text-g-text-secondary">
        Um código numérico novo é gerado para cada linha, em sequência.
      </p>
      <div className="grid gap-3 md:grid-cols-3">
        <Field label="Data de entrada">
          <input
            name="entryDate"
            type="date"
            required
            className={inputClass}
            defaultValue={defaultEntryDate}
          />
        </Field>
        <Field label="Nº pedido">
          <input name="orderNumber" className={inputClass} />
        </Field>
        <Field label="Fornecedor">
          <input name="supplier" className={inputClass} />
        </Field>
        <Field label="Forma de pagamento" className="md:col-span-3">
          <select name="cashAccount" className={inputClass} defaultValue="pix">
            {CASH_ACCOUNT_KEYS.map((k) => (
              <option key={k} value={k}>
                {cashAccountLabel[k]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {lines.map((line, i) => (
        <div key={i} className="grid gap-2 md:grid-cols-12">
          <input
            placeholder="Descrição"
            className={`${inputClass} md:col-span-5`}
            value={line.description}
            onChange={(e) => updateLine(i, { description: e.target.value })}
            onBlur={() => suggestCategoryForLine(i)}
          />
          <input
            placeholder="Categoria"
            list={listId}
            className={`${inputClass} md:col-span-2`}
            value={line.category}
            onChange={(e) => updateLine(i, { category: e.target.value })}
          />
          <input
            placeholder="Custo"
            type="number"
            step="0.01"
            className={`${inputClass} md:col-span-2`}
            value={line.purchasePrice}
            onChange={(e) => updateLine(i, { purchasePrice: e.target.value })}
          />
          <input
            placeholder="Venda"
            type="number"
            step="0.01"
            className={`${inputClass} md:col-span-2`}
            value={line.salePrice}
            onChange={(e) => updateLine(i, { salePrice: e.target.value })}
          />
          <button
            type="button"
            className="text-sm text-g-text-secondary hover:text-g-text md:col-span-1"
            onClick={() => setLines((prev) => prev.filter((_, j) => j !== i))}
            disabled={lines.length === 1}
          >
            Remover
          </button>
        </div>
      ))}
      <div className="flex gap-2">
        <Button
          type="button"
          variant="secondary"
          onClick={() =>
            setLines([
              ...lines,
              { description: "", category: "", purchasePrice: "", salePrice: "" },
            ])
          }
        >
          + Linha
        </Button>
        <Button type="submit" disabled={pending}>
          Salvar entrada
        </Button>
      </div>
      {state?.ok ? (
        <p className="text-sm text-g-green">{state.created} itens criados.</p>
      ) : null}
      {state?.error ? <p className="text-sm text-g-red">{state.error}</p> : null}
    </form>
  );
}