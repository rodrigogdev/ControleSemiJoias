import {
  BackupButton,
  ClearDataButton,
  ImportPanel,
  RebuildReceivablesPanel,
  RestoreBackupPanel,
} from "@/components/ConfigPanel";
import { CardFeesPanel } from "@/components/CardFeesPanel";
import { listCardFeeRates } from "@/lib/services/card-fees";
import { Card, PageHeader } from "@/components/ui";
import { getDbPath } from "@/lib/db";
import fs from "node:fs";

export default function ConfiguracoesPage() {
  const dbPath = getDbPath();
  const exists = fs.existsSync(dbPath);
  const cardFeeRates = listCardFeeRates();

  return (
    <div>
      <PageHeader title="Configurações" subtitle="Importação e backup local" />

      <div className="grid max-w-2xl gap-6">
        <Card className="p-5">
          <h2 className="mb-4 font-medium">Banco de dados</h2>
          <p className="text-sm text-g-text-secondary">
            Arquivo: <code className="text-g-text">{dbPath}</code>
          </p>
          <p className="mt-1 text-sm text-g-text-secondary">
            Status: {exists ? "Ativo" : "Será criado no primeiro uso"}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <BackupButton />
            <ClearDataButton />
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 font-medium">Restaurar backup</h2>
          <RestoreBackupPanel />
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 font-medium">Importar Controle Vendas.xlsx</h2>
          <ImportPanel />
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 font-medium">Corrigir recebimentos</h2>
          <RebuildReceivablesPanel />
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 font-medium">Taxas do cartão (MDR)</h2>
          <CardFeesPanel rates={cardFeeRates} />
        </Card>
      </div>
    </div>
  );
}