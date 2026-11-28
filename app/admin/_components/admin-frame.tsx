"use client";

import { BadgeDollarSign, ClipboardCheck, Dices, ExternalLink, LayoutGrid, MoreHorizontal, Shield, Trophy, UsersRound, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { getSupabaseClient } from "../../lib/supabase";

export type AdminTab = "sports" | "tournaments" | "players" | "payments" | "claims" | "raffle";

type NavItem = { tab: AdminTab; href: string; label: string; icon: ReactNode };

const sportNav: NavItem[] = [
  { tab: "sports", href: "/admin", label: "Sports", icon: <LayoutGrid size={18} /> },
  { tab: "tournaments", href: "/admin/sports/tennis", label: "Tennis", icon: <Trophy size={18} /> }
];
const toolNav: NavItem[] = [
  { tab: "players", href: "/admin/players", label: "Players", icon: <UsersRound size={18} /> },
  { tab: "payments", href: "/admin/payments", label: "Payments", icon: <BadgeDollarSign size={18} /> },
  { tab: "claims", href: "/admin/claims", label: "Claims", icon: <ClipboardCheck size={18} /> },
  { tab: "raffle", href: "/admin/raffle", label: "Raffle", icon: <Dices size={18} /> }
];
// Phone tab bar: the four most used destinations, everything else under "More".
const mobileTabs: NavItem[] = [sportNav[0], sportNav[1], toolNav[0], toolNav[1]];
const mobileMore: NavItem[] = [toolNav[2], toolNav[3]];

const bannerOffset = "top-[var(--env-banner-height,0px)]";

export function AdminBrandMark({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`relative shrink-0 overflow-hidden ${compact ? "h-8 w-8" : "h-10 w-10"}`} aria-hidden="true">
        <Image src="/brand/logo-v3.png" alt="" fill sizes="40px" className="object-contain" priority />
      </span>
      <span className="grid leading-none">
        <strong className={`${compact ? "text-[18px]" : "text-[22px]"} font-bold tracking-[-0.4px] ${light ? "text-white" : "text-brand"}`}>MRSA</strong>
        <span className={`text-[10px] font-bold uppercase tracking-[0.14em] ${light ? "text-white/60" : "text-text-muted"}`}>Admin</span>
      </span>
    </span>
  );
}

