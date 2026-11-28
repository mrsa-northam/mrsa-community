import type { ReactNode } from "react";
import type { LifecycleStage } from "../_lib/lifecycle";
import { statusLabels } from "../_lib/lifecycle";
import type { TournamentStatus } from "../_lib/types";

const statusTones: Record<TournamentStatus, string> = {
  draft: "border-line bg-surface text-text-secondary",
  registration_open: "border-[var(--accent-line)] bg-accent-tint text-[var(--accent-ink)]",
  registration_closed: "border-[var(--brand-primary-line)] bg-[var(--brand-primary-tint)] text-brand-primary-text",
  live: "border-[var(--urgent)] bg-urgent-tint text-urgent-ink",
  completed: "border-line bg-card text-text-primary",
  cancelled: "border-[var(--error-line)] bg-[var(--error-surface)] text-[var(--error-strong)]"
};

export function StatusPill({ status, archived = false }: { status: TournamentStatus; archived?: boolean }) {
  return (
    <span className={`inline-flex min-h-6 items-center whitespace-nowrap rounded-full border-hairline px-2.5 text-[11px] font-semibold ${archived ? statusTones.completed : statusTones[status]}`}>
      {archived ? "Archived" : statusLabels[status]}
    </span>
  );
}

export function TestBadge() {
  return (
    <span className="inline-flex min-h-6 items-center rounded-full border-hairline border-[var(--warning-line)] bg-[var(--warning-tint)] px-2 text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--warning-ink)]">
      Test
    </span>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center justify-between text-[12px] text-text-secondary">
        <span>{label}</span>
        <span className="font-semibold tabular-nums text-text-primary">{value}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={`${label}: ${value}% complete`}>
        <div className="h-full rounded-full bg-brand-primary transition-[width]" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

const stageDotTones = {
  done: "bg-brand-primary",
  active: "bg-accent ring-2 ring-[var(--accent-line)]",
  upcoming: "bg-line-strong",
  skipped: "hidden"
};

export function StageDots({ stages }: { stages: LifecycleStage[] }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-3 gap-y-1.5" aria-label="Tournament stages">
      {stages.filter((stage) => stage.state !== "skipped").map((stage) => (
        <li className="inline-flex items-center gap-1.5 text-[11px] text-text-secondary" key={stage.key}>
          <span className={`h-2 w-2 rounded-full ${stageDotTones[stage.state]}`} aria-hidden="true" />
          <span className={stage.state === "active" ? "font-semibold text-text-primary" : ""}>{stage.label}</span>
          <span className="sr-only">: {stage.state}</span>
        </li>
      ))}
    </ol>
  );
}

export function SectionHeading({ title, detail, action }: { title: string; detail?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div className="grid gap-0.5">
        <h2 className="text-h2 text-text-primary">{title}</h2>
        {detail && <p className="text-[13px] text-text-secondary">{detail}</p>}
      </div>
      {action && <div className="w-full min-w-0 sm:w-auto">{action}</div>}
    </div>
  );
}

export function EmptyState({ title, copy, action }: { title: string; copy: string; action?: ReactNode }) {
  return (
    <div className="grid justify-items-start gap-2 rounded-surface border-hairline border-dashed border-line-strong bg-card p-5">
      <strong className="text-[15px] font-semibold text-text-primary">{title}</strong>
      <p className="text-[14px] leading-relaxed text-text-secondary">{copy}</p>
      {action}
    </div>
  );
}

export function Notice({ tone, children }: { tone: "success" | "error" | "info"; children: ReactNode }) {
  const tones = {
    success: "border-[var(--accent-line)] bg-accent-tint text-[var(--accent-ink)]",
    error: "border-[var(--error-line)] bg-[var(--error-surface)] text-[var(--error-strong)]",
    info: "border-line bg-surface text-text-secondary"
  };
  return <div className={`rounded-card border-hairline px-4 py-3 text-[14px] leading-relaxed ${tones[tone]}`} role={tone === "error" ? "alert" : "status"}>{children}</div>;
}

// Simple line glyphs per sport. Kept generic (no brand marks).
export function SportGlyph({ slug, className = "h-7 w-7" }: { slug: string; className?: string }) {
  const common = { className, viewBox: "0 0 32 32", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (slug) {
    case "tennis":
      return (
        <svg {...common}>
          <circle cx="16" cy="16" r="11" />
          <path d="M7.5 9c4 2.5 4 11.5 0 14M24.5 9c-4 2.5-4 11.5 0 14" />
        </svg>
      );
    case "pickleball":
      return (
        <svg {...common}>
          <rect x="7" y="4" width="13" height="16" rx="6" transform="rotate(-30 13.5 12)" />
          <path d="M17.5 19.5l5 8" />
          <circle cx="24.5" cy="9" r="2.6" />
        </svg>
      );
    case "table-tennis":
      return (
        <svg {...common}>
          <circle cx="13" cy="13" r="8" />
          <path d="M18.5 18.5l7 7" />
          <circle cx="25" cy="8" r="2.4" />
        </svg>
      );
    case "badminton":
      return (
        <svg {...common}>
          <path d="M11 21l-3 6M21 21l3 6M16 21v6M9 21h14L19 5h-6z" />
          <path d="M14.5 13h3" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="16" cy="16" r="11" />
        </svg>
      );
  }
}

export const primaryButton = "tap-card !w-auto inline-flex whitespace-nowrap min-h-11 items-center justify-center gap-2 rounded-[14px] bg-brand-deep px-5 text-[14px] font-semibold text-white disabled:opacity-60";
export const secondaryButton = "tap-card !w-auto inline-flex whitespace-nowrap min-h-11 items-center justify-center gap-2 rounded-[14px] border-hairline border-line-strong bg-card px-5 text-[14px] font-semibold text-text-primary disabled:opacity-60";
export const inputClass = "min-h-11 w-full rounded-[14px] border-hairline border-line bg-white px-3 text-[16px] text-text-primary outline-none transition placeholder:text-text-muted focus:border-brand focus:ring-2 focus:ring-brand-light";
