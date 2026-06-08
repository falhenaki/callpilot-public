import { Link } from "react-router-dom";
import PricingGrid from "../components/PricingGrid";

const STEPS = [
  {
    icon: "💬",
    title: "Describe the task",
    body: "Tell CallPilot what you need in plain language. It asks a few quick questions to nail down the details.",
  },
  {
    icon: "📞",
    title: "The AI makes the calls",
    body: "An AI voice agent calls each business, asks your questions, gathers prices and availability, even haggles.",
  },
  {
    icon: "📊",
    title: "You get a report",
    body: "Get back a side-by-side comparison and a recommendation — so you just decide, no phone tag.",
  },
];

export default function Landing() {
  return (
    <div className="space-y-20">
      <section className="pt-8 text-center">
        <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-800">
          Your calls, handled.
        </span>
        <h1 className="mx-auto mt-5 max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
          Let an AI make the phone calls you keep putting off.
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-stone-600">
          Hand off a task — shopping for a quote, booking an appointment, negotiating a price — and
          CallPilot's AI voice agent calls the businesses for you, then reports back so you can decide.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link
            to="/signup"
            className="rounded-lg bg-emerald-600 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Get started free
          </Link>
          <Link
            to="/pricing"
            className="rounded-lg border border-stone-300 px-6 py-3 text-sm font-semibold text-stone-700 hover:border-stone-400"
          >
            See pricing
          </Link>
        </div>
        <p className="mt-3 text-xs text-stone-400">No download. Cancel anytime.</p>
      </section>

      <section>
        <h2 className="text-center text-sm font-semibold uppercase tracking-wide text-stone-500">
          How it works
        </h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <div key={s.title} className="rounded-2xl border border-stone-200 bg-white p-6">
              <div className="text-3xl">{s.icon}</div>
              <p className="mt-3 text-xs font-semibold text-emerald-700">STEP {i + 1}</p>
              <h3 className="mt-1 font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm text-stone-600">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="text-center">
          <h2 className="text-2xl font-bold tracking-tight">Simple, call-based pricing</h2>
          <p className="mt-2 text-sm text-stone-600">Subscribe for a monthly bundle of call minutes — the AI dials, you just decide.</p>
        </div>
        <div className="mt-8">
          <PricingGrid showActions={false} />
        </div>
      </section>

      <section className="rounded-2xl bg-emerald-600 px-8 py-12 text-center text-white">
        <h2 className="text-2xl font-bold">Stop dreading the phone.</h2>
        <p className="mx-auto mt-2 max-w-md text-emerald-50">
          Let CallPilot handle the calls while you get on with your day.
        </p>
        <Link
          to="/signup"
          className="mt-6 inline-block rounded-lg bg-white px-6 py-3 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
        >
          Create your account
        </Link>
      </section>
    </div>
  );
}
