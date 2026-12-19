/** The design system: every screen is built from these parts. Colours and motion live in app/globals.css. */
import { AlertTriangle, Check, ChevronRight, CircleAlert, Info, LoaderCircle, type LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { Level, VisitStatus } from "../types";
import { STATUS } from "./labels";

export const cn = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

/* ---------- Buttons and inputs ---------- */
type Variant = "primary" | "secondary" | "ghost" | "danger";
const VARIANT: Record<Variant, string> = {
  primary: "bg-primary text-white border-transparent shadow-action hover:bg-primary-ink",
  secondary: "bg-card text-ink border-line hover:bg-hover hover:border-primary/40",
  ghost: "bg-transparent text-mute border-transparent hover:bg-line/50 hover:text-ink",
  danger: "bg-card text-bad-ink border-line hover:bg-bad-soft hover:border-bad/40",
};
const SIZE = { md: "min-h-10 px-3.5 text-sm rounded-lg", touch: "min-h-13 px-4 text-base rounded-xl", icon: "size-10 rounded-lg" };
export const buttonClass = (variant: Variant = "secondary", size: keyof typeof SIZE = "md") =>
  cn("inline-flex items-center justify-center gap-2 border font-medium text-center transition duration-150 active:scale-[0.98] motion-reduce:active:scale-100 disabled:opacity-50 disabled:cursor-not-allowed", VARIANT[variant], SIZE[size]);
export function Button({ variant, size, busy, className, children, disabled, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof SIZE; busy?: boolean }) {
  return <button type="button" {...rest} disabled={disabled || busy} className={cn(buttonClass(variant, size), className)}>
    {busy && <LoaderCircle className="size-4 animate-turn" aria-hidden />}{children}</button>;
}
export const inputClass = "w-full min-h-10 rounded-lg border border-field/70 bg-card px-3 text-base sm:text-sm placeholder:text-mute transition-colors hover:border-primary/50 disabled:opacity-50";
export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return <label className="grid gap-1.5"><span className="text-sm font-medium">{label}</span>{children}{hint && <span className="text-sm text-mute">{hint}</span>}</label>;
}

/* ---------- Status: always an icon and a word, never colour alone ---------- */
export type Tone = "neutral" | "good" | "warn" | "bad" | "brand" | "violet";
const TONE: Record<Tone, string> = {
  neutral: "bg-canvas text-mute border-line", good: "bg-good-soft text-good-ink border-good/20",
  warn: "bg-warn-soft text-warn-ink border-warn/25", bad: "bg-bad-soft text-bad-ink border-bad/20", brand: "bg-primary-soft text-primary-ink border-primary/15", violet: "bg-violet-soft text-violet-ink border-violet/15",
};
export function Badge({ tone = "neutral", icon: Icon, children }: { tone?: Tone; icon?: LucideIcon; children: ReactNode }) {
  return <span className={cn("inline-flex w-fit items-center gap-1 self-start whitespace-nowrap rounded-md border px-1.5 py-0.5 text-xs font-medium", TONE[tone])}>
    {Icon && <Icon className="size-3.5 shrink-0" aria-hidden />}{children}</span>;
}
export const statusTone = (s: VisitStatus): Tone =>
  s === "awaiting_part" || s === "needs_review" ? "warn" : s === "cancelled" ? "bad" : ["completed", "ready", "report_submitted"].includes(s) ? "good" : "neutral";
export const statusText = (s: VisitStatus) => s === "needs_review" ? "Client à appeler" : s === "ready" ? "Départ validé" : STATUS[s];
export const LEVEL_TONE: Record<Level, Tone> = { green: "good", orange: "warn", red: "bad" };
export const LEVEL_ICON: Record<Level, LucideIcon> = { green: Check, orange: AlertTriangle, red: CircleAlert };

