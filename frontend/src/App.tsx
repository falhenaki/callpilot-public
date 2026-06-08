import { Link, Navigate, Route, Routes } from "react-router-dom";
import { useAccount } from "./account/AccountContext";
import { useAuth } from "./auth/AuthContext";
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
      <main className="mx-auto max-w-4xl px-4 py-8">
        {status === "loading" ? (
          <p className="text-stone-500">Loading…</p>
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

  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
        <Link to="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
            ☎
          </span>
          CallPilot
        </Link>

        {signedIn ? (
          <nav className="flex items-center gap-4 text-sm">
            <Link to="/" className="text-stone-600 hover:text-stone-900">
              Tasks
            </Link>
            <Link to="/schedules" className="text-stone-600 hover:text-stone-900">
              Schedules
            </Link>
            {account && <QuotaChip />}
            <Link to="/profile" className="text-stone-600 hover:text-stone-900">
              Profile
            </Link>
            <Link to="/billing" className="text-stone-600 hover:text-stone-900">
              Billing
            </Link>
            <Link
              to="/new"
              className="rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white hover:bg-emerald-700"
            >
              New task
            </Link>
            <button
              onClick={signOut}
              className="text-stone-400 hover:text-stone-700"
              title={email ?? undefined}
            >
              Sign out
            </button>
          </nav>
        ) : (
          <nav className="flex items-center gap-4 text-sm">
            <Link to="/pricing" className="text-stone-600 hover:text-stone-900">
              Pricing
            </Link>
            <Link to="/login" className="text-stone-600 hover:text-stone-900">
              Log in
            </Link>
            <Link
              to="/signup"
              className="rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white hover:bg-emerald-700"
            >
              Sign up
            </Link>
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
      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
        Unlimited
      </span>
    );
  }
  const mins = account.minutesRemaining ?? 0;
  const tone = mins === 0 ? "bg-red-100 text-red-700" : "bg-stone-100 text-stone-700";
  return (
    <Link to="/billing" className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}>
      {mins} min{mins === 1 ? "" : "s"} left
    </Link>
  );
}