// `focus` hides the phone tab bar for step-by-step flows that have their own action bar.
export function AdminFrame({ active, children, focus = false }: { active: AdminTab; children: ReactNode; focus?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [adminName, setAdminName] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    const checkAdmin = async () => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setAllowed(false);
        return;
      }
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push("/");
        return;
      }
      const { data, error } = await supabase.rpc("is_admin");
      if (error || !data) {
        setAllowed(false);
        return;
      }
      const { data: player } = await supabase.from("players").select("full_name").eq("auth_user_id", user.id).maybeSingle();
      setAdminName(player?.full_name || user.email || "");
      setAllowed(true);
    };
    checkAdmin();
  }, [router, pathname]);

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  if (allowed === null) {
    return (
      <main className="grid min-h-dvh place-items-center bg-page px-4 font-sans text-text-primary">
        <div className="grid justify-items-center gap-3 text-center">
          <span className="grid h-12 w-12 animate-pulse place-items-center rounded-full bg-brand-deep text-white"><Shield size={20} /></span>
          <p className="text-[14px] text-text-secondary">Checking admin access…</p>
        </div>
      </main>
    );
  }

  if (!allowed) {
    return (
      <main className="grid min-h-dvh place-items-center bg-page px-4 py-8 font-sans text-text-primary">
        <section className="grid w-full max-w-[440px] gap-4 rounded-hero border-hairline border-line bg-card p-6 shadow-card">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-brand-deep text-white"><Shield size={20} /></span>
          <div className="grid gap-2">
            <h1 className="text-h1 text-text-primary">Admin access required</h1>
            <p className="text-[15px] leading-relaxed text-text-secondary">This account is signed in but is not an MRSA admin. If that seems wrong, ask an existing admin to update your role.</p>
          </div>
          <Link className="tap-card inline-flex min-h-11 items-center justify-center rounded-[14px] bg-brand-deep px-5 text-sm font-semibold text-white" href="/dashboard">Back to the player app</Link>
        </section>
      </main>
    );
  }

  const isActive = (item: NavItem) => item.tab === active;
  const moreActive = mobileMore.some(isActive);

  return (
    <div className="min-h-dvh bg-page font-sans text-text-primary lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      {/* Laptop: fixed sidebar */}
      <aside className={`sticky hidden h-[calc(100dvh-var(--env-banner-height,0px))] flex-col gap-6 overflow-y-auto bg-brand-deep px-4 py-5 text-white lg:flex ${bannerOffset}`}>
        <Link className="px-2" href="/admin" aria-label="Admin home"><AdminBrandMark light /></Link>
        <nav className="grid gap-5" aria-label="Admin navigation">
          <SidebarGroup title="Tournaments" items={sportNav} isActive={isActive} />
          <SidebarGroup title="Shared tools" items={toolNav} isActive={isActive} />
        </nav>
        <div className="mt-auto grid gap-2 border-t-hairline border-white/10 pt-4">
          {adminName && <p className="truncate px-2 text-[12px] text-white/60">Signed in as <span className="font-semibold text-white/85">{adminName}</span></p>}
          <Link className="tap-card inline-flex min-h-10 items-center gap-2 rounded-[12px] px-2 text-[13px] font-semibold text-white/75 hover:bg-white/10 hover:text-white" href="/dashboard">
            <ExternalLink size={15} /> Player app
          </Link>
        </div>
      </aside>

      <div className="grid min-w-0 content-start">
        {/* Phone: compact top bar */}
        <header className={`sticky z-40 flex h-14 items-center justify-between gap-3 border-b-hairline border-white/10 bg-brand-deep px-4 text-white lg:hidden ${bannerOffset}`}>
          <Link href="/admin" aria-label="Admin home"><AdminBrandMark light compact /></Link>
          <Link className="tap-card !w-auto inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border-hairline border-white/15 bg-white/10 px-3 text-[12px] font-semibold text-white/85" href="/dashboard">
            Player app <ExternalLink size={13} />
          </Link>
        </header>

        <main className={`mx-auto grid w-full max-w-[1200px] grid-cols-[minmax(0,1fr)] content-start gap-5 px-4 pt-4 sm:px-6 lg:gap-6 lg:px-8 lg:pb-10 lg:pt-7 ${focus ? "pb-6" : "pb-[calc(88px+env(safe-area-inset-bottom))]"}`}>
          {children}
        </main>
      </div>

      {/* Phone: bottom tab bar */}
      {!focus && (
        <>
          {moreOpen && (
            <div className="fixed inset-0 z-40 bg-black/30 lg:hidden" onClick={() => setMoreOpen(false)} aria-hidden="true" />
          )}
          {moreOpen && (
            <div className="fixed inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom))] z-50 grid gap-1 rounded-surface border-hairline border-line bg-card p-2 shadow-hero lg:hidden" id="admin-more-menu">
              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-text-muted">More</span>
                <button className="grid h-8 w-8 place-items-center rounded-full text-text-secondary" type="button" onClick={() => setMoreOpen(false)} aria-label="Close menu"><X size={16} /></button>
              </div>
              {mobileMore.map((item) => (
                <Link className={`flex min-h-12 items-center gap-3 rounded-[12px] px-3 text-[15px] font-semibold ${isActive(item) ? "bg-[var(--brand-primary-tint)] text-brand-primary-text" : "text-text-primary"}`} href={item.href} key={item.href}>
                  {item.icon}{item.label}
                </Link>
              ))}
            </div>
          )}
          <nav
            className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 border-t-hairline border-line bg-card/95 px-1 pt-1.5 backdrop-blur lg:hidden"
            style={{ paddingBottom: "max(6px, env(safe-area-inset-bottom))" }}
            aria-label="Admin navigation"
          >
            {mobileTabs.map((item) => <TabButton active={isActive(item)} href={item.href} icon={item.icon} key={item.href} label={item.label} />)}
            <button
              className={`grid min-h-14 place-items-center content-center gap-1 rounded-[12px] text-[11px] font-semibold ${moreOpen || moreActive ? "text-brand-primary" : "text-text-secondary"}`}
              type="button"
              onClick={() => setMoreOpen((open) => !open)}
              aria-expanded={moreOpen}
              aria-controls="admin-more-menu"
            >
              <MoreHorizontal size={20} />
              More
            </button>
          </nav>
        </>
      )}
    </div>
  );
}

function SidebarGroup({ title, items, isActive }: { title: string; items: NavItem[]; isActive: (item: NavItem) => boolean }) {
  return (
    <div className="grid gap-1">
      <span className="px-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">{title}</span>
      {items.map((item) => (
        <Link
          aria-current={isActive(item) ? "page" : undefined}
          className={`tap-card flex min-h-10 items-center gap-2.5 rounded-[12px] px-2.5 text-[14px] font-semibold transition ${isActive(item) ? "bg-white text-brand" : "text-white/75 hover:bg-white/10 hover:text-white"}`}
          href={item.href}
          key={item.href}
        >
          {item.icon}
          {item.label}
        </Link>
      ))}
    </div>
  );
}

function TabButton({ active, href, icon, label }: { active: boolean; href: string; icon: ReactNode; label: string }) {
  return (
    <Link aria-current={active ? "page" : undefined} className={`grid min-h-14 place-items-center content-center gap-1 rounded-[12px] text-[11px] font-semibold ${active ? "text-brand-primary" : "text-text-secondary"}`} href={href}>
      {icon}
      {label}
      <span className={`h-1 w-1 rounded-full ${active ? "bg-brand-primary" : "bg-transparent"}`} aria-hidden="true" />
    </Link>
  );
}
