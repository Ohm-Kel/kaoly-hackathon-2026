/** The design system: every screen is built from these parts. Colours and motion live in app/globals.css. */
import { AlertTriangle, Check, ChevronRight, CircleAlert, Info, LoaderCircle, type LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { Level, VisitStatus } from "../types";
import { STATUS } from "./labels";

export const cn = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

/* ---------- Buttons and inputs ---------- */
type Variant = "primary" | "go" | "secondary" | "ghost" | "danger";
const VARIANT: Record<Variant, string> = {
  primary: "bg-primary text-white border-transparent shadow-action hover:bg-ink hover:shadow-lift",
  go: "bg-accent-ink text-white border-transparent shadow-action hover:bg-[#3d4a33] hover:shadow-lift", // the technician's one answer: take the call, confirm
  secondary: "bg-card text-ink border-line hover:bg-hover hover:border-field",
  ghost: "bg-transparent text-mute border-transparent hover:bg-line/50 hover:text-ink",
  danger: "bg-card text-bad-ink border-line hover:bg-bad-soft hover:border-bad/40",
};
const SIZE = { md: "min-h-10 px-3.5 text-sm rounded-lg", touch: "min-h-13 px-5 text-base rounded-[1.625rem]", icon: "size-10 rounded-lg" };
export const buttonClass = (variant: Variant = "secondary", size: keyof typeof SIZE = "md") =>
  cn("inline-flex items-center justify-center gap-2 border font-medium text-center transition duration-150 active:scale-[0.98] motion-reduce:active:scale-100 disabled:opacity-50 disabled:cursor-not-allowed", VARIANT[variant], SIZE[size]);
export function Button({ variant, size, busy, className, children, disabled, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof SIZE; busy?: boolean }) {
  return <button type="button" {...rest} disabled={disabled || busy} className={cn(buttonClass(variant, size), className)}>
    {busy && <LoaderCircle className="size-4 animate-turn" aria-hidden />}{children}</button>;
}
export const inputClass = "w-full min-h-11 rounded-xl border border-field/60 bg-card px-3 text-base sm:text-sm placeholder:text-mute transition-colors hover:border-accent/50 disabled:opacity-50";
export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return <label className="grid gap-1.5"><span className="text-sm font-medium">{label}</span>{children}{hint && <span className="text-sm text-mute">{hint}</span>}</label>;
}

/* ---------- Status: always an icon and a word, never colour alone ---------- */
export type Tone = "neutral" | "good" | "warn" | "bad" | "brand" | "stone";
const TONE: Record<Tone, string> = {
  neutral: "bg-canvas text-mute border-line", good: "bg-good-soft text-good-ink border-good/20",
  warn: "bg-warn-soft text-warn-ink border-warn/25", bad: "bg-bad-soft text-bad-ink border-bad/20", brand: "bg-accent-soft text-accent-ink border-accent/15", stone: "bg-stone-soft text-stone-ink border-stone/15",
};
export function Badge({ tone = "neutral", icon: Icon, children }: { tone?: Tone; icon?: LucideIcon; children: ReactNode }) {
  return <span className={cn("inline-flex w-fit items-center gap-1 self-start whitespace-nowrap rounded-lg border px-2 py-0.5 text-xs font-medium", TONE[tone])}>
    {Icon && <Icon className="size-3.5 shrink-0" aria-hidden />}{children}</span>;
}
export const statusTone = (s: VisitStatus): Tone =>
  s === "awaiting_part" || s === "needs_review" ? "warn" : s === "cancelled" ? "bad" : ["completed", "ready", "report_submitted"].includes(s) ? "good" : "neutral";
export const statusText = (s: VisitStatus) => s === "needs_review" ? "Client à appeler" : s === "ready" ? "Départ validé" : STATUS[s];
export const LEVEL_TONE: Record<Level, Tone> = { green: "good", orange: "warn", red: "bad" };
export const LEVEL_ICON: Record<Level, LucideIcon> = { green: Check, orange: AlertTriangle, red: CircleAlert };

const NOTICE_ICON: Record<Tone, LucideIcon> = { neutral: Info, good: Check, warn: AlertTriangle, bad: CircleAlert, brand: Check, stone: Info };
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
  return <div className="grid justify-items-center gap-1 rounded-2xl border border-dashed border-accent/25 bg-card px-6 py-12 text-center">
    <IconTile icon={Icon} size="lg" className="mb-3" /><p className="font-semibold">{title}</p>{children && <div className="max-w-sm text-sm text-mute">{children}</div>}</div>;
}
export function Loading({ label, rows = 6 }: { label: string; rows?: number }) {
  return <div role="status" className="overflow-hidden rounded-xl border border-line bg-card"><span className="sr-only">{label}</span>
    {Array.from({ length: rows }, (_, i) => <div key={i} className="flex items-center gap-4 border-b border-line p-4 last:border-0" aria-hidden>
      <span className="h-3 w-16 rounded bg-line" /><span className="h-3 flex-1 rounded bg-line/70" /><span className="h-3 w-20 rounded bg-line" /></div>)}</div>;
}

