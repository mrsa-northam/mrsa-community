"use client";

import { ArrowRight, ChevronRight, FlaskConical, Plus, RotateCcw, Trash2, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { isTestEnvironment } from "../../lib/environment";
import { getSupabaseClient } from "../../lib/supabase";
import { AdminFrame } from "./admin-frame";
import { formatDateRange, formatMoney, getDayCount, getRegistrationLine } from "../_lib/format";
import { getLifecycle, isHistorical } from "../_lib/lifecycle";
import { getAccessToken, loadSportBySlug, loadTournamentSummaries } from "../_lib/queries";
import { getSportImage, isSportSelectable } from "../_lib/sports";
import { testRunPresets, type TestRunPresetKey } from "../_lib/test-run-presets";
import type { SportSummary, TournamentSummary } from "../_lib/types";
import { EmptyState, Notice, primaryButton, ProgressBar, secondaryButton, SectionHeading, StageDots, StatusPill, TestBadge } from "./ui";

type Feedback = { tone: "success" | "error"; text: string } | null;
type HistoryStatusFilter = "all" | "completed" | "cancelled" | "archived";

export function SportDashboardScreen({ slug }: { slug: string }) {
  const [sport, setSport] = useState<SportSummary | null>(null);
  const [tournaments, setTournaments] = useState<TournamentSummary[] | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [loadError, setLoadError] = useState("");
  const [testPanelOpen, setTestPanelOpen] = useState(false);
  const [busyId, setBusyId] = useState("");
  const testEnvironment = isTestEnvironment();
  const sportImage = getSportImage(slug);

  const load = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const loadedSport = await loadSportBySlug(supabase, slug);
    setSport(loadedSport);
    if (!loadedSport?.id || !isSportSelectable(loadedSport.slug, loadedSport.isEnabled)) {
      setTournaments([]);
      return;
    }
    try {
      setTournaments(await loadTournamentSummaries(supabase, loadedSport.id));
      setLoadError("");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load tournaments.");
      setTournaments([]);
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  const active = useMemo(() => (tournaments || []).filter((tournament) => !isHistorical(tournament))
    .sort((left, right) => (left.startsOn || "9999").localeCompare(right.startsOn || "9999")), [tournaments]);
  const history = useMemo(() => (tournaments || []).filter(isHistorical), [tournaments]);

  const callTestRunApi = async (path: string, init: RequestInit) => {
    const supabase = getSupabaseClient();
    const token = supabase ? await getAccessToken(supabase) : null;
    if (!token) throw new Error("Your session expired. Sign in again.");
    const response = await fetch(path, { ...init, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` } });
    const payload = await response.json().catch(() => ({})) as { error?: string };
    if (!response.ok) throw new Error(payload.error || "Request failed.");
    return payload;
  };

  const createTestRun = async (preset: TestRunPresetKey) => {
    setBusyId("new-test-run");
    setFeedback(null);
    try {
      await callTestRunApi("/api/admin/test-runs", { method: "POST", body: JSON.stringify({ preset }) });
      setTestPanelOpen(false);
      setFeedback({ tone: "success", text: `${testRunPresets[preset].label} test run created with fake players and simulated payments.` });
      await load();
    } catch (error) {
      setFeedback({ tone: "error", text: error instanceof Error ? error.message : "Could not create the test run." });
    } finally {
      setBusyId("");
    }
  };

  const resetTestRun = async (tournament: TournamentSummary) => {
    if (!window.confirm(`Reset ${tournament.name}? All teams, schedule and results are cleared and fresh fake registrations are created.`)) return;
    setBusyId(tournament.id);
    setFeedback(null);
    try {
      await callTestRunApi(`/api/admin/test-runs/${tournament.id}`, { method: "POST", body: JSON.stringify({ action: "reset" }) });
      setFeedback({ tone: "success", text: "Test run reset to the start." });
      await load();
    } catch (error) {
      setFeedback({ tone: "error", text: error instanceof Error ? error.message : "Could not reset the test run." });
    } finally {
      setBusyId("");
    }
  };

  const deleteTestRun = async (tournament: TournamentSummary) => {
    if (!window.confirm(`Delete ${tournament.name} and its fake players? This cannot be undone.`)) return;
    setBusyId(tournament.id);
    setFeedback(null);
    try {
      await callTestRunApi(`/api/admin/test-runs/${tournament.id}`, { method: "DELETE" });
      setFeedback({ tone: "success", text: "Test run deleted." });
      await load();
    } catch (error) {
      setFeedback({ tone: "error", text: error instanceof Error ? error.message : "Could not delete the test run." });
    } finally {
      setBusyId("");
    }
  };

  // Real tournaments can only be deleted while they are empty drafts.
  const deleteEmptyDraft = async (tournament: TournamentSummary) => {
    if (!window.confirm(`Delete the draft "${tournament.name}"? It has no registrations or teams.`)) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setBusyId(tournament.id);
    const { error } = await supabase.from("tournaments").delete().eq("id", tournament.id).eq("status", "draft");
    setBusyId("");
    setFeedback(error ? { tone: "error", text: error.message } : { tone: "success", text: "Draft deleted." });
    if (!error) await load();
  };

  if (sport && !isSportSelectable(sport.slug, sport.isEnabled)) {
    return (
      <AdminFrame active="tournaments">
        <EmptyState title={`${sport.name} is coming soon`} copy="This sport is not available in the admin yet." action={<Link className={secondaryButton} href="/admin">Back to sports</Link>} />
      </AdminFrame>
    );
  }

  return (
    <AdminFrame active="tournaments">
      <header className="relative isolate overflow-hidden rounded-hero bg-brand-deep text-white shadow-card">
        {sportImage && (
          <Image alt="" className="-z-10 object-cover" fill priority sizes="(min-width: 1024px) 1200px, 100vw" src={sportImage.src} style={{ objectPosition: sportImage.position }} />
        )}
        <span
          className="absolute inset-0 -z-10"
          style={{ background: "linear-gradient(100deg, rgba(var(--brand-deep-rgb), 0.95) 0%, rgba(var(--brand-deep-rgb), 0.82) 50%, rgba(var(--brand-deep-rgb), 0.45) 100%)" }}
          aria-hidden="true"
        />
        <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:p-6">
          <div className="grid gap-1.5">
            <nav className="flex items-center gap-1 text-[12px] text-white/70" aria-label="Breadcrumb">
              <Link className="hover:text-white" href="/admin">Sports</Link>
              <ChevronRight size={13} aria-hidden="true" />
              <span className="font-semibold text-white">{sport?.name || "…"}</span>
            </nav>
            <h1 className="text-[26px] font-bold leading-tight tracking-[-0.03em] text-white lg:text-[32px]">{sport?.name || "Loading"} tournaments</h1>
            <p className="text-[13px] text-white/75">
              {tournaments ? `${active.length} active or upcoming · ${history.length} in history` : "Loading tournaments…"}
            </p>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 lg:flex">
            <Link className="tap-card !w-auto inline-flex min-h-11 min-w-0 items-center justify-center gap-2 whitespace-nowrap rounded-[14px] bg-[var(--accent)] px-4 text-[14px] font-bold text-[var(--accent-on)]" href={`/admin/sports/${slug}/new`}>
              <Plus size={16} /> New tournament
            </Link>
            {testEnvironment ? (
              <button className="tap-card !w-auto inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-[14px] border-hairline border-white/25 bg-white/10 px-3.5 text-[14px] font-semibold text-white backdrop-blur" type="button" onClick={() => setTestPanelOpen((open) => !open)} aria-expanded={testPanelOpen}>
                <FlaskConical size={16} /> Test run
              </button>
            ) : (
              <p className="self-center text-[12px] leading-snug text-white/60 lg:max-w-[180px]">Test runs are available on the test site only.</p>
            )}
          </div>
        </div>
      </header>

      {testEnvironment && testPanelOpen && (
        <TestRunPanel busy={busyId === "new-test-run"} onCreate={createTestRun} onClose={() => setTestPanelOpen(false)} />
      )}

      {feedback && <Notice tone={feedback.tone}>{feedback.text}</Notice>}
      {loadError && <Notice tone="error">{loadError}</Notice>}

      <section className="grid grid-cols-[minmax(0,1fr)] gap-3" aria-labelledby="active-heading">
        <div id="active-heading">
          <SectionHeading title="Active and upcoming" detail={tournaments ? `${active.length} ${active.length === 1 ? "tournament" : "tournaments"}` : "Loading…"} />
        </div>
        {tournaments === null ? (
          <div className="grid gap-3 lg:grid-cols-2">
            {[0, 1].map((key) => <div className="h-[220px] animate-pulse rounded-surface bg-card" key={key} />)}
          </div>
        ) : active.length === 0 ? (
          <EmptyState
            title="No active tournaments"
            copy="Create the next tournament to start setup and registration. Past events stay in history below."
            action={<Link className={primaryButton} href={`/admin/sports/${slug}/new`}><Plus size={16} /> New tournament</Link>}
          />
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-2">
            {active.map((tournament) => (
              <ActiveTournamentCard
                busy={busyId === tournament.id}
                key={tournament.id}
                onDeleteDraft={deleteEmptyDraft}
                onDeleteTestRun={deleteTestRun}
                onResetTestRun={resetTestRun}
                tournament={tournament}
              />
            ))}
          </div>
        )}
      </section>

      <TournamentHistory tournaments={history} loading={tournaments === null} />
    </AdminFrame>
  );
}

function TestRunPanel({ busy, onCreate, onClose }: { busy: boolean; onCreate: (preset: TestRunPresetKey) => void; onClose: () => void }) {
  const [preset, setPreset] = useState<TestRunPresetKey>("local-run");

  return (
    <section className="grid gap-4 rounded-surface border-hairline border-[var(--warning-line)] bg-[var(--warning-tint)] p-4 md:p-5" aria-labelledby="test-run-title">
      <div className="flex items-start justify-between gap-3">
        <div className="grid gap-1">
          <h2 className="text-h2 text-[var(--warning-ink)]" id="test-run-title">Start a test run</h2>
          <p className="text-[13px] leading-relaxed text-[var(--warning-ink-soft)]">
            Creates a TEST tournament with fake players and simulated payments on the test database. No real cards, emails or players are involved. Reset or delete it any time.
          </p>
        </div>
        <button className="tap-card grid h-9 w-9 shrink-0 place-items-center rounded-full text-[var(--warning-ink)]" type="button" onClick={onClose} aria-label="Close test run panel"><X size={18} /></button>
      </div>
      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="sr-only">Test run preset</legend>
        {Object.values(testRunPresets).map((option) => (
          <label
            className={`tap-card grid cursor-pointer gap-1 rounded-card border-hairline bg-card p-3.5 ${preset === option.key ? "border-brand-primary ring-2 ring-[var(--brand-primary-line)]" : "border-line"}`}
            key={option.key}
          >
            <span className="flex items-center gap-2">
              <input checked={preset === option.key} className="h-4 w-4 accent-[var(--brand-primary)]" name="test-run-preset" type="radio" onChange={() => setPreset(option.key)} />
              <strong className="text-[15px] font-semibold text-text-primary">{option.label}</strong>
            </span>
            <span className="pl-6 text-[13px] text-text-secondary">{option.summary}</span>
            <span className="pl-6 text-[12px] text-text-muted">
              {option.registrations.paid} paid · {option.registrations.unpaid} unpaid · {option.registrations.waitlist} waitlist
            </span>
          </label>
        ))}
      </fieldset>
      <button className={`${primaryButton} sm:w-max`} type="button" disabled={busy} onClick={() => onCreate(preset)}>
        <FlaskConical size={16} /> {busy ? "Creating test run…" : "Create test run"}
      </button>
    </section>
  );
}

function ActiveTournamentCard({ tournament, busy, onResetTestRun, onDeleteTestRun, onDeleteDraft }: {
  tournament: TournamentSummary;
  busy: boolean;
  onResetTestRun: (tournament: TournamentSummary) => void;
  onDeleteTestRun: (tournament: TournamentSummary) => void;
  onDeleteDraft: (tournament: TournamentSummary) => void;
}) {
  const lifecycle = getLifecycle(tournament);
  const { counts } = tournament;
  const days = getDayCount(tournament);
  const isTeamEvent = tournament.participationType === "team";
  const canDeleteDraft = !tournament.isSimulation && tournament.status === "draft" && counts.registered === 0 && counts.waitlist === 0 && counts.teams === 0;
  const formatLine = [
    tournament.seasonYear ? String(tournament.seasonYear) : null,
    days ? `${days} ${days === 1 ? "day" : "days"}` : null,
    tournament.participationType ? (isTeamEvent ? `Teams${tournament.teamCount ? ` · ${tournament.teamCount}` : ""}` : "Individual") : null,
    tournament.paymentMethod === "offline" ? "Pay organizer" : tournament.paymentMethod === "stripe" ? "Card payments" : null,
    tournament.feeCents ? formatMoney(tournament.feeCents) : null
  ].filter(Boolean).join(" · ");

  return (
    <article className={`grid gap-3.5 rounded-surface border-hairline bg-card p-4 shadow-card ${tournament.isSimulation ? "border-[var(--warning-line)]" : "border-line"}`}>
      <div className="grid gap-1.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="flex flex-wrap items-center gap-2 text-[17px] font-bold leading-tight text-text-primary">
            {tournament.isSimulation && <TestBadge />}
            <span className="min-w-0 break-words">{tournament.name}</span>
          </h3>
          <StatusPill status={tournament.status} />
        </div>
        <p className="text-[13px] text-text-secondary">{formatDateRange(tournament.startsOn, tournament.endsOn)}{tournament.venueName ? ` · ${tournament.venueName}` : ""}</p>
        {formatLine && <p className="text-[12px] text-text-muted">{formatLine}</p>}
      </div>

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <CardMetric label="Registered" value={tournament.maxPlayers ? `${counts.registered}/${tournament.maxPlayers}` : String(counts.registered)} />
        <CardMetric label="Paid" value={String(counts.paid)} highlight={counts.unpaid > 0 ? `${counts.unpaid} unpaid` : undefined} />
        <CardMetric label="Waitlist" value={tournament.waitlistEnabled ? String(counts.waitlist) : "Off"} />
        <CardMetric label={isTeamEvent || tournament.participationType === null ? "Teams" : "Format"} value={isTeamEvent || tournament.participationType === null ? String(counts.teams) : "Solo"} />
      </dl>

      <div className="grid gap-2">
        <ProgressBar value={lifecycle.progress} label={`Stage: ${lifecycle.currentLabel}`} />
        <StageDots stages={lifecycle.stages} />
        <p className="text-[13px] text-text-primary"><span className="font-semibold">Next:</span> {lifecycle.nextAction}</p>
        <p className="text-[12px] text-text-muted">{getRegistrationLine(tournament)}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Link className={`${primaryButton} basis-full sm:basis-auto sm:flex-1`} href={`/admin/tournaments/${tournament.id}`}>Manage <ArrowRight size={15} /></Link>
        {tournament.isSimulation && (
          <>
            <button className={`${secondaryButton} flex-1 sm:flex-none`} type="button" disabled={busy} onClick={() => onResetTestRun(tournament)}><RotateCcw size={15} /> Reset</button>
            <button className={`${secondaryButton} flex-1 sm:flex-none`} type="button" disabled={busy} onClick={() => onDeleteTestRun(tournament)} aria-label={`Delete test run ${tournament.name}`}><Trash2 size={15} /> Delete</button>
          </>
        )}
        {canDeleteDraft && (
          <button className={`${secondaryButton} flex-1 sm:flex-none`} type="button" disabled={busy} onClick={() => onDeleteDraft(tournament)} aria-label={`Delete draft ${tournament.name}`}><Trash2 size={15} /> Delete draft</button>
        )}
      </div>
    </article>
  );
}

function CardMetric({ label, value, highlight }: { label: string; value: string; highlight?: string }) {
  return (
    <div className="grid gap-0.5 rounded-[12px] bg-surface/70 px-3 py-2">
      <dt className="text-[11px] text-text-secondary">{label}</dt>
      <dd className="text-[16px] font-bold tabular-nums text-text-primary">{value}</dd>
      {highlight && <dd className="text-[11px] font-semibold text-urgent-ink">{highlight}</dd>}
    </div>
  );
}

function TournamentHistory({ tournaments, loading }: { tournaments: TournamentSummary[]; loading: boolean }) {
  const [year, setYear] = useState("all");
  const [status, setStatus] = useState<HistoryStatusFilter>("all");
  const years = useMemo(() => Array.from(new Set(tournaments.map((tournament) => tournament.seasonYear).filter((value): value is number => Boolean(value)))).sort((a, b) => b - a), [tournaments]);

  const filtered = tournaments
    .filter((tournament) => year === "all" || String(tournament.seasonYear) === year)
    .filter((tournament) => {
      if (status === "all") return true;
      if (status === "archived") return Boolean(tournament.archivedAt);
      return tournament.status === status && !tournament.archivedAt;
    })
    .sort((left, right) => (right.startsOn || "").localeCompare(left.startsOn || ""));

  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-3" aria-labelledby="history-heading">
      <div id="history-heading">
        <SectionHeading
          title="Tournament history"
          detail="Completed events stay here as a record. Creating a new tournament never changes them."
          action={(
            <div className="grid grid-cols-2 gap-2 sm:w-[300px]">
              <label className="grid min-w-0 gap-1 text-[11px] font-semibold text-text-secondary">
                Year
                <select className="min-h-10 w-full min-w-0 rounded-[12px] border-hairline border-line bg-white px-2.5 text-[14px] text-text-primary" value={year} onChange={(event) => setYear(event.target.value)}>
                  <option value="all">All years</option>
                  {years.map((value) => <option key={value} value={String(value)}>{value}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-[11px] font-semibold text-text-secondary">
                Status
                <select className="min-h-10 w-full min-w-0 rounded-[12px] border-hairline border-line bg-white px-2.5 text-[14px] text-text-primary" value={status} onChange={(event) => setStatus(event.target.value as HistoryStatusFilter)}>
                  <option value="all">All</option>
                  <option value="completed">Completed</option>
                  <option value="archived">Archived</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </label>
            </div>
          )}
        />
      </div>

      {loading ? (
        <div className="h-[140px] animate-pulse rounded-surface bg-card" />
      ) : filtered.length === 0 ? (
        <EmptyState title="Nothing here yet" copy={tournaments.length ? "No tournaments match these filters." : "Completed tournaments will appear here."} />
      ) : (
        <ul className="grid overflow-hidden rounded-surface border-hairline border-line bg-card">
          {filtered.map((tournament) => (
            <li className="border-b-hairline border-line last:border-b-0" key={tournament.id}>
              <Link className="grid gap-2 px-4 py-3.5 transition hover:bg-surface/60 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto] md:items-center md:gap-4" href={`/admin/tournaments/${tournament.id}`}>
                <span className="grid gap-0.5">
                  <span className="flex flex-wrap items-center gap-2">
                    {tournament.isSimulation && <TestBadge />}
                    <strong className="text-[15px] font-semibold text-text-primary">{tournament.name}</strong>
                  </span>
                  <span className="text-[12px] text-text-secondary">{formatDateRange(tournament.startsOn, tournament.endsOn)}{tournament.venueName ? ` · ${tournament.venueName}` : ""}</span>
                </span>
                <span className="text-[12px] text-text-secondary">
                  {tournament.counts.registered || tournament.counts.teams || tournament.counts.scheduledMatches
                    ? `${tournament.counts.registered} players · ${tournament.counts.teams} teams · ${tournament.counts.scheduledMatches} matches`
                    : "No registration or match records"}
                </span>
                <span className="flex items-center justify-between gap-2 md:justify-end">
                  <StatusPill status={tournament.status} archived={Boolean(tournament.archivedAt)} />
                  <ChevronRight className="text-text-muted" size={16} aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
