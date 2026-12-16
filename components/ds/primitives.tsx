/** Aabo design system primitives. Rules: README in design/README.md. Colour only for meaning; every status = word + icon. */
import Link from "next/link";
import type { ReactNode, ButtonHTMLAttributes } from "react";
import { Icon, type IconName } from "./Icon";

/* ---------- Logo: the record line (a sheltering arc over one dated line, one tick lit) ---------- */
export function LogoMark({ size = 22, lit = true }: { size?: number; lit?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M4.5 13.5a7.5 7.5 0 0 1 15 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M2.5 19.5h19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M6 17v2.5M18 17v2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="10.2" y="15.4" width="3.6" height="4.1" rx="0.6" fill={lit ? "var(--ok)" : "currentColor"} />
    </svg>
  );
}
export function Logo({ size = 22, href = "/" }: { size?: number; href?: string | null }) {
  const inner = (<span className="inline-flex items-center gap-2 text-fg"><LogoMark size={size} /><span className="text-[17px] font-semibold tracking-[-0.03em]">aabo</span></span>);
  return href ? <Link href={href} aria-label="Aabo home" className="rounded-md">{inner}</Link> : inner;
}

/* ---------- Kbd ---------- */
export function Kbd({ children, onInk = false }: { children: ReactNode; onInk?: boolean }) {
  return <kbd className={`inline-flex h-5 min-w-5 items-center justify-center rounded-[4px] border px-1 font-mono text-[11px] leading-none ${onInk ? "border-ink-fg/25 text-ink-fg/75" : "border-line-strong/60 text-fg-3"}`}>{children}</kbd>;
}

/* ---------- Button ---------- */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "md" | "lg";
const V: Record<ButtonVariant, string> = {
  primary: "bg-ink text-ink-fg hover:opacity-90",
  secondary: "bg-surface text-fg border border-line-strong/70 hover:bg-surface-2",
  ghost: "text-fg-2 hover:text-fg hover:bg-surface-2",
  danger: "bg-severe text-white hover:brightness-110",
};
const S: Record<ButtonSize, string> = { md: "h-8 px-3 text-[13px] gap-1.5 rounded-md", lg: "h-10 px-4 text-[14px] gap-2 rounded-md" };
export const buttonClass = (variant: ButtonVariant = "secondary", size: ButtonSize = "md", extra = "") =>
  `inline-flex select-none items-center justify-center whitespace-nowrap font-medium transition-[background,opacity,color] disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40 ${V[variant]} ${S[size]} ${extra}`;