/** An icon on a soft coloured tile. The colour says which subject or status it belongs to, never decoration alone. */
const TILE: Record<Tone, string> = { neutral: "bg-canvas text-mute", good: "bg-good-soft text-good", warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad", brand: "bg-accent-soft text-accent", stone: "bg-stone-soft text-stone" };
const TILE_SIZE = { sm: "size-7 rounded-lg [&>svg]:size-4", md: "size-9 rounded-xl [&>svg]:size-4.5", lg: "size-11 rounded-2xl [&>svg]:size-5.5", xl: "size-14 rounded-2xl [&>svg]:size-6.5 [&>svg]:stroke-[1.6]" };
export function IconTile({ icon: Icon, tone = "brand", size = "md", className }: { icon: LucideIcon; tone?: Tone; size?: keyof typeof TILE_SIZE; className?: string }) {
  return <span className={cn("grid shrink-0 place-items-center", TILE[tone], TILE_SIZE[size], className)} aria-hidden><Icon /></span>;
}

/* ---------- Layout ---------- */
export const cardClass = "rounded-3xl border border-line bg-card shadow-card";
export const titleClass = "text-5xl leading-[1.05] font-semibold tracking-[-0.045em] sm:text-6xl";
/** The sage dot that closes every screen title. */
export const Dot = () => <span className="text-accent" aria-hidden>.</span>;
export function Page({ title, lead, intro, stacked, children, width = "max-w-[100rem]" }: { title: string; lead: string; intro?: ReactNode; stacked?: boolean; children: ReactNode; width?: string }) {
  return <main id="contenu" className={cn("mx-auto grid w-full min-w-0 gap-7 px-4 pt-7 sm:px-6 lg:px-10 lg:pt-9", width)}>
    <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3"><div className="min-w-0"><h1 className={titleClass}>{title}<Dot /></h1>
      <p className="mt-3 flex items-center gap-3.5 text-lg"><span className="h-0.5 w-9 shrink-0 rounded-full bg-accent" aria-hidden />{lead}</p>
      {intro && stacked && <p className="mt-2 text-sm text-mute">{intro}</p>}</div>{intro && !stacked && <p className="max-w-md text-sm text-mute">{intro}</p>}</header>{children}</main>;
}
export function Section({ title, icon: Icon, aside, children, className }: { title: string; icon?: LucideIcon; aside?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={cn("grid min-w-0 content-start gap-3.5", className)}><div className="flex flex-wrap items-center justify-between gap-2">
    <h3 className="flex items-center gap-2.5 text-lg leading-snug font-semibold tracking-[-0.02em]">{Icon && <Icon className="size-5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden />}{title}</h3>{aside}</div>{children}</section>;
}
/** Ruled lines, like a paper form. An empty value gives no line. */
export function Facts({ items, strong }: { items: [string, ReactNode][]; strong?: boolean }) {
  return <dl className="text-[0.9375rem]">{items.filter(([, v]) => v !== null && v !== undefined && v !== false && v !== "").map(([k, v]) =>
    <div key={k} className="grid grid-cols-[minmax(8.75rem,28%)_1fr] gap-4 border-b border-line py-2.5 last:border-0"><dt className={strong ? "font-semibold" : "text-mute"}>{k}</dt><dd className="min-w-0 border-l border-line pl-4 wrap-anywhere">{v}</dd></div>)}</dl>;
}
export function Disclosure({ label, children }: { label: string; children: ReactNode }) {
  return <details className="group"><summary className="inline-flex min-h-10 items-center gap-1.5 rounded-md text-sm font-medium text-accent-ink hover:underline">
    <ChevronRight className="size-4 transition-transform group-open:rotate-90" aria-hidden />{label}</summary><div className="pt-2">{children}</div></details>;
}

/* ---------- Timeline: dated facts, oldest first. A hollow dot is still to come. ---------- */
export interface Step { key: string; when: string; title: string; text?: ReactNode; source?: string; tone?: Tone }
export function Timeline({ steps }: { steps: Step[] }) {
  return <ol>{steps.map(({ key, when, title, text, source, tone = "neutral" }) =>
    <li key={key} className="group relative grid grid-cols-[0.75rem_1fr] gap-x-4 sm:grid-cols-[0.75rem_6.75rem_1fr]">
      <span className="absolute top-6 -bottom-3 left-[0.3125rem] w-0.5 bg-accent/50 group-last:hidden" aria-hidden />
      <span className={cn("relative mt-3.5 size-3 rounded-full border-2", tone === "warn" ? "border-warn bg-card" : tone === "brand" ? "border-accent bg-card" : "border-accent bg-accent")} aria-hidden />
      <p className="pt-2.5 text-sm font-semibold text-accent-ink tabular-nums">{when}</p>
      <div className="min-w-0 border-b border-line pb-3 group-last:border-0 max-sm:col-start-2 sm:pt-2.5"><p className="font-semibold">{title}</p>
        {text && <div className="text-sm wrap-anywhere">{text}</div>}{source && <p className="mt-0.5 text-xs text-mute">{source}</p>}</div></li>)}</ol>;
}

/** One figure with its label. With `onClick` it filters the list below. */
export function Tile({ value, label, note, tone = "neutral", pressed, onClick }: { value: ReactNode; label: string; note?: string; tone?: Tone; pressed?: boolean; onClick?: () => void }) {
  const inside = <><span className={cn("block text-3xl leading-none font-semibold tracking-[-0.04em] tabular-nums", tone === "warn" && "text-warn-ink", tone === "bad" && "text-bad-ink", tone === "good" && "text-good-ink")}>{value}</span><span className="mt-2 block leading-snug font-medium">{label}</span>{note && <span className="mt-0.5 block text-sm leading-snug text-mute">{note}</span>}</>;
  const look = "glass flex h-full min-w-0 flex-col items-start rounded-2xl p-4 text-left";
  return onClick ? <button type="button" aria-pressed={pressed} onClick={onClick} className={cn(look, "w-full transition hover:shadow-lift", pressed && "outline-2 outline-accent")}>{inside}</button> : <div className={look}>{inside}</div>;
}
