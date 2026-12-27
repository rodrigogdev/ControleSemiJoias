"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icon } from "@/components/Icon";

const nav = [
  { href: "/", label: "Início", icon: "home" },
  { href: "/vender", label: "Vendas", icon: "point_of_sale" },
  { href: "/garantia", label: "Garantia / troca", icon: "sync_alt" },
  { href: "/vendas", label: "Relatório de Vendas", icon: "receipt_long" },
  { href: "/estoque", label: "Estoque", icon: "inventory_2" },
  { href: "/compras", label: "Compras", icon: "shopping_cart" },
  { href: "/clientes", label: "Clientes", icon: "group" },
  { href: "/recebimentos", label: "Recebimentos", icon: "payments" },
  { href: "/caixa", label: "Caixa", icon: "account_balance_wallet" },
  { href: "/despesas", label: "Despesas", icon: "request_quote" },
  { href: "/relatorios", label: "Relatórios", icon: "bar_chart" },
  { href: "/configuracoes", label: "Configurações", icon: "settings" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-full">
      <aside className="sticky top-0 flex h-screen w-[240px] shrink-0 flex-col border-r border-g-border bg-g-surface px-3 py-4">
        <div className="mb-6 flex items-center gap-2 px-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-g-blue-surface text-g-blue">
            <Icon name="diamond" className="text-[22px]" />
          </span>
          <div>
            <p className="text-sm font-medium leading-tight">Semi Joias</p>
            <p className="text-xs text-g-text-secondary">Controle de vendas</p>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto">
          {nav.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-full px-4 py-2.5 text-sm transition-colors ${
                  active
                    ? "bg-g-blue-surface font-medium text-g-blue"
                    : "text-g-text-secondary hover:bg-[#f1f3f4] hover:text-g-text"
                }`}
              >
                <Icon name={item.icon} className="text-[20px]" filled={active} />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 px-6 py-6 md:px-10 md:py-8">{children}</main>
    </div>
  );
}