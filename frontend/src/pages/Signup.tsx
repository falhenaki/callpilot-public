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
import { isolate, useI18n } from "@/i18n";
import type { StringKey } from "@/i18n";
import { cn } from "@/lib/utils";

/** Progress rail labels, in order. */
const STEPS: StringKey[] = ["signup.step1", "signup.step2", "signup.step3"];

// Mirrors the Cognito user pool's password policy (infra/lib/callpilot-stack.ts) so
// a password that can never pass isn't sent over the network only to bounce back
// as an opaque 400 from Cognito's SignUp call.
function passwordPolicyError(pw: string): string | null {
  if (pw.length < 8) return "Password must be at least 8 characters";
  if (!/[a-z]/.test(pw)) return "Password must include a lowercase letter";
  if (!/[A-Z]/.test(pw)) return "Password must include an uppercase letter";
  if (!/[0-9]/.test(pw)) return "Password must include a number";
  return null;
}

export default function Signup() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const { t, tList, fmt } = useI18n();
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
      setError(t("signup.nameRequired"));
      return;
    }
    const pwError = passwordPolicyError(password);
    if (pwError) {
      setError(pwError);
      return;
    }
    setBusy(true);
    try {
      await cognito.signUp(email.trim(), password, name.trim());
      setStep("confirm");
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : t("signup.signUpError");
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
      setError(err instanceof Error ? err.message : t("signup.confirmError"));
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
          {t("signup.freeToStart")}
        </span>
        <h1 className="mt-5 text-balance text-4xl font-bold leading-[1.1] tracking-tight">
          {t("signup.h1.lead")} <span className="text-signal-gradient">{t("signup.h1.highlight")}</span>
        </h1>
        <p className="mt-4 text-pretty text-muted-foreground">{t("signup.body")}</p>

        <ul className="mt-6 space-y-3">
          {tList("signup.benefits").map((b) => (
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
          <blockquote className="mt-2 text-pretty text-sm text-foreground/90">{t("signup.quote")}</blockquote>
          <figcaption className="mt-1 text-xs text-muted-foreground">{t("signup.quoteCaption")}</figcaption>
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
                {i < activeStep ? <Check className="size-3" aria-hidden="true" /> : fmt.digits(i + 1)}
              </span>
              <span className={cn("hidden sm:inline", i === activeStep ? "font-medium text-foreground" : "text-muted-foreground")}>
                {t(s)}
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
            <h2 className="text-lg font-semibold tracking-tight">{t("signup.formTitle")}</h2>
            <Field
              label={t("signup.name")}
              type="text"
              value={name}
              onChange={setName}
              autoComplete="name"
              autoFocus
              hint={t("signup.nameHint")}
            />
            <Field
              label={t("signup.email")}
              type="email"
              value={email}
              onChange={setEmail}
              autoComplete="email"
            />
            <Field
              label={t("signup.password")}
              type="password"
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
              hint={t("signup.passwordHint")}
            />
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy} size="lg" className="w-full">
              {busy ? t("signup.creating") : t("signup.claim")}
              {!busy && <ArrowRight className="size-4 flip-rtl" aria-hidden="true" />}
            </Button>
            <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              {t("signup.reassure")}
            </p>
          </form>
        ) : step === "confirm" ? (
          <form
            onSubmit={confirm}
            className="mt-4 space-y-4 rounded-2xl border border-border/70 bg-card/50 p-6 shadow-lg backdrop-blur-sm"
          >
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <PhoneCall className="size-4 text-primary" aria-hidden="true" />
              {t("signup.confirmTitle")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("signup.confirmBody", { email: isolate(email) })}
            </p>
            <Field label={t("signup.code")} type="text" value={code} onChange={setCode} autoFocus />
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy} size="lg" className="w-full">
              {busy ? t("signup.verifying") : t("signup.verify")}
            </Button>
            <button
              type="button"
              onClick={() => cognito.resendCode(email.trim()).catch(() => {})}
              className="w-full text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              {t("signup.resend")}
            </button>
          </form>
        ) : (
          <div className="mt-4 space-y-4 rounded-2xl border border-border/70 bg-card/50 p-6 shadow-lg backdrop-blur-sm">
            <h2 className="text-lg font-semibold tracking-tight">{t("signup.existsTitle")}</h2>
            <p className="text-sm text-muted-foreground">
              {t("signup.existsBody", { email: isolate(email) })}
            </p>
            <div className="space-y-3">
              <Button
                onClick={() => {
                  setError(null);
                  setCode("");
                  cognito.resendCode(email.trim()).then(() => {
                    setStep("confirm");
                  }).catch((err) => {
                    setError(err instanceof Error ? err.message : t("signup.resendError"));
                  });
                }}
                disabled={busy}
                size="lg"
                className="w-full"
              >
                {busy ? t("signup.sending") : t("signup.resendVerification")}
              </Button>
              <Link
                to="/login"
                className="block text-center text-sm font-medium text-primary hover:underline"
              >
                {t("signup.tryLogin")}
              </Link>
            </div>
          </div>
        )}

        <p className="mt-4 text-center text-sm text-muted-foreground">
          {t("signup.haveAccount")}{" "}
          <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
            {t("signup.login")}
          </Link>
        </p>
      </section>
    </div>
  );
}
