import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import * as cognito from "../auth/cognito";
import { Field } from "./Login";

export default function Signup() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState<"register" | "confirm">("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const register = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await cognito.signUp(email.trim(), password);
      setStep("confirm");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign up");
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
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm");
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="text-2xl font-bold">{step === "register" ? "Create your account" : "Check your email"}</h1>

      {step === "register" ? (
        <form onSubmit={register} className="mt-6 space-y-4 rounded-xl border border-stone-200 bg-white p-6">
          <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
          <Field
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
          />
          <p className="text-xs text-stone-400">At least 8 characters, with upper, lower, and a number.</p>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {busy ? "Creating…" : "Sign up"}
          </button>
        </form>
      ) : (
        <form onSubmit={confirm} className="mt-6 space-y-4 rounded-xl border border-stone-200 bg-white p-6">
          <p className="text-sm text-stone-600">
            We sent a confirmation code to <span className="font-medium">{email}</span>.
          </p>
          <Field label="Confirmation code" type="text" value={code} onChange={setCode} />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {busy ? "Confirming…" : "Confirm & continue"}
          </button>
          <button
            type="button"
            onClick={() => cognito.resendCode(email.trim()).catch(() => {})}
            className="w-full text-xs text-stone-500 hover:text-stone-700"
          >
            Resend code
          </button>
        </form>
      )}

      <p className="mt-4 text-center text-sm text-stone-500">
        Already have an account?{" "}
        <Link to="/login" className="text-emerald-700 hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
