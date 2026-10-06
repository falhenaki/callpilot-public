/**
 * English message catalogue — the source of truth for every user-facing string
 * in the SPA. Keys are flat and dot-namespaced by surface (`landing.*`,
 * `newTask.*`, …). Values interpolate `{{name}}` placeholders; a `count`
 * variable also selects a plural form via `key_<Intl.PluralRules category>`
 * (see `t()` in ./context.tsx), with this base key as the `other` form.
 *
 * Adding a key here makes it required in every other catalogue — `ar.ts` is
 * typed as `Messages`, so a missing translation is a compile error.
 */
export const en = {
  // ── Brand & chrome ──────────────────────────────────────────────────────
  "app.title": "CallPilot — AI phone calls on your behalf",
  "app.brand": "CallPilot",
  "app.loading": "Loading…",
  "app.error": "Something went wrong.",
  "app.reload": "Reload",
  "api.timeout": "The request timed out. Please try again.",

  "locale.en": "English",
  "locale.ar": "العربية",
  "locale.switchTo": "Switch to {{language}}",

  "nav.tasks": "Tasks",
  "nav.schedules": "Schedules",
  "nav.billing": "Billing",
  "nav.connect": "Connect AI",
  "nav.profile": "Profile",
  "nav.newTask": "New task",
  "nav.new": "New",
  "nav.signOut": "Sign out",
  "nav.menu": "Menu",
  "nav.closeMenu": "Close menu",
  "nav.company": "Company",
  "nav.blog": "Blog",
  "nav.pricing": "Pricing",
  "nav.login": "Log in",
  "nav.signup": "Sign up",

  "meter.minutes": "Minutes",
  "meter.unlimited": "Unlimited",
  "meter.none": "No minutes yet",
  "meter.startTrial": "Start your free trial →",
  "meter.left": "Minutes left",
  "meter.usage": "{{left}} / {{total}} min",

  // ── Footer & newsletter ─────────────────────────────────────────────────
  "footer.tagline":
    "The AI that makes the calls you keep putting off. Hand off a quote, a booking, a price to talk down — and just decide.",
  "footer.newsletter": "Get the occasional dispatch",
  "footer.col.product": "Product",
  "footer.col.company": "Company",
  "footer.col.resources": "Resources",
  "footer.col.legal": "Legal",
  "footer.link.how": "How it works",
  "footer.link.pricing": "Pricing",
  "footer.link.callers": "Meet the callers",
  "footer.link.start": "Start a call",
  "footer.link.about": "About",
  "footer.link.blog": "Blog",
  "footer.link.careers": "Careers",
  "footer.link.contact": "Contact",
  "footer.link.trust": "Trust & Safety",
  "footer.link.playbook": "Negotiation playbook",
  "footer.link.privacy": "Privacy",
  "footer.link.terms": "Terms",
  "footer.copyright": "© {{year}} CallPilot, Inc. All rights reserved.",
  "footer.built": "Built for the calls you’d rather not make.",

  "newsletter.done": "You’re on the list — watch your inbox.",
  "newsletter.emailLabel": "Email address",
  "newsletter.placeholder": "you@example.com",
  "newsletter.subscribe": "Subscribe",

  // ── Shared data: languages, voices, callers, plans, statuses ────────────
  "languages.en": "English",
  "languages.ar": "Arabic",

  "voices.brian.label": "Brian",
  "voices.brian.note": "English, natural male — default",
  "voices.sara.label": "Sara",
  "voices.sara.note": "Saudi Arabic, female",
  "voices.default": "Default voice",

  "callers.brian.language": "English",
  "callers.brian.tagline": "Calm, friendly, hard to fluster",
  "callers.brian.bio":
    "Brian handles your English-language calls — quotes, bookings, and the back-and-forth of talking a price down. Warm and unhurried, he keeps to your goal and never oversteps it.",
  "callers.brian.strengths": ["Price negotiation", "Appointment booking", "Patient on hold"],
  "callers.sara.language": "Saudi Arabic",
  "callers.sara.tagline": "Fluent, polite, precise",
  "callers.sara.bio":
    "Sara takes your Arabic-language calls in a natural Saudi dialect. She’s polished and respectful, gathers exactly what you asked for, and reports it back in plain language.",
  "callers.sara.strengths": ["Native Saudi dialect", "Confirming details", "Polite persistence"],
  "callers.hear": "Hear {{name}}’s voice",
  "callers.avatarAlt": "{{name}}, the {{language}} CallPilot agent",
  "callers.playing": "Playing…",
  "callers.tapToHear": "Tap to hear",

  "status.planning": "Planning",
  "status.ready": "Ready to call",
  "status.pending": "Pending",
  "status.queued": "Queued",
  "status.calling": "On the phone",
  "status.generating_report": "Writing report",
  "status.completed": "Completed",
  "status.failed": "Failed",

  "tier.none": "No plan",
  "tier.trial": "Trial",
  "tier.starter": "Starter",
  "tier.pro": "Pro",
  "tier.scale": "Scale",
  "tier.comped": "Comped (unlimited)",

  "plans.period": "/mo",
  "plans.starter.name": "Starter",
  "plans.starter.minutes": "60 minutes / month",
  "plans.starter.blurb": "For the errands you’d rather hand off than make yourself.",
  "plans.starter.trial": "Free trial",
  "plans.starter.features": [
    "Side-by-side call reports",
    "Call recordings & transcripts",
    "Negotiation on every call",
    "Per-task minute budgets",
  ],
  "plans.pro.name": "Pro",
  "plans.pro.minutes": "180 minutes / month",
  "plans.pro.valueNote": "3× the minutes of Starter",
  "plans.pro.blurb": "Shop around in bulk — quotes, bookings, and price checks.",
  "plans.pro.features": [
    "Everything in Starter",
    "Call up to 5 numbers with one prompt",
    "Scheduled & recurring calls",
  ],
  "plans.scale.name": "Scale",
  "plans.scale.minutes": "800 minutes / month",
  "plans.scale.valueNote": "Over 4× the minutes of Pro",
  "plans.scale.blurb": "High-volume outreach for power users and small teams.",
  "plans.scale.features": ["Everything in Pro", "Call up to 10 numbers at once"],

  "grid.mostPopular": "Most popular",
  "grid.free": "Free",
  "grid.toStart": "to start",
  "grid.freeCalls": "{{count}} free calls to start",
  "grid.freeCalls_one": "{{count}} free call to start",
  "grid.currentPlan": "Current plan",
  "grid.redirecting": "Redirecting…",
  "grid.startFree": "Start free",
  "grid.choosePlan": "Choose plan",
  "grid.trialFinePrint":
    "{{count}} free calls, then {{price}}{{period}} charged after your 7-day trial. Cancel anytime before then.",
  "grid.enterprise": "Enterprise",
  "grid.enterprise.price": "Custom",
  "grid.enterprise.minutes": "Built around your volume",
  "grid.enterprise.blurb":
    "Dedicated numbers, volume pricing, and onboarding for teams that live on the phone.",
  "grid.enterprise.features": [
    "Unlimited minutes",
    "Volume pricing & invoicing",
    "Onboarding for your team",
  ],
  "grid.enterprise.cta": "Request a quote",
  "grid.footnote":
    "Every call can get quotes, book, and negotiate prices — on any plan, including your {{free}} free calls. Calls bill by the minute with a {{min}}-minute minimum; unused minutes don’t roll over.",

  // ── Landing ─────────────────────────────────────────────────────────────
  "landing.badge": "Your first 2 calls are on us",
  "landing.h1.lead": "The AI that makes",
  "landing.h1.highlight": "the calls",
  "landing.h1.tail": "you dread.",
  "landing.sub":
    "Hand off a quote, a booking, a price you want talked down. CallPilot’s voice agent dials the businesses, negotiates, and reports back — so you just decide.",
  "landing.input.label": "Describe the call you want handled",
  "landing.input.placeholder": "e.g., Book a dentist appointment, Get 3 insurance quotes",
  "landing.cta": "Place this call",
  "landing.finePrint": "Start typing — no signup yet. 2 calls free, then $19/mo after 7 days · ",
  "landing.finePrint.link": "see pricing",
  "landing.stat.parallel": "calls in parallel",
  "landing.stat.bestQuote": "best quote found",
  "landing.stat.hold": "minutes on hold — for you",
  "landing.stat.bestQuoteValue": "$1,250",

  "landing.marquee.title": "The calls people hand off",
  "landing.useCases": [
    "Negotiating a car quote",
    "Booking a dentist appointment",
    "Confirming a hangout with a friend",
    "Chasing down a refund",
    "Checking restaurant availability",
    "Getting three insurance quotes",
    "Rescheduling a delivery",
    "Asking if it’s in stock",
    "Finding the cheapest tow truck",
  ],

  "landing.deck.kicker": "Mission deck",
  "landing.deck.title": "Watch the work happen — not a spinner",
  "landing.deck.body":
    "Every call runs on a live deck: who’s being dialed, what’s been said, and a side-by-side comparison with the reasoning behind the pick. No black box.",
  "landing.deck.alt":
    "The CallPilot mission deck: a live activity timeline, an in-progress call waveform, and a side-by-side price comparison with one option highlighted.",
  "landing.deck.f1.k": "Live timeline",
  "landing.deck.f1.v": "See each call start, connect, ask, and wrap — in real time.",
  "landing.deck.f2.k": "Named progress",
  "landing.deck.f2.v": "“Calling 3 plumbers · comparing 4 quotes,” never a silent wait.",
  "landing.deck.f3.k": "The why",
  "landing.deck.f3.v": "Not just the winner — what it weighed and the tradeoffs it made.",

  "landing.callers.kicker": "Meet the callers",
  "landing.callers.title": "Pick the voice that dials for you",
  "landing.callers.body":
    "Real-sounding AI agents that stick to your goal and report back. More voices and languages are on the way.",
  "landing.callers.cta": "Meet the team behind the calls",

  "landing.how.kicker": "How it works",
  "landing.how.title": "From a sentence to an answer",
  "landing.how.body": "Three steps, and the phone never touches your hand.",
  "landing.step1.title": "Describe the task",
  "landing.step1.body":
    "Tell CallPilot what you need in plain language. It asks a couple of quick questions to nail down the details.",
  "landing.step2.title": "The agent makes the calls",
  "landing.step2.body":
    "An AI voice agent dials each business, asks your questions, gathers prices and availability — and even haggles.",
  "landing.step3.title": "You get a report",
  "landing.step3.body":
    "A side-by-side comparison and a clear recommendation land in your inbox. You just decide. No phone tag.",

  "landing.trust.kicker": "Guardrails",
  "landing.trust.title": "Hand off a call, without handing over control",
  "landing.trust.body": "It’s your name on the line. The agent plays by rules that keep it that way.",
  "landing.trust1.title": "You stay in control",
  "landing.trust1.body": "You set the goal; the agent sticks to it. Nothing happens that you didn’t ask for.",
  "landing.trust2.title": "It won’t spend your money",
  "landing.trust2.body":
    "The agent never agrees to a payment, deposit, or contract on your behalf. Holding a free booking is as far as it goes.",
  "landing.trust3.title": "Read every word",
  "landing.trust3.body":
    "Each call comes back with a full transcript and a plain-English summary — you see exactly what was said.",
  "landing.trust4.title": "Honest by design",
  "landing.trust4.body":
    "No shady impersonation. Where the law requires it, the agent tells people it’s an AI calling for you.",

  "landing.pricing.kicker": "Pricing",
  "landing.pricing.title": "Pay for minutes, not headaches",
  "landing.pricing.body":
    "Subscribe to a monthly bundle of call minutes. The agent dials; you just decide.",

  "landing.final.title": "Stop dreading the phone.",
  "landing.final.body": "Let CallPilot handle the calls while you get on with your day.",
  "landing.final.cta": "Create your account",

  // ── Pricing ─────────────────────────────────────────────────────────────
  "pricing.kicker": "Pricing",
  "pricing.title": "Two calls free, then pay by the minute",
  "pricing.body":
    "Every new account gets 2 free calls to try it. After that, each plan is a monthly bundle of call minutes — billed by the minute, with a per-task budget so a call-around never runs away.",
  "pricing.haveAccount": "Already have an account?",
  "pricing.login": "Log in",
  "pricing.faq.kicker": "FAQ",
  "pricing.faq.title": "Common questions",
  "pricing.faq1.q": "How do the free calls work?",
  "pricing.faq1.a":
    "Your first 2 calls (about 10 minutes of talk time) are free. You add a card to start a 7-day trial — on day 7 your card is charged $19/mo and you get the full 60-minute Starter bundle. Cancel anytime before day 7 and you won’t be charged.",
  "pricing.faq2.q": "How does billing work?",
  "pricing.faq2.a":
    "Each plan includes a monthly bundle of call minutes. Calls bill by the minute with a 2-minute minimum per call, so a 40-second call counts as 2 minutes. Unused minutes don’t roll over.",
  "pricing.faq3.q": "Can I cap what a task spends?",
  "pricing.faq3.a":
    "Yes — set a per-task minute budget when you start a call-around, and the agent stops once it’s used, then reports what it got. No surprise burn.",
  "pricing.faq4.q": "What happens when I run out of minutes?",
  "pricing.faq4.a":
    "Calls pause until your next cycle, or you can upgrade your plan at any time and pick up right where you left off.",
  "pricing.faq5.q": "Can the agent really negotiate?",
  "pricing.faq5.a":
    "Yes — tell it your target price and it’ll make the case on the call, then report back what it landed.",

  // ── New task (intake) ───────────────────────────────────────────────────
  "newTask.kicker": "Call intake",
  "newTask.title": "New task",
  "newTask.startOver": "↺ Start over",
  "newTask.step1": "Describe your task",
  "newTask.step2": "Review & confirm",
  "newTask.typing": "Assistant is typing",
  "newTask.retry": "Retry",
  "newTask.genericError": "Something went wrong",

  "newTask.mode.reply": "How would you like to plan this call?",
  "newTask.mode.thorough": "Thorough — ask all the details so the call succeeds on the first try",
  "newTask.mode.quick": "Best effort — keep it quick, I can adjust if needed",
  "newTask.first.reply":
    "Hi! I'm your CallPilot assistant — I can call a business or a person for you. What would you like handled?",
  "newTask.first.opt1": "Get price quotes",
  "newTask.first.opt2": "Book an appointment",
  "newTask.first.opt3": "Check availability",
  "newTask.first.opt4": "Negotiate a deal",
  "newTask.first.opt5": "Pass along a message",
  "newTask.fallbackReply": "Sorry, I didn't quite catch that — could you say it another way?",

  "newTask.continueWith": "Continue with {{count}} selected",
  "newTask.answerLabel": "Your answer",
  "newTask.answerPlaceholder": "Type your answer…",
  "newTask.answerOrPlaceholder": "Or type your own answer…",
  "newTask.send": "Send",

  "newTask.ready": "Ready to go",
  "newTask.multi.proBefore": "Calling several numbers with one prompt is a",
  "newTask.multi.pro": "Pro",
  "newTask.multi.proFeature": "feature. We’ll call",
  "newTask.multi.now": "now —",
  "newTask.multi.upgradePro": "upgrade to Pro",
  "newTask.multi.toCallAll": "to call all {{count}} at once.",
  "newTask.multi.capBefore": "Your plan calls up to",
  "newTask.multi.capAfter": "numbers per task — we’ll call the first {{max}} of {{total}}.",
  "newTask.multi.upgrade": "Upgrade",
  "newTask.multi.toCallMore": "to call more.",

  "newTask.language": "Call language",
  "newTask.voice.legend": "Assistant voice",
  "newTask.voice.hint": "Pick a voice to hear a quick greeting.",
  "newTask.style.legend": "Call style",
  "newTask.optional": "(optional)",
  "newTask.style.hint":
    "Shape the agent’s personality. These affect tone only — the safety limits always hold.",
  "newTask.style.witty": "Witty",
  "newTask.style.witty.note": "Light humor and good-natured teasing",
  "newTask.style.flirty": "Flirty",
  "newTask.style.flirty.note": "Charming and warm with playful banter — always tasteful",
  "newTask.style.persistent": "Persistent",
  "newTask.style.persistent.note": "Treats a “no” as “not yet” and keeps finding new angles",
  "newTask.style.improvise": "Improvise",
  "newTask.style.improvise.note": "May invent low-stakes details to keep things flowing",

  "newTask.context.label": "Anything the assistant should know?",
  "newTask.context.placeholder": "Account #, reference info, talking points the agent can use…",

  "newTask.when": "When?",
  "newTask.when.now": "Call now",
  "newTask.when.later": "Schedule",
  "newTask.when.repeat": "Repeat",
  "newTask.when.proLock": "Scheduling is a Pro feature",
  "newTask.when.proBadge": "Pro",
  "newTask.when.proNoteBefore": "Scheduling & recurring calls are a",
  "newTask.when.proNoteAfter": "feature —",
  "newTask.when.seePlans": "see plans",
  "newTask.when.pickDateTime": "Pick a date and time",

  "newTask.cron.daily": "Every day · 9 AM",
  "newTask.cron.weekdays": "Weekdays · 9 AM",
  "newTask.cron.mondays": "Every Monday · 9 AM",
  "newTask.cron.hourly": "Every hour",
  "newTask.cron.monthly": "1st of month · 9 AM",
  "newTask.cron.label": "Cron expression",
  "newTask.cron.hint": "Cron expression (min hour day month weekday), evaluated in your timezone.",
  "newTask.cron.required": "Enter a cron expression",
  "newTask.cron.remember": "Let the agent reference what happened on previous calls",

  "newTask.budget.label": "Spend limit for this task",
  "newTask.budget.unit": "(minutes)",
  "newTask.budget.hint":
    "The agent stops once it’s spent this many minutes — up to ~{{count}} calls. Each call counts at least {{min}} minutes.",
  "newTask.budget.hint_one":
    "The agent stops once it’s spent this many minutes — up to ~{{count}} call. Each call counts at least {{min}} minutes.",
  "newTask.willPlace":
    "This will place {{count}} calls, drawing from your monthly minutes. Calls automatically end when the task budget or your balance runs out.",
  "newTask.willPlace_one":
    "This will place {{count}} call, drawing from your monthly minutes. Calls automatically end when the task budget or your balance runs out.",
  "newTask.goBilling": "Go to Billing →",
  "newTask.eu":
    "EU/EEA number detected — the agent will disclose it’s an AI on the call, as required by the EU AI Act. This is enforced and can’t be turned off.",

  "newTask.working": "Working…",
  "newTask.confirmNow": "Confirm & make the calls",
  "newTask.confirmLater": "Schedule the call",
  "newTask.confirmRepeat": "Create recurring schedule",
  "newTask.createError": "Could not create",

  "newTask.reg.title": "Last step — confirm it’s you",
  "newTask.reg.body":
    "We just need this to call on your behalf and send you the report. Your first 2 calls are free.",
  "newTask.reg.name": "Your name",
  "newTask.reg.email": "Email",
  "newTask.reg.password": "Create a password",
  "newTask.reg.passwordLabel": "Password",
  "newTask.reg.creating": "Creating…",
  "newTask.reg.submit": "Create account & place the calls",
  "newTask.reg.submit_one": "Create account & place the call",
  "newTask.reg.passwordHint": "8+ characters, with upper, lower, and a number.",
  "newTask.reg.nameRequired": "Please enter your name",
  "newTask.reg.accountError": "Could not create your account",
  "newTask.reg.codeSent": "Enter the code we emailed to {{email}}.",
  "newTask.reg.code": "Verification code",
  "newTask.reg.placing": "Placing your call…",
  "newTask.reg.verify": "Verify & place the call",
  "newTask.reg.resend": "Resend code",
  "newTask.reg.verifyError": "Could not verify the code",

  "newTask.brief.title": "Task brief",
  "newTask.brief.hint": "Fills in as you answer.",
  "newTask.brief.goal": "Goal",
  "newTask.brief.filling": "Filling in as you answer…",
  "newTask.brief.calling": "Calling ({{count}})",
  "newTask.brief.chips": "Voice · Language · When",
  "newTask.brief.budgetChip": "{{count}} min budget",
  "newTask.brief.whenNow": "Call now",
  "newTask.brief.whenLater": "Scheduled",
  "newTask.brief.whenRepeat": "Recurring",

  // ── Task list ───────────────────────────────────────────────────────────
  "taskList.kicker": "Mission deck",
  "taskList.title": "Tasks",
  "taskList.filter.all": "all",
  "taskList.filter.active": "active",
  "taskList.filter.done": "done",
  "taskList.watch": "Watch",
  "taskList.emptyTitle": "Hand off your first call",
  "taskList.emptyBody":
    "Describe what you need — quotes, a booking, a price you want talked down — and the agent makes the calls for you.",
  "taskList.emptyCta": "Create a task",
  "taskList.nothingActive": "Nothing active yet.",
  "taskList.nothingDone": "Nothing completed yet.",

  // ── Task detail ─────────────────────────────────────────────────────────
  "taskDetail.back": "Tasks",
  "taskDetail.kicker": "Mission",
  "taskDetail.placing":
    "On it — placing your calls. This runs in the background; your report lands here when the calls wrap up.",
  "taskDetail.writing": "All calls finished. Comparing the results and writing your report…",
  "taskDetail.recommendation": "Recommendation",
  "taskDetail.best": "Best",
  "taskDetail.fullReport": "Full report",
  "taskDetail.planAndQuestions": "Call plan & questions",
  "taskDetail.plan": "Call plan",
  "taskDetail.calls": "Calls ({{count}})",
  "taskDetail.noRecording": "No recording",
  "taskDetail.loadingAudio": "Loading…",
  "taskDetail.listen": "▶ Listen",
  "taskDetail.hideTranscript": "Hide transcript",
  "taskDetail.transcript": "Transcript",
  "taskDetail.audioError": "Couldn’t load the recording",
  "taskDetail.agent": "Agent",
  "taskDetail.liveTranscript": "Live transcript",
  "taskDetail.onTheCall": "On the call — transcript appears moments after it ends.",
  "taskDetail.hangingUp": "Hanging up…",
  "taskDetail.cancelCall": "Cancel call",
  "taskDetail.queued": "Queued — waiting for a free line. It will be dialed automatically.",
  "taskDetail.removeFromQueue": "Remove from queue",
  "taskDetail.cancelUnsupported":
    "This call is on the SIP trunk and can't be ended early — it will stop on its own at the 10-minute cap.",
  "taskDetail.seconds": "{{count}}s",

  // ── Schedules ───────────────────────────────────────────────────────────
  "schedules.kicker": "Recurring & queued",
  "schedules.title": "Scheduled calls",
  "schedules.emptyBefore": "No scheduled calls. When creating a task, choose",
  "schedules.emptyOr": "or",
  "schedules.emptyAfter": "to set one up.",
  "schedules.repeats": "Repeats ·",
  "schedules.remembers": " · remembers previous calls",
  "schedules.oneTime": "One-time",
  "schedules.next": "Next:",
  "schedules.recipients": "{{count}} recipients",
  "schedules.recipients_one": "{{count}} recipient",
  "schedules.cancel": "Cancel",

  // ── Billing ─────────────────────────────────────────────────────────────
  "billing.kicker": "Account",
  "billing.title": "Plan & billing",
  "billing.body": "Pick a plan to keep CallPilot handling your calls.",
  "billing.resuming": "Payment confirmed — placing your call…",
  "billing.cancelled": "Checkout cancelled — no changes were made.",
  "billing.freeTrial": "Free trial",
  "billing.currentPlan": "Current plan",
  "billing.twoFreeCalls": "2 free calls",
  "billing.manage": "Manage subscription",
  "billing.unlimited": "Unlimited minutes.",
  "billing.usedFree": "{{used}} of {{total}} min used (free)",
  "billing.usedPeriod": "{{used}} of {{total}} min used this period",
  "billing.remaining": "{{count}} min left",
  "billing.renews": "Renews {{date}}.",
  "billing.outOfMinutes": "You’re out of minutes — pick a plan below to keep your calls going.",
  "billing.enjoying": "Enjoying it? Pick a plan below before your free minutes run out.",
  "billing.low": "Running low — upgrade below to avoid pausing your calls.",
  "billing.plans": "Plans",
  "billing.changePlan": "Change your plan",
  "billing.choosePlan": "Choose your plan",
  "billing.reassure1": "Cancel anytime — no contract",
  "billing.reassure2": "Switch or downgrade whenever",
  "billing.reassure3": "Negotiation included on every plan",
  "billing.promoLabel": "Promo or access code",
  "billing.promoPlaceholder": "Promo / access code",
  "billing.apply": "Apply",
  "billing.havePromo": "Have a promo or access code?",
  "billing.promoComped": "Code applied — your account is comped. 🎉",
  "billing.promoMinutes": "Code applied — {{count}} trial minutes added. 🎉",
  "billing.promoError": "Could not redeem code",
  "billing.checkoutError": "Could not start checkout",
  "billing.portalError": "Could not open billing portal",

  // ── Profile ─────────────────────────────────────────────────────────────
  "profile.kicker": "Account settings",
  "profile.title": "Your profile",
  "profile.body":
    "The assistant uses these on calls — e.g. to book a reservation under your name or give a callback number when a business asks. Without them, it can't finish bookings that need a name.",
  "profile.name": "Your name",
  "profile.namePlaceholder": "e.g. Alex Rivera",
  "profile.nameHint": "Used to hold reservations and appointments.",
  "profile.callback": "Callback number",
  "profile.callbackHint": "International format. Given out only if a business asks how to reach you.",
  "profile.knowledge": "Knowledge / context",
  "profile.knowledgePlaceholder":
    "Reference info the assistant should have on every call — e.g. policy numbers, your address, preferences, recurring talking points.",
  "profile.knowledgeHint": "Applied to every call. For one-off facts, add context on the task instead.",
  "profile.saved": "Saved.",
  "profile.saving": "Saving…",
  "profile.save": "Save profile",
  "profile.saveError": "Could not save",

  // ── Login ───────────────────────────────────────────────────────────────
  "login.kicker": "Mission control",
  "login.title": "Welcome back",
  "login.body": "Pick up right where you left off.",
  "login.email": "Email",
  "login.password": "Password",
  "login.signingIn": "Signing in…",
  "login.signIn": "Sign in",
  "login.error": "Could not sign in",
  "login.confirmTitle": "Confirm your email first",
  "login.confirmBody":
    "We sent a confirmation code to {{email}}. Check your email and confirm your account to sign in.",
  "login.enterCode": "Enter confirmation code",
  "login.backToSignIn": "Back to sign in",
  "login.newHere": "New here?",
  "login.createAccount": "Create an account — 2 calls free",

  // ── Signup ──────────────────────────────────────────────────────────────
  "signup.freeToStart": "Free to start",
  "signup.h1.lead": "Your first 2 calls are",
  "signup.h1.highlight": "on us.",
  "signup.body":
    "Hand off a call you’ve been dreading and get the answer back. Add a card, get your first two calls free, and you’re only charged if you keep going.",
  "signup.benefits": [
    "2 calls free, then $19/mo charged after a 7-day trial — cancel anytime",
    "The agent asks, negotiates, books, and reports back",
    "Set it up in under a minute",
  ],
  "signup.quote":
    "“It talked my internet bill down by $240 and booked my dentist — I didn’t pick up the phone once.”",
  "signup.quoteCaption": "What CallPilot does on a single call.",
  "signup.step1": "Create account",
  "signup.step2": "Verify email",
  "signup.step3": "Start calling",
  "signup.formTitle": "Create your free account",
  "signup.name": "Your name",
  "signup.nameHint": "So the agent can say who it’s calling on behalf of.",
  "signup.email": "Email",
  "signup.password": "Password",
  "signup.passwordHint": "At least 8 characters, with upper, lower, and a number.",
  "signup.creating": "Creating…",
  "signup.claim": "Claim my 2 free calls",
  "signup.reassure": "2 calls free · card charged after 7 days · cancel anytime.",
  "signup.nameRequired": "Please enter your name",
  "signup.signUpError": "Could not sign up",
  "signup.confirmTitle": "You’re one step from your free calls",
  "signup.confirmBody": "We sent a confirmation code to {{email}}.",
  "signup.code": "Confirmation code",
  "signup.verifying": "Verifying…",
  "signup.verify": "Verify & start calling",
  "signup.resend": "Resend code",
  "signup.confirmError": "Could not confirm",
  "signup.existsTitle": "Account already exists",
  "signup.existsBody": "We found an account for {{email}}. Did you already sign up?",
  "signup.sending": "Sending…",
  "signup.resendVerification": "Resend verification code",
  "signup.resendError": "Could not resend code",
  "signup.tryLogin": "Try logging in instead",
  "signup.haveAccount": "Already have an account?",
  "signup.login": "Log in",

  // ── Company ─────────────────────────────────────────────────────────────
  "company.kicker": "Our story",
  "company.h1.lead": "We’re building the company that makes",
  "company.h1.highlight": "the calls you dread",
  "company.h1.tail": ".",
  "company.body":
    "CallPilot started with a list of calls we kept putting off. Today an AI voice agent makes them for thousands of people — gathering quotes, booking appointments, and talking prices down, then reporting back so you just decide.",
  "company.stat1": "free calls to start",
  "company.stat2": "calls placed in parallel",
  "company.stat3": "languages, more coming",
  "company.stat4": "minutes you spend on hold",
  "company.values.kicker": "What we believe",
  "company.values.title": "Principles we won’t trade away",
  "company.value1.title": "Trust is the product",
  "company.value1.body":
    "An agent that calls real people only works if everyone is treated well. Honesty and guardrails aren’t features bolted on — they’re the foundation.",
  "company.value2.title": "Remove the dread, not the control",
  "company.value2.body":
    "We take the friction off your plate while keeping you in charge of the goal. You decide; we dial.",
  "company.value3.title": "Finish the job",
  "company.value3.body":
    "Not a transcript to re-read or a spinner to watch — a clear answer and a recommendation you can act on.",
  "company.callers.kicker": "Meet the callers",
  "company.callers.title": "The voices on the line",
  "company.callers.body":
    "Real-sounding AI agents that dial on your behalf. You pick who calls; they stick to your goal and report back.",
  "company.careers.kicker": "Careers",
  "company.careers.title": "Come build the friendliest agent on the phone",
  "company.careers.body":
    "We’re a small, senior team obsessed with voice, trust, and getting real answers for real people. If that’s your kind of problem, we’d love to talk — even if you don’t see a role listed.",
  "company.careers.remote": "Remote-first · async by default",
  "company.careers.cta": "See open roles",

  // ── Careers ─────────────────────────────────────────────────────────────
  "careers.kicker": "Careers",
  "careers.h1.lead": "Come build the friendliest agent",
  "careers.h1.highlight": "on the phone",
  "careers.body":
    "We're a small, senior team obsessed with voice, trust, and getting real answers for real people. If that's your kind of problem, we'd love to hear from you.",
  "careers.openRoles": "Open roles",
  "careers.openCount": "0 open",
  "careers.noneTitle": "No current positions available",
  "careers.noneBody":
    "We don't have any open roles right now — but we hire ahead of need. If you're exceptional at voice, machine learning, or product, introduce yourself and we'll keep you in mind for when we do.",
  "careers.cta": "Introduce yourself",
  "careers.how.kicker": "How we work",
  "careers.how.title": "What it's like here",
  "careers.how1.title": "Remote-first",
  "careers.how1.body":
    "Work from wherever you do your best thinking. We bias to async and write things down.",
  "careers.how2.title": "Small and senior",
  "careers.how2.body": "A tiny team where everyone owns real surface area. No layers, no busywork.",
  "careers.how3.title": "Obsessed with the call",
  "careers.how3.body":
    "Voice, trust, and getting real answers for real people — that's the whole job.",

  // ── Blog ────────────────────────────────────────────────────────────────
  "blog.kicker": "Dispatch",
  "blog.title": "Notes from the line",
  "blog.body":
    "How we think about calling on your behalf — the product, the playbooks, and the rules we call by.",
  "blog.read": "Read",
  "blog.readMinutes": "{{count}} min read",
  "blog.minutes": "{{count}} min",
  "blog.allPosts": "All posts",
  "blog.takeaways": "Key takeaways",
  "blog.newsletterTitle": "Get the next one in your inbox",
  "blog.newsletterBody":
    "Occasional notes on calling well, building CallPilot, and the calls worth handing off.",
  "blog.keepReading": "Keep reading",
  "blog.tryCta": "Try CallPilot free",

  // ── Connect AI ──────────────────────────────────────────────────────────
  "connect.kicker": "Integrations",
  "connect.title": "Connect your AI",
  "connect.body":
    "CallPilot speaks MCP, so Claude, ChatGPT and other AI assistants can place calls, follow their progress and read the reports for you. Add the connector once, sign in with your CallPilot account, and just ask your assistant to make the call. Your plan's limits apply exactly as they do here.",
  "connect.urlLabel": "Your MCP server URL",
  "connect.copy": "Copy to clipboard",
  "connect.claude.title": "Claude (claude.ai & desktop app)",
  "connect.claude.step1": "Open Settings → Connectors → Add custom connector.",
  "connect.claude.step2": "Paste the MCP server URL above and add it.",
  "connect.claude.step3":
    "A CallPilot sign-in window opens — log in with your usual email and password.",
  "connect.claude.step4before": "Ask Claude something like",
  "connect.claude.step4quote":
    "\"Call these three restaurants and ask about a table for 4 tonight.\"",
  "connect.code.title": "Claude Code",
  "connect.code.body": "Add the server, then authenticate from inside a session:",
  "connect.code.runBefore": "Run",
  "connect.code.runAfter": "in Claude Code and pick CallPilot to complete the sign-in.",
  "connect.chatgpt.title": "ChatGPT",
  "connect.chatgpt.step1":
    "Enable developer mode: Settings → Apps & Connectors → Advanced → Developer mode.",
  "connect.chatgpt.step2":
    "Choose Create (custom connector), paste the MCP server URL, and pick OAuth.",
  "connect.chatgpt.step3": "Sign in with your CallPilot account when prompted.",
  "connect.good.title": "Good to know",
  "connect.good.items": [
    "Calls made through an assistant use your plan's minutes, same as calls made here.",
    "Your assistant can create and cancel calls, read reports, and manage schedules — it can't change your billing.",
    "You can revoke access anytime by removing the connector in the assistant's settings.",
  ],

  // ── Legal ───────────────────────────────────────────────────────────────
  "legal.kicker": "Legal",
  "legal.privacy": "Privacy Policy",
  "legal.terms": "Terms of Service",
  "legal.updated": "Last updated {{date}}",
  "legal.updatedDate": "June 1, 2026",
  "legal.privacyBody": `CallPilot ("we", "us") makes phone calls on your behalf using an AI voice agent. This policy explains what we collect and why. It is a plain-language summary, not legal advice.

### What we collect

- **Account details** — your name, email, and the callback number you provide.
- **Task details** — what you ask the agent to do: the goal, your questions, and the businesses to call.
- **Call data** — recordings and transcripts of the calls the agent places for you, and the reports we generate from them.
- **Billing data** — handled by our payments provider (Stripe). We do not store your full card number.

### How we use it

We use your data to place calls, generate your reports, run your account, and improve the service. We do **not** sell your personal data.

### Disclosure on calls

Where the law requires it — for example in the EU and EEA under the AI Act — the agent discloses that it is an AI calling on your behalf. This is enforced on our servers.

### Your choices

You can access, export, or delete your account data by contacting us. Deleting your account removes your tasks, transcripts, and reports, subject to limited legal retention.

### Contact

Questions? Email privacy@callpilot.ai.`,
  "legal.termsBody": `These terms govern your use of CallPilot. By using the service, you agree to them.

### The service

CallPilot places phone calls on your behalf using an AI voice agent, gathers information toward a goal you set, and returns a report. You are responsible for the goals you set and for ensuring the calls you request are lawful.

### What the agent will and won’t do

- It pursues the goal you set and gathers the information you ask for.
- It will hold a free, cancellable booking where appropriate.
- It will **not** make payments, place deposits, sign contracts, or make legal commitments on your behalf.

### Acceptable use

Don’t use CallPilot to harass, deceive, or defraud anyone, to place calls that are illegal in the relevant jurisdiction, or to evade required AI disclosure. We may suspend accounts that do.

### Billing

Paid plans bill by the minute against a monthly bundle, with a per-call minimum. Free trial calls are included as described at signup. Unused minutes do not roll over. You can cancel anytime.

### Disclaimers

The service is provided "as is." The agent acts on the information you give it and on what businesses tell it; we can’t guarantee a business’s availability, pricing, or accuracy.

### Contact

Questions? Email legal@callpilot.ai.`,
} as const;
