import type { ReactNode } from "react";
import { CalendarClock, CreditCard, ListChecks, Menu, Plug, Plus, User, X } from "lucide-react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useState } from "react";
import { useAccount } from "./account/AccountContext";
import { useAuth } from "./auth/AuthContext";
import type { Account } from "./types";
import { Logomark } from "@/components/Logomark";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Footer } from "@/components/Footer";
import LocaleToggle from "@/components/LocaleToggle";
import { useI18n } from "@/i18n";
import type { StringKey } from "@/i18n";
import { ScrollManager } from "@/components/ScrollManager";
import Billing from "./pages/Billing";
import Blog from "./pages/Blog";
import BlogPost from "./pages/BlogPost";
import Careers from "./pages/Careers";
import Company from "./pages/Company";
import ConnectAI from "./pages/ConnectAI";
import Landing from "./pages/Landing";
import Legal from "./pages/Legal";
import Login from "./pages/Login";
import NewTask from "./pages/NewTask";
import Pricing from "./pages/Pricing";
import Profile from "./pages/Profile";
import Schedules from "./pages/Schedules";
import Signup from "./pages/Signup";
import TaskDetail from "./pages/TaskDetail";
import TaskList from "./pages/TaskList";

export default function App() {
  const { status } = useAuth();
  const { t } = useI18n();

  if (status === "loading") {
    return (
      <div className="grid min-h-screen place-items-center text-muted-foreground">{t("app.loading")}</div>
    );
  }

  // Signed-in: app shell with a left sidebar (Task list B).
  if (status === "signedIn") {
    return (
      <div className="min-h-screen md:flex">
        <ScrollManager />
        <Sidebar />
        <MobileBar />
        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">
          <div className="mx-auto w-full max-w-5xl">
            <Routes>
              <Route path="/" element={<TaskList />} />
              <Route path="/new" element={<NewTask />} />
              <Route path="/tasks/:taskId" element={<TaskDetail />} />
              <Route path="/schedules" element={<Schedules />} />
              <Route path="/billing" element={<Billing />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/connect" element={<ConnectAI />} />
              <Route path="/pricing" element={<Pricing />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </main>
      </div>
    );
  }

  // Logged-out: marketing/auth pages with a floating top header + global footer.
  // Landing is full-bleed; everything else gets a centered container.
  return (
    <div className="flex min-h-screen flex-col">
      <ScrollManager />
      <Header />
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<Landing />} />
          {/* Anonymous visitors can build a call end-to-end; registration is
              requested implicitly at the "place the call" step. */}
          <Route path="/new" element={<Padded><NewTask /></Padded>} />
          <Route path="/pricing" element={<Padded><Pricing /></Padded>} />
          <Route path="/blog" element={<Padded><Blog /></Padded>} />
          <Route path="/blog/:slug" element={<Padded><BlogPost /></Padded>} />
          <Route path="/company" element={<Padded><Company /></Padded>} />
          <Route path="/careers" element={<Padded><Careers /></Padded>} />
          <Route path="/privacy" element={<Padded><Legal kind="privacy" /></Padded>} />
          <Route path="/terms" element={<Padded><Legal kind="terms" /></Padded>} />
          <Route path="/login" element={<Padded><Login /></Padded>} />
          <Route path="/signup" element={<Padded><Signup /></Padded>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      <Footer />
    </div>
  );
}

function Padded({ children }: { children: ReactNode }) {
  return <main className="mx-auto max-w-5xl px-4 pb-16 pt-24">{children}</main>;
}

const NAV: { to: string; label: StringKey; icon: typeof ListChecks }[] = [
  { to: "/", label: "nav.tasks", icon: ListChecks },
  { to: "/schedules", label: "nav.schedules", icon: CalendarClock },
  { to: "/billing", label: "nav.billing", icon: CreditCard },
  { to: "/connect", label: "nav.connect", icon: Plug },
  { to: "/profile", label: "nav.profile", icon: User },
];

function Logo() {
  const { t } = useI18n();
  return (
    <Link to="/" className="group flex items-center gap-2.5 text-lg font-semibold tracking-tight">
      <span className="flex size-8 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary shadow-[var(--glow-soft)] transition-transform group-hover:scale-105">
        <Logomark className="size-4.5" />
      </span>
      <span className="font-display">{t("app.brand")}</span>
    </Link>
  );
}

function Sidebar() {
  const { email, name, signOut } = useAuth();
  const { account } = useAccount();
  const { pathname } = useLocation();
  const { t } = useI18n();
  const displayName = account?.name || name || null;

  return (
    <aside className="glass sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-e border-sidebar-border p-4 md:flex">
      <Logo />
      <Button asChild className="mt-6 w-full">
        <Link to="/new">
          <Plus className="size-4" aria-hidden="true" />
          {t("nav.newTask")}
        </Link>
      </Button>

      <nav className="mt-6 flex flex-col gap-1">
        {NAV.map(({ to, label, icon: Icon }) => {
          const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
          return (
            <Link
              key={to}
              to={to}
              className={cn(
                "relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
                active
                  ? "bg-primary/10 font-medium text-foreground"
                  : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground",
              )}
            >
              {active && (
                <span className="absolute start-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-primary shadow-[var(--glow-signal)]" />
              )}
              <Icon className={cn("size-4", active && "text-primary")} aria-hidden="true" />
              {t(label)}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-3">
        <MinutesMeter account={account} />
        <LocaleToggle className="w-full justify-center" />
        {(displayName || email) && (
          <Link
            to="/profile"
            className="block rounded-lg px-2.5 py-1.5 transition-colors hover:bg-secondary/50"
            title={email ?? undefined}
          >
            {displayName && (
              <span className="block truncate text-sm font-medium text-foreground">{displayName}</span>
            )}
            <span className="block truncate text-xs text-muted-foreground">{email}</span>
          </Link>
        )}
        <button
          onClick={signOut}
          className="w-full rounded-lg px-2.5 py-2 text-start text-sm text-muted-foreground transition-colors hover:bg-secondary/50 hover:text-foreground"
        >
          {t("nav.signOut")}
        </button>
      </div>
    </aside>
  );
}

function MinutesMeter({ account }: { account: Account | null }) {
  const { t, fmt } = useI18n();
  if (!account) return null;
  if (account.comped) {
    return (
      <div className="rounded-lg border border-border bg-secondary/40 p-3">
        <p className="telemetry text-muted-foreground">{t("meter.minutes")}</p>
        <p className="mt-1 text-sm font-medium">{t("meter.unlimited")}</p>
      </div>
    );
  }
  const usedMin = Math.floor((account.secondsUsed ?? 0) / 60);
  const quotaMin = Math.floor((account.secondsQuota ?? 0) / 60);
  const leftMin = Math.max(0, quotaMin - usedMin);

  if (quotaMin === 0) {
    return (
      <Link
        to="/billing"
        className="block rounded-lg border border-dashed border-border bg-card p-3 transition-colors hover:border-primary/40"
      >
        <p className="telemetry text-muted-foreground">{t("meter.none")}</p>
        <p className="mt-1 text-sm font-medium underline-offset-2">{t("meter.startTrial")}</p>
      </Link>
    );
  }

  const pctLeft = Math.round((leftMin / quotaMin) * 100);
  const low = leftMin <= Math.max(1, Math.round(quotaMin * 0.25));
  return (
    <Link to="/billing" className="block rounded-lg border border-border bg-card p-3 transition-colors hover:bg-secondary/40">
      <p className="telemetry text-muted-foreground">{t("meter.left")}</p>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className={cn("h-full rounded-full", low ? "bg-destructive" : "bg-primary shadow-[var(--glow-signal)]")}
          style={{ width: `${pctLeft}%` }}
        />
      </div>
      <p className={cn("mt-1.5 text-xs tabular-nums", low ? "text-destructive" : "text-muted-foreground")}>
        {t("meter.usage", { left: fmt.number(leftMin), total: fmt.number(quotaMin) })}
      </p>
    </Link>
  );
}

/** Compact top bar for signed-in users on small screens (sidebar is desktop-only). */
function MobileBar() {
  const { signOut } = useAuth();
  const { pathname } = useLocation();
  const { t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <header className="glass sticky top-0 z-40 flex items-center justify-between border-b border-border px-4 py-3 md:hidden">
        <Logo />
        <div className="flex items-center gap-3">
          <Button asChild size="sm">
            <Link to="/new">
              <Plus className="size-4" aria-hidden="true" />
              {t("nav.new")}
            </Link>
          </Button>
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? t("nav.closeMenu") : t("nav.menu")}
            className="p-1 text-muted-foreground hover:text-foreground"
          >
            {menuOpen ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
        </div>
      </header>

      {menuOpen && (
        <nav className="glass border-b border-border md:hidden">
          <div className="flex flex-col">
            {NAV.map(({ to, label, icon: Icon }) => {
              const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
              return (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMenuOpen(false)}
                  className={cn(
                    "flex items-center gap-2.5 border-s-4 px-4 py-3 text-sm transition-colors",
                    active
                      ? "border-s-primary bg-primary/10 font-medium text-foreground"
                      : "border-s-transparent text-muted-foreground hover:bg-secondary/50 hover:text-foreground",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {t(label)}
                </Link>
              );
            })}
            <LocaleToggle className="mx-4 my-3 self-start" />
            <button
              onClick={() => { signOut(); setMenuOpen(false); }}
              className="border-s-4 border-s-transparent px-4 py-3 text-start text-sm text-muted-foreground transition-colors hover:bg-secondary/50 hover:text-foreground"
            >
              {t("nav.signOut")}
            </button>
          </div>
        </nav>
      )}
    </>
  );
}

function Header() {
  const { t } = useI18n();
  const navLink = "text-sm text-muted-foreground transition-colors hover:text-foreground";
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-border/60 bg-background/40 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5">
        <Logo />
        <nav className="flex items-center gap-4 sm:gap-6">
          <Link to="/company" className={cn(navLink, "hidden sm:inline")}>
            {t("nav.company")}
          </Link>
          <Link to="/blog" className={cn(navLink, "hidden sm:inline")}>
            {t("nav.blog")}
          </Link>
          <Link to="/pricing" className={navLink}>
            {t("nav.pricing")}
          </Link>
          <Link to="/login" className={cn(navLink, "hidden sm:inline")}>
            {t("nav.login")}
          </Link>
          <LocaleToggle />
          <Button asChild size="sm">
            <Link to="/signup">{t("nav.signup")}</Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
