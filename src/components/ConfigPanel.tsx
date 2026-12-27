"use client";

import { useActionState } from "react";
import {
  clearDatabaseAction,
  exportBackupAction,
  importExcelAction,
  rebuildReceivablesAction,
  restoreBackupAction,
} from "@/app/actions";
import { Button, Field } from "@/components/ui";

export function ImportPanel() {
  const [state, action, pending] = useActionState(importExcelAction, null);

  return (
    <div>
      <form action={action} className="space-y-3">
        <Field label="Arquivo Excel (.xlsx)">
          <input name="file" type="file" accept=".xlsx" required className="text-sm" />
        </Field>
        <Button type="submit" disabled={pending}>
          {pending ? "Importando..." : "Importar planilha"}
        </Button>
      </form>
      <p className="mt-2 text-xs text-g-text-secondary">
        A importação apaga os dados atuais e recria tudo a partir da planilha.
      </p>
      {state?.error ? <p className="mt-2 text-sm text-g-red">{state.error}</p> : null}
      {state?.ok && state.result ? (
        <pre className="mt-3 rounded-lg bg-[#f1f3f4] p-3 text-xs">
          {JSON.stringify(state.result, null, 2)}
        </pre>
      ) : null}
    </div>
  );
}

export function RebuildReceivablesPanel() {
  const [state, action, pending] = useActionState(rebuildReceivablesAction, null);

  return (
    <div>
      <form action={action} className="space-y-3">
        <Field label="Planilha com aba Recebimentos">
          <input name="file" type="file" accept=".xlsx" required className="text-sm" />
        </Field>
        <Button type="submit" disabled={pending} variant="secondary">
          {pending ? "Atualizando..." : "Corrigir recebimentos da planilha"}
        </Button>
      </form>
      <p className="mt-2 text-xs text-g-text-secondary">
        Recria parcelas a partir da planilha (não apaga vendas nem estoque).
      </p>
      {state?.error ? <p className="mt-2 text-sm text-g-red">{state.error}</p> : null}
      {state?.ok ? (
        <p className="mt-2 text-sm text-g-green">{state.lines} parcelas importadas.</p>
      ) : null}
    </div>
  );
}

export function ClearDataButton() {
  return (
    <Button
      type="button"
      variant="danger"
      onClick={async () => {
        if (
          !confirm(
            "Apagar todos os dados? Você poderá importar a planilha novamente depois.",
          )
        ) {
          return;
        }
        const res = await clearDatabaseAction();
        if ("error" in res && res.error) {
          alert(res.error);
          return;
        }
        window.location.href = "/";
      }}
    >
      Apagar todos os dados
    </Button>
  );
}

export function BackupButton() {
  return (
    <Button
      type="button"
      variant="secondary"
      onClick={async () => {
        const { data, filename } = await exportBackupAction();
        const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
        const blob = new Blob([bytes]);
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
      }}
    >
      Baixar backup (.db)
    </Button>
  );
}

export function RestoreBackupPanel() {
  const [state, action, pending] = useActionState(restoreBackupAction, null);

  return (
    <div>
      <form
        action={action}
        className="space-y-3"
        onSubmit={(e) => {
          if (
            !confirm(
              "Substituir todos os dados atuais pelo backup selecionado? Esta ação não pode ser desfeita.",
            )
          ) {
            e.preventDefault();
          }
        }}
      >
        <Field label="Backup SQLite (.db)">
          <input name="file" type="file" accept=".db,application/octet-stream" required className="text-sm" />
        </Field>
        <Button type="submit" disabled={pending} variant="secondary">
          {pending ? "Restaurando..." : "Restaurar backup (.db)"}
        </Button>
      </form>
      <p className="mt-2 text-xs text-g-text-secondary">
        Use o arquivo baixado em &quot;Baixar backup&quot;. Ideal para retomar o trabalho no Render (plano gratuito).
      </p>
      {state?.error ? <p className="mt-2 text-sm text-g-red">{state.error}</p> : null}
      {state?.ok ? (
        <p className="mt-2 text-sm text-g-green">Backup restaurado com sucesso.</p>
      ) : null}
    </div>
  );
}