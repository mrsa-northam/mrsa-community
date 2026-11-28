"use client";

import { ArrowRight, BadgeDollarSign, ClipboardCheck, UsersRound } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { getSupabaseClient } from "../../lib/supabase";
import { AdminFrame } from "../admin-app";
import { isHistorical } from "../_lib/lifecycle";
import { loadSports, loadTournamentSummaries } from "../_lib/queries";
import { isSportSelectable } from "../_lib/sports";
import type { SportSummary } from "../_lib/types";
import { SportGlyph } from "./ui";

type SportStats = { active: number; history: number };
type QueueCounts = { payments: number; claims: number };

export function SportSelectScreen() {
  const [sports, setSports] = useState<SportSummary[]>([]);
  const [stats, setStats] = useState<Record<string, SportStats>>({});
  const [queue, setQueue] = useState<QueueCounts | null>(null);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    (async () => {
      const loadedSports = await loadSports(supabase);
      setSports(loadedSports);

      const enabled = loadedSports.filter((sport) => sport.id && isSportSelectable(sport.slug, sport.isEnabled));
      const entries = await Promise.all(enabled.map(async (sport) => {
        const tournaments = await loadTournamentSummaries(supabase, sport.id).catch(() => []);
        const history = tournaments.filter(isHistorical).length;
        return [sport.slug, { active: tournaments.length - history, history }] as const;
      }));
      setStats(Object.fromEntries(entries));

      const [payments, claims] = await Promise.all([
        supabase.from("payment_ledger").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("player_claims").select("id", { count: "exact", head: true }).eq("status", "pending")
      ]);
      setQueue({ payments: payments.count || 0, claims: claims.count || 0 });
    })();
  }, []);

  return (
    <AdminFrame active="sports">
      <header className="grid gap-1">
        <h1 className="text-h1 text-text-primary md:text-[30px]">Choose a sport</h1>
        <p className="text-[14px] text-text-secondary">Each sport has its own tournaments, formats and history.</p>
      </header>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label="Sports">
        {sports.map((sport) => {
          const selectable = isSportSelectable(sport.slug, sport.isEnabled);
          const sportStats = stats[sport.slug];
          const card = (
            <>
              <span className={`grid h-12 w-12 place-items-center rounded-[14px] ${selectable ? "bg-brand-deep text-[var(--accent)]" : "bg-surface text-text-muted"}`}>
                <SportGlyph slug={sport.slug} />
              </span>
              <span className="grid gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <strong className={`text-[18px] font-bold ${selectable ? "text-text-primary" : "text-text-muted"}`}>{sport.name}</strong>
                  {!selectable && (
                    <span className="inline-flex min-h-6 items-center rounded-full border-hairline border-line bg-surface px-2.5 text-[11px] font-semibold text-text-secondary">Coming soon</span>
                  )}
                </span>
                <span className={`text-[13px] leading-snug ${selectable ? "text-text-secondary" : "text-text-muted"}`}>{sport.description}</span>
                {selectable && (
                  <span className="mt-1 text-[12px] font-semibold text-text-secondary">
                    {sportStats ? `${sportStats.active} active · ${sportStats.history} in history` : "Loading…"}
                  </span>
                )}
              </span>
              {selectable && <ArrowRight className="self-center text-text-secondary" size={18} aria-hidden="true" />}
            </>
          );

          return (
            <li key={sport.slug}>
              {selectable ? (
                <Link
                  className="tap-card grid min-h-[112px] grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 rounded-surface border-hairline border-line bg-card p-4 shadow-card transition hover:border-line-strong"
                  href={`/admin/sports/${sport.slug}`}
                >
                  {card}
                </Link>
              ) : (
                <div
                  className="grid min-h-[112px] cursor-not-allowed grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-surface border-hairline border-dashed border-line bg-page p-4 opacity-80"
                  aria-disabled="true"
                >
                  {card}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <section className="grid gap-2" aria-labelledby="admin-shared-tools">
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-text-muted" id="admin-shared-tools">Across all sports</h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <SharedToolLink href="/admin/players" icon={<UsersRound size={17} />} label="Players" detail="Profiles, tiers and roles" />
          <SharedToolLink href="/admin/payments" icon={<BadgeDollarSign size={17} />} label="Payments" detail={queue ? `${queue.payments} pending` : "Ledger and refunds"} />
          <SharedToolLink href="/admin/claims" icon={<ClipboardCheck size={17} />} label="Claims" detail={queue ? `${queue.claims} waiting for review` : "Profile claim requests"} />
        </div>
      </section>
    </AdminFrame>
  );
}

function SharedToolLink({ href, icon, label, detail }: { href: string; icon: ReactNode; label: string; detail: string }) {
  return (
    <Link className="tap-card grid min-h-14 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-card border-hairline border-line bg-card px-3.5 py-2.5" href={href}>
      <span className="grid h-9 w-9 place-items-center rounded-[11px] bg-surface text-brand">{icon}</span>
      <span className="grid">
        <strong className="text-[14px] font-semibold text-text-primary">{label}</strong>
        <span className="text-[12px] text-text-secondary">{detail}</span>
      </span>
    </Link>
  );
}