const NOTICE_ICON: Record<Tone, LucideIcon> = { neutral: Info, good: Check, warn: AlertTriangle, bad: CircleAlert, brand: Check, violet: Info };
export function Notice({ tone = "neutral", title, children, role, icon }: { tone?: Tone; title?: ReactNode; children?: ReactNode; role?: "alert" | "status"; icon?: LucideIcon }) {
  const Icon = icon ?? NOTICE_ICON[tone];
  return <div role={role} className={cn("flex gap-2.5 rounded-lg border p-3 text-sm", TONE[tone], tone === "neutral" && "text-ink")}>
    <Icon className="mt-0.5 size-4 shrink-0" aria-hidden /><div className="min-w-0 wrap-anywhere">{title && <p className="font-semibold">{title}</p>}{children}</div></div>;
}
/** A failed request says what happened and offers to try again. */
export function Failure({ message, retry }: { message: string; retry?: () => void }) {
  return <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-bad/20 bg-bad-soft p-3 text-sm text-bad-ink">
    <CircleAlert className="size-4 shrink-0" aria-hidden /><span className="min-w-0 flex-1 basis-48">{message}</span>{retry && <Button onClick={retry}>Réessayer</Button>}</div>;
}
export function Empty({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return <div className="grid justify-items-center gap-1 rounded-2xl border border-dashed border-primary/25 bg-card px-6 py-12 text-center">
    <IconTile icon={Icon} size="lg" className="mb-3" /><p className="font-semibold">{title}</p>{children && <div className="max-w-sm text-sm text-mute">{children}</div>}</div>;
}
export function Loading({ label, rows = 6 }: { label: string; rows?: number }) {
  return <div role="status" className="overflow-hidden rounded-xl border border-line bg-card"><span className="sr-only">{label}</span>
    {Array.from({ length: rows }, (_, i) => <div key={i} className="flex items-center gap-4 border-b border-line p-4 last:border-0" aria-hidden>
      <span className="h-3 w-16 rounded bg-line" /><span className="h-3 flex-1 rounded bg-line/70" /><span className="h-3 w-20 rounded bg-line" /></div>)}</div>;
}

/** An icon on a soft coloured tile. The colour says which subject or status it belongs to, never decoration alone. */
const TILE: Record<Tone, string> = { neutral: "bg-canvas text-mute", good: "bg-good-soft text-good", warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad", brand: "bg-primary-soft text-primary", violet: "bg-violet-soft text-violet" };
const TILE_SIZE = { sm: "size-7 rounded-lg [&>svg]:size-4", md: "size-9 rounded-xl [&>svg]:size-4.5", lg: "size-11 rounded-2xl [&>svg]:size-5.5" };
export function IconTile({ icon: Icon, tone = "brand", size = "md", className }: { icon: LucideIcon; tone?: Tone; size?: keyof typeof TILE_SIZE; className?: string }) {
  return <span className={cn("grid shrink-0 place-items-center", TILE[tone], TILE_SIZE[size], className)} aria-hidden><Icon /></span>;
}

/* ---------- Layout ---------- */
export const cardClass = "rounded-2xl border border-line bg-card shadow-card";
export function Page({ title, intro, icon, tone, aside, children, width = "max-w-[90rem]" }: { title: string; intro?: ReactNode; icon: LucideIcon; tone?: Tone; aside?: ReactNode; children: ReactNode; width?: string }) {
  return <main id="contenu" className={cn("mx-auto grid w-full min-w-0 gap-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-9", width)}>
    <header className="flex flex-wrap items-end justify-between gap-3"><div className="flex min-w-0 items-start gap-3.5"><IconTile icon={icon} tone={tone} size="lg" className="max-sm:hidden" /><div className="min-w-0"><h1 className="text-2xl leading-tight font-semibold tracking-[-0.025em] sm:text-[1.75rem]">{title}</h1>
      {intro && <p className="mt-1 max-w-2xl text-sm text-mute">{intro}</p>}</div></div>{aside}</header>{children}</main>;
}
export function Section({ title, icon, tone, aside, children, className }: { title: string; icon?: LucideIcon; tone?: Tone; aside?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={cn("grid min-w-0 content-start gap-3", className)}><div className="flex flex-wrap items-center justify-between gap-2">
    <h3 className="flex items-center gap-2.5 text-[0.9375rem] font-semibold tracking-[-0.01em]">{icon && <IconTile icon={icon} tone={tone} size="sm" />}{title}</h3>{aside}</div>{children}</section>;
}
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return <dl className="grid grid-cols-[minmax(6rem,auto)_1fr] gap-x-4 gap-y-2 text-sm">{items.filter(([, v]) => v !== null && v !== undefined && v !== false && v !== "").map(([k, v]) =>
    <div key={k} className="contents"><dt className="text-mute">{k}</dt><dd className="min-w-0 wrap-anywhere">{v}</dd></div>)}</dl>;
}
export function Disclosure({ label, children }: { label: string; children: ReactNode }) {
  return <details className="group"><summary className="inline-flex min-h-10 items-center gap-1.5 rounded-md text-sm font-medium text-primary-ink hover:underline">
    <ChevronRight className="size-4 transition-transform group-open:rotate-90" aria-hidden />{label}</summary><div className="pt-2">{children}</div></details>;
}

/* ---------- Timeline: dated facts, oldest first ---------- */
export interface Step { key: string; when: string; title: string; text?: ReactNode; source?: string; icon: LucideIcon; tone?: Tone }
const DOT: Record<Tone, string> = { neutral: "bg-card text-mute border-line", good: "bg-good-soft text-good-ink border-good-ink/25", warn: "bg-warn-soft text-warn-ink border-warn/40", bad: "bg-bad-soft text-bad-ink border-bad/30", brand: "bg-primary-soft text-primary-ink border-primary/30", violet: "bg-violet-soft text-violet-ink border-violet/30" };
export function Timeline({ steps }: { steps: Step[] }) {
  return <ol className="grid">{steps.map(({ key, when, title, text, source, icon: Icon, tone = "neutral" }) =>
    <li key={key} className="group relative grid grid-cols-[1.75rem_1fr] gap-3 pb-5 last:pb-0">
      <span className="absolute top-7 bottom-0 left-3.5 w-px bg-line group-last:hidden" aria-hidden />
      <span className={cn("grid size-7 place-items-center rounded-full border", DOT[tone])} aria-hidden><Icon className="size-3.5" /></span>
      <div className="min-w-0 pt-0.5 text-sm"><p className="flex flex-wrap items-baseline gap-x-2"><span className="font-semibold">{title}</span><span className="text-mute">{when}</span></p>
        {text && <div className="wrap-anywhere">{text}</div>}{source && <p className="text-xs text-mute">{source}</p>}</div></li>)}</ol>;
}
