import Link from "next/link";
import type { ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <section className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-[1.75rem] font-normal tracking-tight text-g-text">{title}</h1>
        {subtitle ? (
          <p className="mt-1 text-sm text-g-text-secondary">{subtitle}</p>
        ) : null}
      </div>
      {action}
    </section>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-g-border bg-g-surface shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function Button({
  children,
  variant = "primary",
  className = "",
  type = "button",
  disabled,
  onClick,
}: {
  children: ReactNode;
  variant?: "primary" | "secondary" | "danger" | "text";
  className?: string;
  type?: "button" | "submit";
  disabled?: boolean;
  onClick?: () => void;
}) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition-colors disabled:opacity-50";
  const styles = {
    primary: "bg-g-blue text-white hover:bg-g-blue-hover",
    secondary:
      "border border-g-border bg-g-surface text-g-blue hover:bg-g-blue-surface",
    danger: "bg-[#fce8e6] text-g-red hover:bg-[#f9dad7]",
    text: "text-g-blue hover:bg-g-blue-surface px-3",
  };
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`${base} ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function LinkButton({
  href,
  children,
  variant = "primary",
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
  className?: string;
}) {
  const styles = {
    primary: "bg-g-blue text-white hover:bg-g-blue-hover",
    secondary:
      "border border-g-border bg-g-surface text-g-blue hover:bg-g-blue-surface",
  };
  return (
    <Link
      href={href}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition-colors ${styles[variant]} ${className}`}
    >
      {children}
    </Link>
  );
}

export function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`flex flex-col gap-1.5 text-sm ${className}`}>
      <span className="text-g-text-secondary">{label}</span>
      {children}
    </label>
  );
}

export const inputClass =
  "w-full rounded-lg border border-g-border bg-g-surface px-3 py-2 text-sm text-g-text outline-none ring-g-blue focus:ring-2";

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "blue" | "green" | "red" | "amber";
}) {
  const tones = {
    neutral: "bg-[#f1f3f4] text-g-text-secondary",
    blue: "bg-g-blue-surface text-g-blue",
    green: "bg-[#e6f4ea] text-g-green",
    red: "bg-[#fce8e6] text-g-red",
    amber: "bg-[#fef7e0] text-[#b06000]",
  };
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}

export const tableClass =
  "w-full text-sm [&_tbody_tr:nth-child(even)]:bg-[#f8f9fa] [&_tbody_tr:nth-child(odd)]:bg-g-surface";