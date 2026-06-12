import { CalendarClock, CreditCard, ListChecks, Plus, User } from "lucide-react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAccount } from "./account/AccountContext";
import { useAuth } from "./auth/AuthContext";
import type { Account } from "./types";
import { Logomark } from "@/components/Logomark";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import Billing from "./pages/Billing";
import Landing from "./pages/Landing";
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

  if (status === "loading") {
    return <div className="grid min-h-screen place-items-center text-muted-foreground">Loading…</div>;
  }

  // Signed-in: app shell with a left sidebar (Task list B).
  if (status === "signedIn") {
    return (
      <div className="min-h-screen md:flex">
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
              <Route path="/pricing" element={<Pricing />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </main>
      </div>
    );
  }

  // Logged-out: marketing/auth pages with a top header.
  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Routes>
          <Route path="/" element={<Landing />} />
          {/* Anonymous visitors can build a call end-to-end; registration is
              requested implicitly at the "place the call" step. */}
          <Route path="/new" element={<NewTask />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

const NAV = [
  { to: "/", label: "Tasks", icon: ListChecks },
  { to: "/schedules", label: "Schedules", icon: CalendarClock },
  { to: "/billing", label: "Billing", icon: CreditCard },
  { to: "/profile", label: "Profile", icon: User },
];

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
      <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <Logomark className="size-4" />
      </span>
      CallPilot
    </Link>
  );
}

function Sidebar() {
  const { email, signOut } = useAuth();
  const { account } = useAccount();
  const { pathname } = useLocation();

  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-card p-4 md:flex">
      <Logo />
      <Button asChild className="mt-5 w-full">
        <Link to="/new">
          <Plus className="size-4" aria-hidden="true" />
          New task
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
                "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
                active
                  ? "bg-secondary font-medium text-foreground"
                  : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-3">
        <MinutesMeter account={account} />
        <button
          onClick={signOut}
          title={email ?? undefined}
          className="w-full rounded-lg px-2.5 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground"
        >
          Sign out
        </button>
      </div>
    </aside>
  );
}

function MinutesMeter({ account }: { account: Account | null }) {
  if (!account) return null;
  if (account.comped) {
    return (
      <div className="rounded-lg border border-border bg-secondary/40 p-3">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Minutes</p>
        <p className="mt-1 text-sm font-medium">Unlimited</p>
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
        className="block rounded-lg border border-dashed border-border bg-card p-3 transition-colors hover:border-foreground/30"
      >
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">No minutes yet</p>
        <p className="mt-1 text-sm font-medium underline-offset-2">Start your free trial →</p>
      </Link>
    );
  }

  const pctLeft = Math.round((leftMin / quotaMin) * 100);
  const low = leftMin <= Math.max(1, Math.round(quotaMin * 0.25));
  return (
    <Link to="/billing" className="block rounded-lg border border-border bg-card p-3 transition-colors hover:bg-secondary/40">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Minutes left</p>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className={cn("h-full rounded-full", low ? "bg-destructive" : "bg-primary")}
          style={{ width: `${pctLeft}%` }}
        />
      </div>
      <p className={cn("mt-1.5 text-xs tabular-nums", low ? "text-destructive" : "text-muted-foreground")}>
        {leftMin} / {quotaMin} min
      </p>
    </Link>
  );
}

/** Compact top bar for signed-in users on small screens (sidebar is desktop-only). */
function MobileBar() {
  const { signOut } = useAuth();
  return (
    <header className="sticky top-0 z-40 flex items-center justify-between border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md md:hidden">
      <Logo />
      <div className="flex items-center gap-3">
        <Button asChild size="sm">
          <Link to="/new">
            <Plus className="size-4" aria-hidden="true" />
            New
          </Link>
        </Button>
        <button onClick={signOut} className="text-sm text-muted-foreground hover:text-foreground">
          Sign out
        </button>
      </div>
    </header>
  );
}

function Header() {
  const navLink = "text-sm text-muted-foreground transition-colors hover:text-foreground";
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
        <Logo />
        <nav className="flex items-center gap-5">
          <Link to="/pricing" className={navLink}>
            Pricing
          </Link>
          <Link to="/login" className={navLink}>
            Log in
          </Link>
          <Button asChild size="sm">
            <Link to="/signup">Sign up</Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
