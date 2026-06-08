import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import PricingGrid from "../components/PricingGrid";

export default function Pricing() {
  const { status } = useAuth();

  return (
    <div className="space-y-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold tracking-tight">Pricing</h1>
        <p className="mt-2 text-stone-600">
          Subscribe for a monthly bundle of call minutes. Calls draw from your balance by the minute.
        </p>
      </div>

      <PricingGrid showActions={false} />

      {status !== "signedIn" && (
        <div className="text-center">
          <Link
            to="/signup"
            className="inline-block rounded-lg bg-emerald-600 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Sign up to subscribe
          </Link>
          <p className="mt-3 text-xs text-stone-400">
            Already have an account?{" "}
            <Link to="/login" className="text-emerald-700 hover:underline">
              Log in
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}
