"use client";

import { ArrowLeft, ArrowRight, Check, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { getSupabaseClient } from "../../lib/supabase";
import { AdminFrame } from "./admin-frame";
import { formatDate, formatDateRange, formatMoney } from "../_lib/format";
import { loadSportBySlug } from "../_lib/queries";
import { getSportModule, isSportSelectable } from "../_lib/sports";
import type { ParticipationType, PaymentMethod, SportSummary } from "../_lib/types";
import { inputClass, Notice, primaryButton, secondaryButton } from "./ui";

type Draft = {
  name: string;
  seasonYear: string;
  description: string;
  startsOn: string;
  dayCount: string;
  venueName: string;
  venueMapsUrl: string;
  courtCount: string;
  courtNames: string;
  participationType: ParticipationType;
  teamCount: string;
  tierCount: string;
  registrationOpensAt: string;
  registrationClosesAt: string;
  maxPlayers: string;
  waitlistEnabled: boolean;
  fee: string;
  paymentMethod: PaymentMethod;
  paymentInstructions: string;
};

const steps = [
  { key: "basics", label: "Basics" },
  { key: "venue", label: "Dates & venue" },
  { key: "format", label: "Format" },
  { key: "registration", label: "Registration" },
  { key: "review", label: "Review" }
] as const;

function addDays(isoDate: string, days: number) {
  const date = new Date(`${isoDate}T12:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function localInputToIso(value: string) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function toInt(value: string) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function getCourtLabels(draft: Draft) {
  const custom = draft.courtNames.split(",").map((name) => name.trim()).filter(Boolean);
  if (custom.length) return custom;
  const count = toInt(draft.courtCount) || 0;
  return Array.from({ length: count }, (_, index) => `Court ${index + 1}`);
}

function validateStep(step: number, draft: Draft): string {
  if (step === 0) {
    if (!draft.name.trim()) return "Give the tournament a name.";
    const year = toInt(draft.seasonYear);
    if (draft.seasonYear && (!year || year < 2000 || year > 2100)) return "Enter a valid year.";
  }
  if (step === 1) {
    if (!draft.startsOn) return "Choose the first day of the tournament.";
    const days = toInt(draft.dayCount);
    if (!days || days < 1 || days > 14) return "A tournament runs between 1 and 14 days.";
    if (!draft.venueName.trim()) return "Add the venue name.";
    if (!getCourtLabels(draft).length) return "Add at least one court.";
  }
  if (step === 2) {
    const tiers = toInt(draft.tierCount);
    if (!tiers || tiers < 1 || tiers > 10) return "Use between 1 and 10 tiers.";
    if (draft.participationType === "team") {
      const teams = toInt(draft.teamCount);
      if (!teams || teams < 2 || teams > 64) return "Use between 2 and 64 teams.";
    }
  }
  if (step === 3) {
    const opens = localInputToIso(draft.registrationOpensAt);
    const closes = localInputToIso(draft.registrationClosesAt);
    if (opens && closes && opens >= closes) return "Registration must close after it opens.";
    if (draft.maxPlayers && (toInt(draft.maxPlayers) || 0) < 1) return "Capacity must be at least 1 player.";
    if (Number(draft.fee || 0) < 0) return "The fee cannot be negative.";
    if (draft.paymentMethod === "offline" && Number(draft.fee || 0) > 0 && !draft.paymentInstructions.trim()) return "Tell players how to pay the organizer.";
  }
  return "";
}

export function TournamentCreateScreen({ slug }: { slug: string }) {
  const router = useRouter();
  const [sport, setSport] = useState<SportSummary | null>(null);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => ({
    name: "",
    seasonYear: "",
    description: "",
    startsOn: "",
    dayCount: "1",
    venueName: "",
    venueMapsUrl: "",
    courtCount: "4",
    courtNames: "",
    participationType: "team",
    teamCount: "8",
    tierCount: String(getSportModule(slug)?.defaultTierCount || 4),
    registrationOpensAt: "",
    registrationClosesAt: "",
    maxPlayers: "",
    waitlistEnabled: true,
    fee: "",
    paymentMethod: "stripe",
    paymentInstructions: ""
  }));

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (supabase) loadSportBySlug(supabase, slug).then(setSport);
  }, [slug]);

  const update = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((current) => ({ ...current, [key]: value }));

  const goNext = () => {
    const message = validateStep(step, draft);
    setError(message);
    if (!message) setStep((current) => Math.min(current + 1, steps.length - 1));
  };

  const goBack = () => {
    setError("");
    setStep((current) => Math.max(current - 1, 0));
  };

  const create = async () => {
    for (let index = 0; index < steps.length - 1; index += 1) {
      const message = validateStep(index, draft);
      if (message) {
        setStep(index);
        setError(message);
        return;
      }
    }
    const supabase = getSupabaseClient();
    if (!supabase || !sport?.id) {
      setError("The sport could not be loaded. Refresh and try again.");
      return;
    }

    setSaving(true);
    setError("");
    const dayCount = toInt(draft.dayCount) || 1;
    const seasonYear = toInt(draft.seasonYear) || new Date(`${draft.startsOn}T12:00:00`).getFullYear();
    const { data, error: insertError } = await supabase
      .from("tournaments")
      .insert({
        sport_id: sport.id,
        name: draft.name.trim(),
        season_year: seasonYear,
        status: "draft",
        description: draft.description.trim() || null,
        venue_name: draft.venueName.trim(),
        venue_address: draft.venueName.trim(),
        venue_maps_url: draft.venueMapsUrl.trim() || null,
        starts_on: draft.startsOn,
        ends_on: addDays(draft.startsOn, dayCount - 1),
        day_count: dayCount,
        court_labels: getCourtLabels(draft),
        participation_type: draft.participationType,
        team_count: draft.participationType === "team" ? toInt(draft.teamCount) : null,
        tier_count: toInt(draft.tierCount),
        registration_opens_at: localInputToIso(draft.registrationOpensAt),
        registration_closes_at: localInputToIso(draft.registrationClosesAt),
        max_players: draft.maxPlayers ? toInt(draft.maxPlayers) : null,
        waitlist_enabled: draft.waitlistEnabled,
        registration_fee_cents: Math.round(Number(draft.fee || 0) * 100),
        currency: "USD",
        payment_method: draft.paymentMethod,
        payment_instructions: draft.paymentMethod === "offline" ? draft.paymentInstructions.trim() || null : null
      })
      .select("id")
      .single();

    if (insertError) {
      setSaving(false);
      setError(insertError.code === "23505" ? "A tournament with this name already exists for that year. Choose a different name." : insertError.message);
      return;
    }
    router.push(`/admin/tournaments/${data.id}`);
  };

  if (sport && !isSportSelectable(sport.slug, sport.isEnabled)) {
    return (
      <AdminFrame active="tournaments">
        <Notice tone="info">{sport.name} is coming soon. <Link className="font-semibold underline" href="/admin">Back to sports</Link></Notice>
      </AdminFrame>
    );
  }

  const isLastStep = step === steps.length - 1;

  return (
    <AdminFrame active="tournaments" focus>
      <header className="grid gap-1">
        <nav className="flex flex-wrap items-center gap-1 text-[12px] text-text-secondary" aria-label="Breadcrumb">
          <Link className="hover:text-text-primary" href="/admin">Sports</Link>
          <ChevronRight size={13} aria-hidden="true" />
          <Link className="hover:text-text-primary" href={`/admin/sports/${slug}`}>{sport?.name || "…"}</Link>
          <ChevronRight size={13} aria-hidden="true" />
          <span className="font-semibold text-text-primary">New tournament</span>
        </nav>
        <h1 className="text-h1 text-text-primary lg:text-[30px]">New tournament</h1>
        <p className="text-[14px] text-text-secondary">Saved as a draft. Nothing is visible to players until you open registration.</p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start lg:gap-6">
      <ol className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 lg:sticky lg:top-[calc(var(--env-banner-height,0px)+24px)] lg:grid lg:gap-1 lg:overflow-visible" aria-label="Setup steps">
        {steps.map((item, index) => (
          <li key={item.key}>
            <button
              className={`inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full border-hairline px-3 text-[12px] font-semibold lg:min-h-11 lg:w-full lg:rounded-[12px] lg:px-3.5 lg:text-[14px] ${index === step ? "border-brand-primary bg-[var(--brand-primary-tint)] text-brand-primary-text" : index < step ? "border-line bg-card text-text-primary" : "border-line bg-page text-text-muted"}`}
              type="button"
              disabled={index > step}
              onClick={() => { setError(""); setStep(index); }}
              aria-current={index === step ? "step" : undefined}
            >
              {index < step ? <Check size={13} aria-hidden="true" /> : <span className="tabular-nums">{index + 1}</span>}
              {item.label}
            </button>
          </li>
        ))}
      </ol>

      <section className="grid gap-4 rounded-surface border-hairline border-line bg-card p-4 md:p-6">
        {step === 0 && (
          <>
            <Field label="Tournament name" hint="Shown to players. Include the year if it helps, e.g. “MRSA North America Tennis Tournament 2027”.">
              <input className={inputClass} value={draft.name} onChange={(event) => update("name", event.target.value)} placeholder="Tournament name" autoFocus />
            </Field>
            <Field label="Year / edition" hint="Optional. Defaults to the year of the start date.">
              <input className={inputClass} inputMode="numeric" value={draft.seasonYear} onChange={(event) => update("seasonYear", event.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="e.g. 2027" />
            </Field>
            <Field label="Description" hint="Optional. A short summary for admins and players.">
              <textarea className={`${inputClass} min-h-24 py-2.5`} value={draft.description} onChange={(event) => update("description", event.target.value)} />
            </Field>
          </>
        )}

        {step === 1 && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="First day">
                <input className={inputClass} type="date" value={draft.startsOn} onChange={(event) => update("startsOn", event.target.value)} />
              </Field>
              <Field label="Number of days" hint={draft.startsOn ? `Ends ${formatDate(addDays(draft.startsOn, (toInt(draft.dayCount) || 1) - 1))}` : "One-day and multi-day events are both supported."}>
                <input className={inputClass} type="number" min={1} max={14} value={draft.dayCount} onChange={(event) => update("dayCount", event.target.value)} />
              </Field>
            </div>
            <Field label="Venue">
              <input className={inputClass} value={draft.venueName} onChange={(event) => update("venueName", event.target.value)} placeholder="Club or park name" />
            </Field>
            <Field label="Map link" hint="Optional. A Google Maps or Apple Maps link.">
              <input className={inputClass} type="url" value={draft.venueMapsUrl} onChange={(event) => update("venueMapsUrl", event.target.value)} placeholder="https://" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-[160px_minmax(0,1fr)]">
              <Field label="Courts">
                <input className={inputClass} type="number" min={1} max={40} value={draft.courtCount} onChange={(event) => update("courtCount", event.target.value)} />
              </Field>
              <Field label="Court names" hint={`Optional, comma separated. Otherwise: ${getCourtLabels({ ...draft, courtNames: "" }).slice(0, 3).join(", ")}${(toInt(draft.courtCount) || 0) > 3 ? "…" : ""}`}>
                <input className={inputClass} value={draft.courtNames} onChange={(event) => update("courtNames", event.target.value)} placeholder="e.g. Court 6, Court 7, Court 8" />
              </Field>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <ChoiceGroup
              label="How do players take part?"
              value={draft.participationType}
              onChange={(value) => update("participationType", value)}
              options={[
                { value: "team", title: "Teams", copy: "Players are drafted into teams that compete for the title." },
                { value: "individual", title: "Individual", copy: "Players compete on their own, e.g. a one-day local run." }
              ]}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              {draft.participationType === "team" && (
                <Field label="Number of teams">
                  <input className={inputClass} type="number" min={2} max={64} value={draft.teamCount} onChange={(event) => update("teamCount", event.target.value)} />
                </Field>
              )}
              <Field label="Number of tiers" hint="Skill divisions used for drafting and match-ups.">
                <input className={inputClass} type="number" min={1} max={10} value={draft.tierCount} onChange={(event) => update("tierCount", event.target.value)} />
              </Field>
            </div>
            <Notice tone="info">Match formats and the schedule are set up later, once players and teams are in.</Notice>
          </>
        )}

        {step === 3 && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Registration opens" hint="Optional. You open registration yourself when ready.">
                <input className={inputClass} type="datetime-local" value={draft.registrationOpensAt} onChange={(event) => update("registrationOpensAt", event.target.value)} />
              </Field>
              <Field label="Registration closes" hint="Optional.">
                <input className={inputClass} type="datetime-local" value={draft.registrationClosesAt} onChange={(event) => update("registrationClosesAt", event.target.value)} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Capacity" hint="Maximum players. Leave empty for no limit.">
                <input className={inputClass} type="number" min={1} value={draft.maxPlayers} onChange={(event) => update("maxPlayers", event.target.value)} />
              </Field>
              <label className="flex min-h-11 items-center gap-3 self-end rounded-[14px] border-hairline border-line bg-white px-3 text-[14px] text-text-primary">
                <input className="h-4 w-4 accent-[var(--brand-primary)]" type="checkbox" checked={draft.waitlistEnabled} onChange={(event) => update("waitlistEnabled", event.target.checked)} />
                Keep a waitlist when full
              </label>
            </div>
            <Field label="Registration fee (USD)" hint="Use 0 for a free event.">
              <input className={inputClass} inputMode="decimal" value={draft.fee} onChange={(event) => update("fee", event.target.value.replace(/[^\d.]/g, ""))} placeholder="0" />
            </Field>
            <ChoiceGroup
              label="How do players pay?"
              value={draft.paymentMethod}
              onChange={(value) => update("paymentMethod", value)}
              options={[
                { value: "stripe", title: "Card in the app", copy: "Players pay by card through Stripe when they register." },
                { value: "offline", title: "Pay the organizer", copy: "Zelle, cash or similar. Admins record who paid." }
              ]}
            />
            {draft.paymentMethod === "offline" && (
              <Field label="Payment instructions" hint="Shown to players after they sign up.">
                <textarea className={`${inputClass} min-h-20 py-2.5`} value={draft.paymentInstructions} onChange={(event) => update("paymentInstructions", event.target.value)} placeholder="e.g. Zelle $20 to organizer@example.com or pay cash at check-in." />
              </Field>
            )}
          </>
        )}

        {step === 4 && (
          <dl className="grid gap-px overflow-hidden rounded-card border-hairline border-line bg-line">
            <ReviewRow label="Name" value={draft.name.trim()} />
            <ReviewRow label="Year" value={draft.seasonYear || (draft.startsOn ? String(new Date(`${draft.startsOn}T12:00:00`).getFullYear()) : "—")} />
            <ReviewRow label="Dates" value={draft.startsOn ? `${formatDateRange(draft.startsOn, addDays(draft.startsOn, (toInt(draft.dayCount) || 1) - 1))} (${draft.dayCount} ${draft.dayCount === "1" ? "day" : "days"})` : "—"} />
            <ReviewRow label="Venue" value={draft.venueName} />
            <ReviewRow label="Courts" value={getCourtLabels(draft).join(", ")} />
            <ReviewRow label="Format" value={draft.participationType === "team" ? `Teams · ${draft.teamCount} teams · ${draft.tierCount} tiers` : `Individual · ${draft.tierCount} tiers`} />
            <ReviewRow label="Registration" value={[draft.registrationOpensAt ? `Opens ${formatDate(localInputToIso(draft.registrationOpensAt))}` : "Opened manually", draft.registrationClosesAt ? `closes ${formatDate(localInputToIso(draft.registrationClosesAt))}` : null].filter(Boolean).join(", ")} />
            <ReviewRow label="Capacity" value={`${draft.maxPlayers || "No limit"}${draft.waitlistEnabled ? " · waitlist on" : " · no waitlist"}`} />
            <ReviewRow label="Payment" value={Number(draft.fee || 0) > 0 ? `${formatMoney(Math.round(Number(draft.fee) * 100))} · ${draft.paymentMethod === "stripe" ? "card in the app" : "pay the organizer"}` : "Free"} />
          </dl>
        )}

        {error && <Notice tone="error">{error}</Notice>}
      </section>
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 grid grid-cols-2 gap-2 border-t-hairline border-line bg-page/95 px-4 pt-3 backdrop-blur sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:ml-[244px] lg:flex lg:justify-end lg:border-0 lg:bg-transparent lg:p-0" style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
        {step === 0 ? (
          <Link className={secondaryButton} href={`/admin/sports/${slug}`}>Cancel</Link>
        ) : (
          <button className={secondaryButton} type="button" onClick={goBack}><ArrowLeft size={15} /> Back</button>
        )}
        {isLastStep ? (
          <button className={primaryButton} type="button" onClick={create} disabled={saving}>{saving ? "Creating…" : "Create draft"}</button>
        ) : (
          <button className={primaryButton} type="button" onClick={goNext}>Next <ArrowRight size={15} /></button>
        )}
      </div>
    </AdminFrame>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-[13px] font-semibold text-text-primary">
      {label}
      {children}
      {hint && <span className="text-[12px] font-normal leading-snug text-text-secondary">{hint}</span>}
    </label>
  );
}

function ChoiceGroup<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (value: T) => void; options: Array<{ value: T; title: string; copy: string }> }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1.5 text-[13px] font-semibold text-text-primary">{label}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((option) => (
          <label
            className={`tap-card grid cursor-pointer gap-1 rounded-card border-hairline bg-white p-3.5 ${value === option.value ? "border-brand-primary ring-2 ring-[var(--brand-primary-line)]" : "border-line"}`}
            key={option.value}
          >
            <span className="flex items-center gap-2">
              <input className="h-4 w-4 accent-[var(--brand-primary)]" type="radio" checked={value === option.value} onChange={() => onChange(option.value)} />
              <strong className="text-[15px] font-semibold text-text-primary">{option.title}</strong>
            </span>
            <span className="pl-6 text-[13px] font-normal text-text-secondary">{option.copy}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-0.5 bg-card px-4 py-3 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-4">
      <dt className="text-[12px] font-semibold text-text-secondary">{label}</dt>
      <dd className="text-[14px] text-text-primary">{value || "—"}</dd>
    </div>
  );
}