export function Button({ variant = "secondary", size = "md", icon, iconRight, kbd, loading, children, className = "", ...rest }:
  { variant?: ButtonVariant; size?: ButtonSize; icon?: IconName; iconRight?: IconName; kbd?: string; loading?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={buttonClass(variant, size, className)} disabled={rest.disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <Spinner /> : icon && <Icon name={icon} size={size === "lg" ? 16 : 15} />}
      {children}
      {iconRight && <Icon name={iconRight} size={size === "lg" ? 16 : 15} />}
      {kbd && <span className="ml-1"><Kbd onInk={variant === "primary"}>{kbd}</Kbd></span>}
    </button>
  );
}
export function ButtonLink({ href, variant = "secondary", size = "md", icon, iconRight, kbd, children, className = "", external, ...rest }:
  { href: string; variant?: ButtonVariant; size?: ButtonSize; icon?: IconName; iconRight?: IconName; kbd?: string; children: ReactNode; className?: string; external?: boolean; "aria-disabled"?: boolean }) {
  const body = (<>{icon && <Icon name={icon} size={size === "lg" ? 16 : 15} />}{children}{iconRight && <Icon name={iconRight} size={size === "lg" ? 16 : 15} />}{kbd && <span className="ml-1"><Kbd onInk={variant === "primary"}>{kbd}</Kbd></span>}</>);
  return external
    ? <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClass(variant, size, className)} {...rest}>{body}</a>
    : <Link href={href} className={buttonClass(variant, size, className)} {...rest}>{body}</Link>;
}
export function Spinner({ size = 14 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" className="animate-spin" aria-hidden><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="2.4" /><path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>;
}

/* ---------- Status: word + icon, never colour alone ---------- */
export type Tone = "ok" | "warn" | "severe" | "neutral";
const TONE: Record<Tone, string> = {
  ok: "bg-ok-soft text-ok-ink border-ok/30",
  warn: "bg-warn-soft text-warn-ink border-warn/30",
  severe: "bg-severe-soft text-severe-ink border-severe/30",
  neutral: "bg-surface-2 text-fg-2 border-line",
};
const TONE_ICON: Record<Tone, IconName> = { ok: "check-circle", warn: "alert", severe: "x-circle", neutral: "minus-circle" };
export function Status({ tone = "neutral", icon, children, size = "md", title }: { tone?: Tone; icon?: IconName; children: ReactNode; size?: "sm" | "md"; title?: string }) {
  return (
    <span title={title} className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border font-medium ${size === "sm" ? "h-5 px-1.5 text-[11px]" : "h-6 px-2 text-[12px]"} ${TONE[tone]}`}>
      <Icon name={icon ?? TONE_ICON[tone]} size={size === "sm" ? 12 : 13} strokeWidth={1.9} />{children}
    </span>
  );
}
export const SEVERITY: Record<string, { tone: Tone; icon: IconName; word: string }> = {
  high: { tone: "severe", icon: "alert", word: "High" },
  medium: { tone: "warn", icon: "alert", word: "Medium" },
  low: { tone: "neutral", icon: "minus-circle", word: "Low" },
};

/* ---------- Banner ---------- */
export function Banner({ tone = "neutral", icon, title, children, action }: { tone?: Tone; icon?: IconName; title?: ReactNode; children?: ReactNode; action?: ReactNode }) {
  const edge = { ok: "border-ok/35", warn: "border-warn/40", severe: "border-severe/40", neutral: "border-line" }[tone];
  const ink = { ok: "text-ok-ink", warn: "text-warn-ink", severe: "text-severe-ink", neutral: "text-fg-2" }[tone];
  const bg = { ok: "bg-ok-soft/60", warn: "bg-warn-soft/60", severe: "bg-severe-soft/60", neutral: "bg-surface" }[tone];
  return (
    <div role={tone === "severe" || tone === "warn" ? "alert" : "note"} className={`flex gap-3 rounded-lg border p-3.5 ${edge} ${bg}`}>
      <span className={`mt-0.5 shrink-0 ${ink}`}><Icon name={icon ?? TONE_ICON[tone]} size={16} /></span>
      <div className="min-w-0 flex-1 text-[13px] leading-relaxed text-fg-2">
        {title && <div className="t-label text-fg">{title}</div>}
        {children && <div className={title ? "mt-0.5" : ""}>{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  );
}

/* ---------- Layout bits ---------- */
export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`t-eyebrow ${className}`}>{children}</div>;
}
export function PageHeader({ eyebrow, title, lead, actions }: { eyebrow: ReactNode; title: ReactNode; lead?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0 max-w-2xl">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="t-title-lg mt-2 text-fg">{title}</h1>
        {lead && <p className="mt-2 text-[14px] text-fg-2">{lead}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
export function Panel({ children, className = "", as: As = "section", ...rest }: { children: ReactNode; className?: string; as?: "section" | "div" | "article" | "li"; id?: string; "aria-label"?: string }) {
  return <As className={`panel ${className}`} {...rest}>{children}</As>;
}
export function PanelHead({ eyebrow, title, right }: { eyebrow?: ReactNode; title: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">{eyebrow && <Eyebrow className="mb-1.5">{eyebrow}</Eyebrow>}<h2 className="t-title text-fg">{title}</h2></div>
      {right}
    </div>
  );
}

/* ---------- Data ---------- */
export function StatTile({ label, value, sub, status, mono = false }: { label: string; value: ReactNode; sub?: ReactNode; status?: ReactNode; mono?: boolean }) {
  return (
    <div className="panel flex min-w-0 flex-col p-4 sm:p-5">
      <Eyebrow>{label}</Eyebrow>
      <div className={`mt-3 break-words text-fg ${mono ? "font-mono text-[28px] leading-none tracking-[-0.02em] sm:text-[32px]" : "t-stat text-[34px] sm:text-[40px]"}`}>{value}</div>
      {sub && <div className="mt-2 text-[13px] text-fg-3">{sub}</div>}
      {status && <div className="mt-3">{status}</div>}
    </div>
  );
}
export function Field({ label, hint, children, className = "" }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="t-label mb-1.5 block text-fg-2">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[12px] text-fg-3">{hint}</span>}
    </label>
  );
}
export function CodeBlock({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface-2">
      {title && <div className="flex items-center gap-2 border-b border-line px-3.5 py-2"><Icon name="file" size={13} className="text-fg-3" /><span className="font-mono text-[12px] text-fg-3">{title}</span></div>}
      <pre className="overflow-x-auto p-3.5 font-mono text-[12.5px] leading-[1.7] text-fg-2">{children}</pre>
    </div>
  );
}
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T | null; options: { value: T; label: string; icon?: IconName }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-md border border-line-strong/60 bg-surface-2 p-0.5">
      {options.map((o) => (
        <button key={o.value} role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={`inline-flex h-7 items-center gap-1.5 rounded-[5px] px-2.5 text-[13px] font-medium transition ${value === o.value ? "bg-surface text-fg shadow-[0_0_0_1px_var(--line)]" : "text-fg-3 hover:text-fg"}`}>
          {o.icon && <Icon name={o.icon} size={14} />}{o.label}
        </button>
      ))}
    </div>
  );
}
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode }) {
  return (
    <label className="inline-flex cursor-pointer select-none items-center gap-2.5 text-[13px] text-fg-2">
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={`relative h-[18px] w-8 shrink-0 rounded-full border transition ${checked ? "border-ok bg-ok" : "border-line-strong bg-surface-2"}`}>
        <span className={`absolute top-[2px] h-3 w-3 rounded-full transition-all ${checked ? "left-[16px] bg-white" : "left-[2px] bg-fg-3"}`} />
      </button>
      {label}
    </label>
  );
}
