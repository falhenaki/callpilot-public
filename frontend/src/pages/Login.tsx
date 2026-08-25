import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Aurora } from "@/components/Aurora";
import { Button } from "@/components/ui/button";
import { isolate, useI18n } from "@/i18n";

export default function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setUnconfirmed(false);
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      navigate("/");
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : t("login.error");
      if (errMsg.includes("not confirmed") || errMsg.includes("UserNotConfirmed")) {
        setUnconfirmed(true);
        setError(null);
      } else {
        setError(errMsg);
      }
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-sm py-8">
      <div className="relative isolate overflow-hidden rounded-2xl border border-border/70 bg-card/50 p-7 shadow-xl backdrop-blur-sm">
        <Aurora className="-z-10" intensity="subtle" />
        <p className="telemetry text-primary">{t("login.kicker")}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">{t("login.title")}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{t("login.body")}</p>

        {unconfirmed ? (
          <div className="mt-7 space-y-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
            <p className="text-sm font-medium text-foreground">{t("login.confirmTitle")}</p>
            <p className="text-sm text-muted-foreground">{t("login.confirmBody", { email: isolate(email) })}</p>
            <div className="space-y-2">
              <Link
                to="/signup"
                className="block rounded-lg border border-border/70 bg-card/50 px-4 py-2 text-center text-sm font-medium transition-colors hover:bg-card"
              >
                {t("login.enterCode")}
              </Link>
              <button
                onClick={() => setUnconfirmed(false)}
                className="w-full text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                {t("login.backToSignIn")}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-7 space-y-4">
            <Field label={t("login.email")} type="email" value={email} onChange={setEmail} autoComplete="email" />
            <Field
              label={t("login.password")}
              type="password"
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
            />
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? t("login.signingIn") : t("login.signIn")}
            </Button>
          </form>
        )}
      </div>

      <p className="mt-5 text-center text-sm text-muted-foreground">
        {t("login.newHere")}{" "}
        <Link to="/signup" className="font-medium text-primary underline-offset-4 hover:underline">
          {t("login.createAccount")}
        </Link>
      </p>
    </div>
  );
}

export function Field({
  label,
  type,
  value,
  onChange,
  autoComplete,
  hint,
  autoFocus,
}: {
  label: string;
  type: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
  hint?: string;
  autoFocus?: boolean;
}) {
  return (
    <label className="block">
      <span className="telemetry text-muted-foreground">{label}</span>
      <input
        type={type}
        value={value}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        required
        spellCheck={type === "email" || type === "password" ? false : undefined}
        {...(type === "email" || type === "password" || type === "tel" ? { dir: "ltr" as const } : {})}
        className="mt-1.5 w-full rounded-xl border border-border/80 bg-card/60 px-4 py-2.5 text-sm text-foreground outline-none backdrop-blur-sm transition-colors placeholder:text-muted-foreground focus-visible:border-primary/60 focus-visible:ring-[3px] focus-visible:ring-primary/25"
      />
      {hint && <span className="mt-1.5 block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}
