import Link from "next/link";
import { Suspense } from "react";
import { CustomerForm } from "@/components/CustomerForm";
import { DebouncedQueryFilter } from "@/components/DebouncedQueryFilter";
import { Card, PageHeader, tableClass } from "@/components/ui";
import { formatBRL } from "@/lib/money";
import { getCustomerPendingBalance, listCustomers } from "@/lib/services/customers";

export default async function ClientesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const qRaw = params.q?.trim() ?? "";
  const q = qRaw.length >= 3 ? qRaw : undefined;
  const customers = q ? listCustomers(q) : [];

  return (
    <div>
      <PageHeader title="Clientes" subtitle="Telefone obrigatório" />

      <Suspense
        fallback={
          <div className="mb-4 h-10 max-w-md animate-pulse rounded-lg border border-g-border bg-g-surface" />
        }
      >
        <div className="mb-4 max-w-md">
          <DebouncedQueryFilter
            basePath="/clientes"
            placeholder="Buscar por nome"
          />
        </div>
      </Suspense>

      <Card className="mb-6 overflow-hidden">
        <table className={tableClass}>
          <thead className="bg-[#f8f9fa] text-left text-g-text-secondary">
            <tr>
              <th className="px-4 py-3">Nome</th>
              <th className="px-4 py-3">Telefone</th>
              <th className="px-4 py-3 text-right">Pendente</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id} className="border-t border-g-border">
                <td className="px-4 py-3">
                  <Link href={`/clientes/${c.id}`} className="text-g-blue hover:underline">
                    {c.name}
                  </Link>
                </td>
                <td className="px-4 py-3">{c.phone}</td>
                <td className="px-4 py-3 text-right">
                  {formatBRL(getCustomerPendingBalance(c.id))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {customers.length === 0 ? (
          <p className="p-8 text-center text-sm text-g-text-secondary">
            {q
              ? `Nenhum cliente para "${q}".`
              : "Digite ao menos 3 caracteres para buscar."}
          </p>
        ) : null}
      </Card>

      <Card className="p-5">
        <h2 className="mb-4 font-medium">Novo cliente</h2>
        <CustomerForm />
      </Card>
    </div>
  );
}