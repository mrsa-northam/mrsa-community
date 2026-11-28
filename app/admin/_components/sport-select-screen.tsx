"use client";

import { ArrowRight, BadgeDollarSign, ClipboardCheck, Lock, UsersRound } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { getSupabaseClient } from "../../lib/supabase";
import { AdminFrame } from "./admin-frame";
import { isHistorical } from "../_lib/lifecycle";
import { loadSports, loadTournamentSummaries } from "../_lib/queries";
import { getSportImage, isSportSelectable } from "../_lib/sports";
import type { SportSummary } from "../_lib/types";
import { SportGlyph } from "./ui";

type SportStats = { active: number; history: number };
type QueueCounts = { payments: number; claims: number };

export function SportSelectScreen() {
  const [sports, setSports] = useState<SportSummary[] | null>(null);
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
        <h1 className="text-h1 text-text-primary lg:text-[30px]">Choose a sport</h1>
        <p className="text-[14px] text-text-secondary">Each sport has its own tournaments, formats and history.</p>
      </header>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Sports">
        {sports === null
          ? [0, 1, 2, 3].map((key) => <li className="h-[156px] animate-pulse rounded-surface bg-card sm:h-[176px] xl:h-[220px]" key={key} />)
          : sports.map((sport) => (
            <li key={sport.slug}>
              <SportCard sport={sport} stats={stats[sport.slug]} />
            </li>
          ))}
      </ul>

      <section className="grid gap-2.5" aria-labelledby="admin-shared-tools">
        <h2 className="text-[12px] font-bold uppercase tracking-[0.1em] text-text-muted" id="admin-shared-tools">Across all sports</h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <SharedToolLink href="/admin/players" icon={<UsersRound size={17} />} label="Players" detail="Profiles, tiers and roles" />
          <SharedToolLink href="/admin/payments" icon={<BadgeDollarSign size={17} />} label="Payments" detail={queue ? `${queue.payments} pending` : "Ledger and refunds"} />
          <SharedToolLink href="/admin/claims" icon={<ClipboardCheck size={17} />} label="Claims" detail={queue ? `${queue.claims} waiting for review` : "Profile claim requests"} />
        </div>
      </section>
    </AdminFrame>
  );
}

function SportCard({ sport, stats }: { sport: SportSummary; stats?: SportStats }) {
  const selectable = isSportSelectable(sport.slug, sport.isEnabled);
  const image = getSportImage(sport.slug);

  const content = (
    <>
      {image && (
        <Image
          alt=""
          className={`object-cover transition duration-500 ${selectable ? "group-hover:scale-[1.04]" : "grayscale"}`}
          fill
          sizes="(min-width: 1280px) 280px, (min-width: 640px) 50vw, 100vw"
          src={image.src}
          style={{ objectPosition: image.position }}
        />
      )}
      {/* Readability overlay: strong on the text side, lighter where the photo shows. */}
      <span
        className="absolute inset-0"
        style={{
          background: selectable
            ? "linear-gradient(100deg, rgba(var(--brand-deep-rgb), 0.94) 0%, rgba(var(--brand-deep-rgb), 0.78) 45%, rgba(var(--brand-deep-rgb), 0.25) 100%)"
            : "linear-gradient(100deg, rgba(20, 24, 32, 0.88) 0%, rgba(20, 24, 32, 0.74) 55%, rgba(20, 24, 32, 0.55) 100%)"
        }}
        aria-hidden="true"
      />
      <span className="relative flex min-h-[156px] flex-col justify-between gap-4 p-4 sm:min-h-[176px] xl:min-h-[220px] xl:p-5">
        <span className="flex items-start justify-between gap-2">
          <span className={`grid h-10 w-10 place-items-center rounded-[12px] ${selectable ? "bg-white/14 text-[var(--accent)]" : "bg-white/10 text-white/60"}`}>
            <SportGlyph slug={sport.slug} className="h-6 w-6" />
          </span>
          {selectable ? (
            <span className="inline-flex min-h-6 items-center rounded-full bg-[var(--accent)] px-2.5 text-[11px] font-bold text-[var(--accent-on)]">Active</span>
          ) : (
            <span className="inline-flex min-h-6 items-center gap-1 rounded-full border-hairline border-white/25 bg-white/10 px-2.5 text-[11px] font-semibold text-white/80">
              <Lock size={11} aria-hidden="true" /> Coming soon
            </span>
          )}
        </span>
        <span className="grid gap-1">
          <strong className={`text-[20px] font-bold leading-tight ${selectable ? "text-white" : "text-white/75"}`}>{sport.name}</strong>
          <span className={`text-[13px] leading-snug ${selectable ? "text-white/75" : "text-white/55"}`}>{sport.description}</span>
          {selectable && (
            <span className="mt-1 flex items-center justify-between gap-2 text-[12px] font-semibold text-white/85">
              <span>{stats ? `${stats.active} active · ${stats.history} in history` : "Loading…"}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </span>
          )}
        </span>
      </span>
    </>
  );

  const frame = "relative block overflow-hidden rounded-surface";

  return selectable ? (
    <Link className={`group tap-card ${frame} shadow-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]`} href={`/admin/sports/${sport.slug}`}>
      {content}
    </Link>
  ) : (
    <div className={`${frame} cursor-not-allowed`} aria-disabled="true" title={`${sport.name} is coming soon`}>
      {content}
    </div>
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
