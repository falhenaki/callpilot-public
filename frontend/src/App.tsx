import { PhoneCall } from "lucide-react";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import { useAccount } from "./account/AccountContext";
import { useAuth } from "./auth/AuthContext";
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

  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-8">
        {status === "loading" ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : status === "signedIn" ? (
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
        ) : (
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
        )}
      </main>
    </div>
  );
}

function Header() {
  const { status, email, signOut } = useAuth();
  const { account } = useAccount();
  const signedIn = status === "signedIn";

  const navLink = "text-sm text-muted-foreground transition-colors hover:text-foreground";

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
        <Link
          to="/"
          className="flex items-center gap-2 text-lg font-semibold tracking-tight"
        >
          <span className="flex size-7 items-center justify-center rounded-md bg-foreground text-background">
            <PhoneCall className="size-4" aria-hidden="true" />
          </span>
          CallPilot
        </Link>

        {signedIn ? (
          <nav className="flex items-center gap-5">
            <Link to="/" className={navLink}>
              Tasks
            </Link>
            <Link to="/schedules" className={navLink}>
              Schedules
            </Link>
            {account && <QuotaChip />}
            <Link to="/profile" className={navLink}>
              Profile
            </Link>
            <Link to="/billing" className={navLink}>
              Billing
            </Link>
            <Button asChild size="sm">
              <Link to="/new">New task</Link>
            </Button>
            <button onClick={signOut} className={navLink} title={email ?? undefined}>
              Sign out
            </button>
          </nav>
        ) : (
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
        )}
      </div>
    </header>
  );
}

function QuotaChip() {
  const { account } = useAccount();
  if (!account) return null;
  if (account.comped) {
    return (
      <span className="rounded-full border border-border bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
        Unlimited
      </span>
    );
  }
  const mins = account.minutesRemaining ?? 0;
  const out = mins === 0;
  return (
    <Link
      to="/billing"
      className={cn(
        "rounded-full border px-2.5 py-0.5 text-xs font-medium tabular-nums transition-colors",
        out
          ? "border-destructive/30 bg-destructive/10 text-destructive"
          : "border-border bg-secondary text-secondary-foreground hover:bg-secondary/70",
      )}
    >
      {mins} min{mins === 1 ? "" : "s"} left
    </Link>
  );
}
