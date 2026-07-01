import { useState } from "react";
import { ArrowRight, Check, PhoneCall, ShieldCheck, Star } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import * as cognito from "../auth/cognito";
import { api } from "../api";
import { hasDraft, takePlanIntent } from "../draft";
import { Field } from "./Login";
import { Aurora } from "@/components/Aurora";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const BENEFITS = [
  "2 calls free, then $19/mo charged after a 7-day trial — cancel anytime",
  "The agent asks, negotiates, books, and reports back",
  "Set it up in under a minute",
];

const STEPS = ["Create account", "Verify email", "Start calling"];

export default function Signup() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState<"register" | "confirm" | "exists">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const register = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Please enter your name");
      return;
    }
    setBusy(true);
    try {
      await cognito.signUp(email.trim(), password, name.trim());
      setStep("confirm");
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Could not sign up";
      if (errMsg.includes("already exists")) {
        setStep("exists");
      } else {
        setError(errMsg);
      }
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await cognito.confirmSignUp(email.trim(), code.trim());
      await signIn(email.trim(), password);
      // If they picked a plan first, go straight to Stripe Checkout for it.
      const plan = takePlanIntent();
      if (plan) {
        try {
          const { url } = await api.checkout(plan);
          window.location.href = url;
          return;
        } catch {
          /* fall through into the app */
        }
      }
      // If they described a call before signing up, drop them into it.
      navigate(hasDraft() ? "/new" : "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm");
      setBusy(false);
    }
  };

  const activeStep = step === "register" ? 0 : step === "confirm" ? 1 : 1;

  return (
    <div className="mx-auto grid max-w-4xl gap-10 py-8 lg:grid-cols-2 lg:items-center lg:gap-14">
      {/* Value rail — reciprocity, endowment, social proof, trust */}
      <section className="relative isolate order-2 overflow-hidden rounded-2xl border border-primary/25 bg-card/40 p-7 backdrop-blur-sm lg:order-1">
        <Aurora className="-z-10" intensity="subtle" />
        <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-foreground/90">
          <span className="size-1.5 rounded-full bg-primary shadow-[var(--glow-signal)]" aria-hidden="true" />
          Free to start
        </span>
        <h1 className="mt-5 text-balance text-4xl font-bold leading-[1.1] tracking-tight">
          Your first 2 calls are <span className="text-signal-gradient">on us.</span>
        </h1>
        <p className="mt-4 text-pretty text-muted-foreground">
          Hand off a call you’ve been dreading and get the answer back. Add a card, get your first two
          calls free, and you’re only charged if you keep going.
        </p>

        <ul className="mt-6 space-y-3">
          {BENEFITS.map((b) => (
            <li key={b} className="flex items-start gap-3 text-sm">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary">
                <Check className="size-3" aria-hidden="true" />
              </span>
              <span>{b}</span>
            </li>
          ))}
        </ul>

        <figure className="mt-8 rounded-xl border border-border/70 bg-card/50 p-4 backdrop-blur-sm">
          <div className="flex gap-0.5" aria-hidden="true">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} className="size-3.5 fill-primary text-primary" />
            ))}
          </div>
          <blockquote className="mt-2 text-pretty text-sm text-foreground/90">
            “It talked my internet bill down by $240 and booked my dentist — I didn’t pick up the
            phone once.”
          </blockquote>
          <figcaption className="mt-1 text-xs text-muted-foreground">
            What CallPilot does on a single call.
          </figcaption>
        </figure>
      </section>

      {/* Form — minimal friction + goal-gradient progress */}
      <section className="order-1 lg:order-2">
        <ol className="flex items-center gap-2 text-xs">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-2">
              <span
                aria-current={i === activeStep ? "step" : undefined}
                className={cn(
                  "flex size-5 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums transition-colors",
                  i < activeStep
                    ? "border border-primary/30 bg-primary/15 text-primary"
                    : i === activeStep
                      ? "bg-primary text-primary-foreground shadow-[var(--glow-signal)]"
                      : "border border-border/70 bg-secondary/40 text-muted-foreground",
                )}
              >
                {i < activeStep ? <Check className="size-3" aria-hidden="true" /> : i + 1}
              </span>
              <span className={cn("hidden sm:inline", i === activeStep ? "font-medium text-foreground" : "text-muted-foreground")}>
                {s}
              </span>
              {i < STEPS.length - 1 && <span aria-hidden="true" className="h-px w-4 bg-border" />}
            </li>
          ))}
        </ol>

        {step === "register" ? (
          <form
            onSubmit={register}
            className="mt-4 space-y-4 rounded-2xl border border-border/70 bg-card/50 p-6 shadow-lg backdrop-blur-sm"
          >
            <h2 className="text-lg font-semibold tracking-tight">Create your free account</h2>
            <Field
              label="Your name"
              type="text"
              value={name}
              onChange={setName}
              autoComplete="name"
              autoFocus
              hint="So the agent can say who it’s calling on behalf of."
            />
            <Field
              label="Email"
              type="email"
              value={email}
              onChange={setEmail}
              autoComplete="email"
            />
            <Field
              label="Password"
              type="password"
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
              hint="At least 8 characters, with upper, lower, and a number."
            />
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy} size="lg" className="w-full">
              {busy ? "Creating…" : "Claim my 2 free calls"}
              {!busy && <ArrowRight className="size-4" aria-hidden="true" />}
            </Button>
            <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              2 calls free · card charged after 7 days · cancel anytime.
            </p>
          </form>
        ) : step === "confirm" ? (
          <form
            onSubmit={confirm}
            className="mt-4 space-y-4 rounded-2xl border border-border/70 bg-card/50 p-6 shadow-lg backdrop-blur-sm"
          >
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <PhoneCall className="size-4 text-primary" aria-hidden="true" />
              You’re one step from your free calls
            </h2>
            <p className="text-sm text-muted-foreground">
              We sent a confirmation code to <span className="font-medium text-foreground">{email}</span>.
            </p>
            <Field label="Confirmation code" type="text" value={code} onChange={setCode} autoFocus />
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy} size="lg" className="w-full">
              {busy ? "Verifying…" : "Verify & start calling"}
            </Button>
            <button
              type="button"
              onClick={() => cognito.resendCode(email.trim()).catch(() => {})}
              className="w-full text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              Resend code
            </button>
          </form>
        ) : (
          <div className="mt-4 space-y-4 rounded-2xl border border-border/70 bg-card/50 p-6 shadow-lg backdrop-blur-sm">
            <h2 className="text-lg font-semibold tracking-tight">Account already exists</h2>
            <p className="text-sm text-muted-foreground">
              We found an account for <span className="font-medium text-foreground">{email}</span>.
              Did you already sign up?
            </p>
            <div className="space-y-3">
              <Button
                onClick={() => {
                  setError(null);
                  setCode("");
                  cognito.resendCode(email.trim()).then(() => {
                    setStep("confirm");
                  }).catch((err) => {
                    setError(err instanceof Error ? err.message : "Could not resend code");
                  });
                }}
                disabled={busy}
                size="lg"
                className="w-full"
              >
                {busy ? "Sending…" : "Resend verification code"}
              </Button>
              <Link
                to="/login"
                className="block text-center text-sm font-medium text-primary hover:underline"
              >
                Try logging in instead
              </Link>
            </div>
          </div>
        )}

        <p className="mt-4 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
            Log in
          </Link>
        </p>
      </section>
    </div>
  );
}
