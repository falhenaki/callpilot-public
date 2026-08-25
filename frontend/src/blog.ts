// Editorial content for the marketing blog. Static for now — swap for a CMS/API
// feed later without changing the Blog/BlogPost components (they read from here).
export type Post = {
  slug: string;
  title: string;
  excerpt: string;
  tag: "Company" | "Product" | "Playbook" | "Trust & Safety" | "Engineering";
  author: string;
  authorRole: string;
  date: string; // ISO (YYYY-MM-DD)
  readMinutes: number;
  takeaways: string[];
  body: string; // markdown (GFM)
  hero?: string; // optional hero image (in /brand/blog/)
  heroAlt?: string;
  region?: "Saudi Arabia"; // optional editorial badge
};

export const POSTS: Post[] = [
  {
    slug: "calling-in-saudi-arabia-why-the-phone-still-wins",
    title: "Why the phone still wins in Saudi Arabia",
    excerpt:
      "Saudi Arabia is one of the most connected countries on earth — and business still runs on a voice call and a WhatsApp message. That's not a lag. It's a preference, and it's worth understanding.",
    tag: "Company",
    author: "Fawaz",
    authorRole: "Founder & CEO",
    date: "2026-06-15",
    readMinutes: 9,
    region: "Saudi Arabia",
    hero: "/brand/blog/phone-still-wins.webp",
    heroAlt:
      "A cinematic night skyline of a modern Gulf city with luminous emerald signal lines arcing between the towers.",
    takeaways: [
      "Saudi Arabia is near-universally online and overwhelmingly mobile — yet voice and WhatsApp remain the default way to transact.",
      "Commerce here is relationship-first; a real conversation carries trust a web form can't.",
      "CallPilot fits that reality instead of fighting it — it makes the call, in a Saudi voice, and brings back an answer.",
    ],
    body: `If you only looked at the connectivity numbers, you'd assume Saudi Arabia had long since abandoned the phone call. Internet penetration sits at around 99%. Almost all of that access is mobile. There are more active mobile connections than there are people. By most measures, the Kingdom is one of the most digitally saturated countries on earth, with a young, urban population — a median age around 30, nearly seven in ten Saudis under 35.

And yet, if you actually try to *get something done* here — book a clinic, price a repair, confirm a reservation — you reach for the phone. Or WhatsApp. Almost never a web form.

That isn't a country running behind. It's a country that made a choice.

### Connected, but on its own terms

The platform that dominates day-to-day Saudi commerce isn't a booking website. It's WhatsApp, used by more than four in five Saudi internet users — ahead of every social network. Small businesses run their entire front desk through it: catalogs, quotes, confirmations, the lot. When WhatsApp won't close the loop, the next move isn't an email. It's a call.

> Saudi Arabia didn't skip the phone on its way to digital. It kept the phone *and* went digital — because the call is where trust gets built.

There's good evidence for the preference. In one widely-cited survey, a majority of Saudi consumers said a phone call gave them the best answer to a question, and about half preferred to *explain a problem* by voice. More recent consumer research keeps landing on the same themes: people here rank consistent, responsive service among the things that earn their trust — and data protection even higher.

### Why voice carries more weight here

Part of it is cultural, and it has a name: *wasta* — the web of relationships and personal connection that lubricates so much of Saudi business. In a relationship-first commercial culture, a voice on the line isn't just a faster channel. It's a signal that a real person is paying attention. A form submission is anonymous. A call is a small act of respect.

That has a practical edge, too. The person who calls — who can ask a follow-up, hear hesitation, and respond to it — gets the better price and the earlier slot. The form-filler waits in a queue.

### The friction nobody admits to

Here's the catch. The same call that builds trust also costs time, and Saudis are as busy as anyone: a working population, long commutes in sprawling cities, a Sunday-to-Thursday week that's full. So a familiar gap opens up. Everyone agrees the call is the right way to do it. Fewer and fewer people have the half-hour to sit on hold, get transferred, and negotiate.

That's the gap a list of dreaded calls grows into — and it's exactly the one we built CallPilot for.

### Fitting the culture, not fighting it

The lazy version of "AI for Saudi Arabia" tries to drag everyone onto a new app and away from the call. We think that's backwards. The call works. The call is *preferred*. The problem was never the channel — it was the time and friction of using it.

So CallPilot keeps the channel and removes the friction. You hand off the task; the agent places the actual phone call, in a natural Saudi voice (we named her [Sara](/blog/an-arabic-ai-that-sounds-saudi)), asks your questions, and comes back with a clear answer — or three quotes side by side.

| The Saudi reality | The lazy take | What CallPilot does |
| --- | --- | --- |
| Business runs on voice + WhatsApp | "Move them to a web form" | Make the call they actually answer |
| Trust is relationship-first | "Automate it away" | A real, polite conversation in dialect |
| People are connected *and* busy | "They'll adapt" | Remove the time cost, keep the channel |

The bet underneath all of this is simple: the future of getting things done in Saudi Arabia doesn't look like the death of the phone call. It looks like finally having time for everything *around* it — because the call itself just got handled.`,
  },
  {
    slug: "ramadan-hajj-calling-playbook",
    title: "A timing playbook for calling Saudi businesses",
    excerpt:
      "In the Kingdom, knowing *when* to call is half the job. Ramadan compresses the day, Hajj and Umrah overwhelm the holy cities, and the week itself runs Sunday to Thursday. A practical guide.",
    tag: "Playbook",
    author: "",
    authorRole: "Product",
    date: "2026-06-10",
    readMinutes: 8,
    region: "Saudi Arabia",
    hero: "/brand/blog/ramadan-hajj-timing.webp",
    heroAlt:
      "A glowing crescent moon and a softly lit lantern over a distant city silhouette, with a thin emerald signal ribbon threading through the night sky.",
    takeaways: [
      "The Saudi work week runs Sunday–Thursday; the quiet zones are Friday midday and the daily prayer pauses.",
      "Ramadan legally compresses the workday and shifts business to the evening, after Iftar.",
      "Hajj and Umrah seasons swamp services in Makkah, Madinah and Jeddah — plan around the surge, not into it.",
    ],
    body: `Most advice about phoning businesses assumes a Monday-to-Friday, nine-to-five world. In Saudi Arabia, almost none of that holds. The week is shaped differently, the day pauses for prayer, and two religious seasons rearrange the calendar entirely. Get the timing wrong and your call goes unanswered — not because the business is closed forever, but because you called in the wrong window.

Here's how we think about *when* to dial.

### The week, the day, the prayer

Start with the basics that trip up every newcomer:

- **The week runs Sunday to Thursday.** The weekend is Friday and Saturday (it moved from Thursday–Friday back in 2013). A Monday-morning call plan built for the West wastes its best slot.
- **Friday midday is off-limits.** The main congregational prayer makes early Friday afternoon the deadest window of the week. Treat it the way you'd treat 3am.
- **The day pauses for prayer.** Five times a day, activity briefly stops. Since 2020–21, shops are no longer *required* to shut for each prayer, and many malls and larger businesses now stay open — but plenty of smaller, traditional shops still pause for twenty to thirty minutes by custom. So a no-answer at prayer time isn't a dead number; it's a "try again in half an hour."

> The single most common reason a call to a Saudi business fails isn't a bad number. It's a bad *minute*. Timing is a feature, not an afterthought.

### Ramadan changes everything about the clock

During Ramadan — in 2026, roughly the 18th of February to the 19th or 20th of March — the rhythm of the working day transforms. Saudi labour law caps the workday for Muslim employees at six hours during the month, and in practice business drains out of the daytime and pools into the evening. Many places open late, close before the fast breaks, and come alive again after *Iftar*, sometimes well past midnight.

The implication for calling is direct:

| Window during Ramadan | What's happening | Good time to call? |
| --- | --- | --- |
| Late morning | Short, sluggish hours; many still closed | Weak |
| Early afternoon | Winding down before Iftar | Poor |
| The hour before Iftar | Everyone is heading home | Don't |
| Mid-evening, after Iftar | Businesses reopen, energy returns | **Best** |
| Late night | Many shops and restaurants busiest now | Strong |

An agent that doesn't understand this will burn every attempt against a locked door at 1pm. The right move is to shift the whole calling window into the evening.

### Hajj and Umrah: plan around the surge

The other great rearranger is pilgrimage. Hajj draws well over a million and a half pilgrims in a matter of days — the 2025 season counted more than 1.67 million — and Umrah brings many millions more across the year, with the heaviest crush during Ramadan itself. Vision 2030 aims to push the combined figure toward 30 million a year by 2030.

For anyone trying to book hospitality, transport, or services in Makkah, Madinah, or Jeddah during these peaks, the lesson is blunt: **plan around the surge, not into it.** Hotels and drivers aren't ignoring you; they're saturated. If your task is flexible, calling a week early or a week late can be the difference between a confirmed booking and forty unanswered rings. (Hajj in 2026 falls in late May.)

### The playbook, distilled

1. **Default to Sunday–Thursday**, late morning to early evening — and skip Friday midday entirely.
2. **Expect prayer-time gaps.** A no-answer near a prayer time means retry in ~30 minutes, not "give up."
3. **In Ramadan, call after Iftar.** The evening is the working day.
4. **Around Hajj and Umrah, build in slack** — call early, and expect the holy cities to be slammed.
5. **Let the agent retry intelligently.** Half of phone success is simply trying again at a better moment.

This is exactly the kind of judgment we bake into CallPilot so you don't have to hold it in your head. You say what you need; it picks sensible windows, weathers the prayer pauses, and tries again when a business is more likely to pick up — then reports back when the job is actually done.`,
  },
  {
    slug: "an-arabic-ai-that-sounds-saudi",
    title: "An Arabic AI that actually sounds Saudi",
    excerpt:
      "Most Arabic AI speaks Modern Standard Arabic — the language of news bulletins, which nobody uses to book a table. Why dialect is the whole game when a bot makes the call.",
    tag: "Engineering",
    author: "",
    authorRole: "Voice & Conversation",
    date: "2026-06-04",
    readMinutes: 9,
    region: "Saudi Arabia",
    hero: "/brand/blog/arabic-dialect.webp",
    heroAlt:
      "A luminous emerald sound wave curling into graceful, calligraphy-like flourishes on a dark background.",
    takeaways: [
      "Arabic is diglossic: Modern Standard Arabic is for writing and newscasts; real conversation happens in dialect.",
      "A voice agent speaking MSA on a phone call sounds like it's reading a script — an instant tell.",
      "A sovereign wave of Arabic-first AI (ALLaM, HUMAIN, Falcon) makes a genuinely natural Saudi voice possible now.",
    ],
    body: `There's a fact about Arabic that quietly decides whether a voice agent works in Saudi Arabia, and most products get it wrong.

Arabic is *diglossic*. There are, in effect, two languages sharing one name. **Modern Standard Arabic (MSA)** is the formal, written variety — the language of newspapers, official documents, and the news anchor reading from a script. It has, strictly speaking, **no native speakers**; everyone learns it through formal instruction. Then there are the **dialects** — Najdi in and around Riyadh, Hejazi around Jeddah, the broader Gulf "Khaleeji" family — which is what people actually *speak*, all day, every day.

Here's the problem. Most Arabic AI defaults to MSA, because that's what most of the written training text is. So when a generic Arabic bot makes a phone call, it sounds like a television newsreader trying to book a dentist appointment. To a Saudi ear, it's not subtle. It's the instant, unmistakable tell that the thing on the line is a machine reading a script — and that's precisely when people stop cooperating and hang up.

> Speaking MSA on a casual phone call is like answering your friend's text in legal English. Technically correct. Completely wrong.

### "Arabic support" is a meaningless claim

This is why a checkbox that says "supports Arabic" tells you almost nothing. The dialects are different enough that geographically distant varieties can be **mutually unintelligible**. A model fluent in formal Arabic, or in a North-African dialect, can still be useless for a natural call in Riyadh.

And the gaps go deeper than vocabulary:

- **The script hides the vowels.** Written Arabic is an *abjad* — short vowels usually aren't written. The same string of letters can be several different words depending on vowels you have to *infer*. That's a genuine hazard for both understanding speech and producing it.
- **People code-switch constantly.** A Saudi speaker will drop English words into an Arabic sentence without thinking — brand names, tech terms, numbers. An agent that can't ride that switch sounds broken.
- **Dialect data is scarce.** Arabic is estimated at well under 1% of the text on the open web, and the slice that exists skews heavily to MSA. Conversational Najdi and Hejazi are thin on the ground. You can't just scrape your way to a natural Saudi voice.

### Why this is suddenly possible

For years, that scarcity meant a genuinely natural Saudi-dialect agent simply wasn't on the table. What changed is a deliberate, sovereign push to build Arabic-*first* AI in the Gulf — not English models with Arabic bolted on.

- **ALLaM**, from Saudi Arabia's SDAIA, put a serious Arabic-first model into the open in early 2025 and went on to power **HUMAIN Chat**, a consumer Arabic assistant launched later that year, trained on hundreds of billions of Arabic tokens.
- **Falcon Arabic**, from the UAE's TII, shipped in 2025 explicitly covering both MSA *and* regional dialects, with newer versions topping Arabic leaderboards into 2026.
- Earlier efforts like **Jais** proved the appetite and laid groundwork.

This matters because the whole region decided, more or less at once, that Arabic deserved first-class models — and that "first-class" means handling dialect, not just the formal register. A natural Saudi voice agent rides that wave. It wasn't really possible in 2023. It is now.

It also matters because Saudis are *telling us* what's missing. In recent surveys, the overwhelming majority have already used generative AI — and a recurring complaint is the lack of genuine Arabic content and **local culture** in the tools. Dialect is the most concrete fix for that complaint.

### What this means for the call

When CallPilot makes a call in Arabic, the goal is that the person who picks up never thinks about *any* of the above. They just hear a polite Saudi voice — [Sara](/company#callers) — asking a normal question in the normal way, code-switching to an English brand name where a person would, and ending the call when the job's done. (For English calls, that's Brian.)

The diglossia, the missing vowels, the scarce dialect data, the model behind it — that's all our problem to solve. The promise to the user is the opposite of complicated: an Arabic call that sounds like it came from someone who actually lives here.`,
  },
  {
    slug: "what-pdpl-means-for-an-ai-that-calls",
    title: "What Saudi Arabia's PDPL means for an AI that calls for you",
    excerpt:
      "When an agent calls on your behalf, it handles personal data — yours, the other party's, and the recording. Saudi Arabia's data law is real, enforced, and worth designing around.",
    tag: "Trust & Safety",
    author: "",
    authorRole: "Head of Trust & Safety",
    date: "2026-05-28",
    readMinutes: 8,
    region: "Saudi Arabia",
    hero: "/brand/blog/pdpl-data-protection.webp",
    heroAlt:
      "A glowing shield of light with a keyhole, over a faint emerald Islamic geometric lattice on a dark background.",
    takeaways: [
      "Saudi Arabia's PDPL has been fully enforceable since September 2024, with SDAIA actively issuing penalties.",
      "Consent must be genuine — buried in a privacy policy doesn't count — and sending data abroad is restricted.",
      "An agent that makes calls is a data processor; we treat PDPL as a design constraint, not paperwork.",
    ],
    body: `An AI that makes phone calls for you is, unavoidably, a system that handles personal data. Your name and number. Sometimes the other party's. And a recording and transcript of the conversation itself. In Saudi Arabia, that puts the whole thing squarely inside the **Personal Data Protection Law (PDPL)** — and the PDPL is not a draft, a guideline, or a someday. It's enforced.

Here's what that actually means, in plain terms, for a product like this.

### The PDPL is real and it has teeth

The law was issued by Royal Decree in 2021, amended in 2023, took effect in September 2023, and became **fully enforceable in September 2024** after a one-year grace period. The regulator is **SDAIA** — the same national authority driving Saudi Arabia's AI ambitions — and it has been using its powers. Industry trackers have already counted dozens of enforcement decisions: unlawful processing, unauthorized disclosure, missing safeguards.

> Treating Saudi data rules as a box-tick is a good way to meet SDAIA. We'd rather design so the conversation never has to happen.

Penalties are not symbolic. General violations run up to **SAR 5 million** (and double for repeats), and the unlawful disclosure of sensitive data can carry criminal liability — including imprisonment. This is closer to the serious end of global data law than the toothless end.

### The obligations that matter for a calling agent

A handful of PDPL principles map directly onto what CallPilot does:

- **A lawful basis, and real consent.** Consent buried in a wall of terms doesn't count — the burden is on the data controller to show it was genuine and purpose-specific. So permission to act on your behalf has to be exactly that: clear and specific.
- **Data-subject rights.** People can ask to see their data, get a readable copy, correct it, and have it deleted. A serious product has to be able to honour that, not just claim it.
- **Breach notification.** Controllers must notify SDAIA quickly — within 72 hours — if data is exposed. That forces real operational discipline, not a policy PDF.
- **Cross-border restrictions.** This is the big one for any cloud product. Personal data can only leave the Kingdom to destinations SDAIA considers adequate, or under approved safeguards — and SDAIA issued a dedicated transfer risk-assessment guideline in early 2025. *Where* a call recording is stored and processed is a legal question, not just an engineering one.

### PDPL is not just "GDPR, translated"

If you know GDPR, a lot of PDPL will feel familiar: comprehensive rights, breach notification, accountability, limits on international transfers, extraterritorial reach. But the differences are real and worth respecting rather than assuming:

| Theme | GDPR (EU) | PDPL (KSA) |
| --- | --- | --- |
| Regulator | National DPAs | SDAIA |
| Cross-border | Adequacy + standard clauses | SDAIA-determined adequacy + approved safeguards |
| Penalties | % of global turnover | Capped in SAR; criminal liability for some breaches |
| After death | Ends at death | Privacy protections can extend post-mortem |

The post-mortem point is a genuinely distinctive feature, and the criminal exposure changes how seriously you treat the sensitive stuff. "We're GDPR-compliant, so we're fine" is not a safe assumption in the Kingdom.

### How we approach it

We treat PDPL as a design constraint, the same way we treat [AI disclosure](/blog/etiquette-of-an-ai-that-calls-people): something to build *around*, not bolt on. That means being deliberate about what data a task actually needs, getting consent that's specific rather than buried, keeping the full transcript visible to the person it belongs to, and taking data residency seriously rather than hand-waving it.

It also dovetails with where Saudi Arabia is heading more broadly. SDAIA has published AI ethics principles that put **transparency** and **accountability** front and centre, and separate generative-AI guidance that leans toward disclosure and human oversight. The direction of travel is clear: AI that handles people's information in the Kingdom is expected to be honest about what it is and careful with what it holds.

For an agent that calls on your behalf, that's not a burden. It's the same promise the product is built on — stay inside the goal you set, show you everything that happened, and protect what's yours.`,
  },
  {
    slug: "why-we-built-callpilot",
    title: "Why we built CallPilot",
    excerpt:
      "The phone never went away — we just started dreading it. The story behind the company, and the bet we're making on agents that finish the job.",
    tag: "Company",
    author: "Fawaz",
    authorRole: "Founder & CEO",
    date: "2026-05-12",
    readMinutes: 7,
    takeaways: [
      "The phone is still the fastest path to a real answer — and the thing people avoid most.",
      "The unlock isn't a better IVR; it's an agent that holds a real conversation and knows when to stop.",
      "We optimize for finished jobs and a decision, not transcripts you have to re-read.",
    ],
    body: `I started keeping a list. Not a to-do list — a *dread* list. The calls I knew I should make and kept sliding to tomorrow.

The dentist I'd been meaning to book for four months. Three insurance renewals I was sure were overpriced but couldn't face comparing. A delivery I needed to reschedule. A refund I was owed and never chased. None of it was hard. None of it was important enough to hurt. It just sat there, quietly taxing every week, because each item required the one thing I'd grown to hate: picking up the phone and waiting on hold to talk to a stranger.

That list is the whole company.

### The phone didn't die. We just started avoiding it.

For a decade we've been told the phone is over — that everything moved to apps, chat, and forms. For businesses, mostly true. But for the long tail of life admin, the phone is still the fastest path to a real answer. Does the part-time hygienist work Thursdays? Will they price-match the quote down the road? Is it actually in stock *today*, not "in stock" in the website sense? You call, and ninety seconds later you know.

The problem was never that the phone stopped working. It's that the cost of using it — the hold music, the transfers, the small social friction of negotiating — quietly went up, while our tolerance for it went down. So we just… don't. And the list grows.

> The phone is the highest-bandwidth consumer tool we have and the one we avoid most. That gap is where the day leaks away.

### Why now

People have promised "an assistant that calls for you" since the first voice demos. What changed isn't the idea — it's that three hard things finally lined up at once:

1. **The conversation holds up.** A model can now take an open-ended goal, react to whatever the other person actually says, recover from a curveball, and stay on track. Earlier systems fell apart the moment a receptionist went off-script.
2. **The latency is human.** Sub-second responses are the difference between "this is an assistant working for someone" and "this is a robot." Below a certain delay, calls just feel normal.
3. **It knows when to stop.** This is the underrated one. A useful agent isn't the one that talks the most — it's the one that gets the answer, confirms it, and gets off the phone. (We wrote a [whole post](/blog/knowing-when-to-stop) about how hard that is.)

### What we're actually building

A company, not a demo. The difference shows up in the boring parts:

- **Calls that finish the job.** Not a transcript for you to decode — an answer, and a recommendation. You decide; we dial.
- **Guardrails you can trust.** The agent pursues *your* goal and nothing else. It will hold a free booking. It will never agree to a payment, a deposit, or a contract on your behalf. That's a line we designed around, not a setting.
- **Honesty on the line.** Where the law requires it, the agent says it's an AI calling for you — enforced server-side, so it can't be quietly switched off. Our [Head of Trust & Safety wrote up the rules](/blog/etiquette-of-an-ai-that-calls-people) we call by.

### The bet

Our bet is that "agent that finishes a real-world task" beats "chatbot that gives you advice." Other AI will happily tell you what to say on the call. We think the valuable thing is the one that picks up the phone and says it — then comes back with three quotes, the best option, and the reason it ranked first.

We're early, and we're building in the open — which is why this blog exists. If you've got a call you've been dreading, that's the one we most want. It's almost certainly already on a list somewhere.`,
  },
  {
    slug: "etiquette-of-an-ai-that-calls-people",
    title: "The etiquette of an AI that calls people",
    excerpt:
      "An agent calling on your behalf only works if the person on the other end is treated well. The rules we call by — and the ones we enforce on the server.",
    tag: "Trust & Safety",
    author: "",
    authorRole: "Head of Trust & Safety",
    date: "2026-04-28",
    readMinutes: 8,
    takeaways: [
      "Where the law requires it, the agent discloses it's an AI — and we enforce that on the server, not the client.",
      "It pursues only your goal: it'll hold a free booking, never spend your money or sign anything.",
      "Every call returns a full transcript and summary. There is no hidden layer.",
    ],
    body: `An AI that makes phone calls is only as good as the trust around it. Get the etiquette wrong and you don't have a product — you have a nuisance machine that the whole world learns to hang up on. So before we shipped a single outbound call, we wrote down the rules. Here they are, and how each one is actually enforced.

### 1. It tells the truth about what it is

The fastest way to destroy trust is to let people believe they're talking to a human when they aren't. So where disclosure is legally required — for example across the EU and EEA under the AI Act — the agent says, clearly and early, that it's an AI calling on someone's behalf.

The important part is *how* this is enforced. Disclosure is decided **on our servers**, from the destination number, not in the browser. A tampered client can't turn it off, because the client doesn't get a vote.

> Disclosure you can disable isn't disclosure. It's a checkbox. We made it a property of the call, not a setting on the page.

### 2. It stays strictly inside your goal

You set the objective. The agent pursues that and nothing adjacent. The clearest way to see the boundary is what it will and won't do:

| The agent will | The agent won't |
| --- | --- |
| Ask your questions and gather answers | Agree to a payment or deposit |
| Get and compare quotes | Sign a contract or commitment |
| Hold a free, cancellable booking | Share more personal data than the task needs |
| Politely push for a better price | Impersonate a specific real person |
| Confirm details and call back if needed | Keep going after a clear "stop calling" |

This isn't a tuning knob. The "won't" column is built into how the agent is allowed to act, so "be more aggressive" can never cross into "commit my money."

### 3. It respects the person it called

No talking over people. No dark patterns. No wearing someone down with a script. If a business says "please don't call again," that's the end — the agent acknowledges it, ends the call, and we don't retry that number for the task.

We also cap persistence. The agent is patient on hold and polite under pressure, but it is not a robocaller. One purposeful call beats five annoying ones, and annoying calls are how a product like this gets every number it touches to start screening.

### 4. You see exactly what happened

Every call comes back with a **full transcript** and a plain-English summary. There's no privileged layer that you don't get to read. If the agent says it secured a 9am Thursday slot, you can read the sentence where the receptionist agreed to it.

This matters for two reasons. The obvious one: trust. The subtle one: accountability. When you can read the words, you can correct the goal — "next time, ask about parking" — and the system gets better at *your* calls.

### Why etiquette is the strategy, not the constraint

It's tempting to treat all of this as compliance overhead — the stuff legal makes you do. We see it the opposite way. The entire product depends on businesses being willing to pick up and talk to our agent like a normal caller. The moment they associate that emerald "AI calling on behalf of…" with being manipulated, the channel closes for everyone.

Good etiquette isn't a tax on the product. It *is* the product.`,
  },
  {
    slug: "get-a-better-price-over-the-phone",
    title: "How to get a better price over the phone",
    excerpt:
      "Negotiation on the phone is mostly preparation and patience — two things an agent is unreasonably good at. The playbook, with the actual scripts.",
    tag: "Playbook",
    author: "",
    authorRole: "Product",
    date: "2026-04-09",
    readMinutes: 9,
    takeaways: [
      "One price is a guess; three prices is leverage. Always get the field before you negotiate.",
      "Name a specific competing number, ask once, then go quiet — silence is the most underused tactic.",
      "Set a target and a walk-away before the call so the conversation can't drift.",
    ],
    body: `Most people leave money on the table not because they're bad negotiators, but because the act of haggling over the phone is uncomfortable. The tactics themselves are simple and well known. The hard part is doing them — calmly, every time, without flinching. Which, conveniently, is exactly what an agent is good at.

Here's the playbook our agent runs, with the lines it actually uses.

### 1. Get the field, not a quote

A single price has no meaning. Is $1,400 to replace a water heater good? You have no idea until you have three numbers for the same job. Three quotes turn a guess into leverage, and they cost you minutes instead of an afternoon because the agent places the calls in parallel.

So step one is never "negotiate." It's "collect." Same scope, same questions, three to five vendors:

> **Agent:** Hi — I'm calling to get a quote to replace a 50-gallon gas water heater, supply and install, including haul-away of the old unit. Roughly what would that run, and what's your earliest availability?

Same script to everyone. Now you have a field.

### 2. Name the competing number

The single most effective move in consumer negotiation is one sentence: a specific competing price, said politely, with a real alternative behind it.

> **Agent:** Thanks — AquaFix quoted $1,250 installed with haul-away, and they can come Thursday. Is that something you'd be able to beat?

Notice what's *not* in there. No bluffing, no drama, no "my budget is." Just a real number from a real competitor and a direct, friendly ask. The agent never invents the competing quote — it uses the ones it actually collected in step one, which is what makes the move land.

### 3. Ask, then go quiet

This is the tactic almost everyone knows and almost no one executes: **after you ask, stop talking.** Silence is uncomfortable, and the discount often lives on the other side of three seconds of it. Humans rush to fill the gap and end up talking themselves out of the very thing they asked for.

> The agent is comfortable with silence. It asks for the discount and then simply waits. It will not negotiate against itself to escape an awkward pause.

That single behavior — not filling the silence — is worth more than any clever line.

### 4. Know your target and your walk-away

Going into a call with two numbers in hand keeps it from drifting: the price you're hoping for (target) and the price above which you'll just book the best existing quote (walk-away). The agent holds both. If nobody beats the best number, that's not a failed negotiation — it's a clean result: you booked the best price available, with proof.

### Putting it together

Here's the shape of a real run, compressed:

| Step | What happens | Result |
| --- | --- | --- |
| Collect | 4 vendors, identical scope | $1,250 – $1,600 |
| Anchor | Name $1,250 to the $1,600 vendor | "Let me see…" |
| Silence | Agent waits | Vendor offers $1,300 |
| Compare | Best collected vs. best negotiated | $1,250 still wins |
| Decide | You get the table + a recommendation | Book AquaFix |

The output isn't a war story. It's a side-by-side: who said what, the best option, and the reasoning. You skim it for thirty seconds and decide.

The uncomfortable truth about phone negotiation is that it was never about being clever. It was about being prepared and being willing to sit through the silence. Hand both of those to something that doesn't get nervous, and the discount stops being a personality trait.`,
  },
  {
    slug: "calls-worth-handing-off",
    title: "Booking, quotes, refunds: the calls worth handing off",
    excerpt:
      "Not every call needs you — and a few really shouldn't be delegated. A field guide to what an agent is great at, and where to keep your own hands on the phone.",
    tag: "Product",
    author: "",
    authorRole: "Product",
    date: "2026-03-22",
    readMinutes: 6,
    takeaways: [
      "If you can write the goal in one sentence and three questions, hand it off.",
      "Bounded, repetitive, comparison-shaped calls are the sweet spot.",
      "Keep sensitive, ambiguous, or commitment-bearing calls for yourself — by design, the agent won't commit your money.",
    ],
    body: `People ask which calls CallPilot is actually good for. The honest answer is the boring, bounded ones — which, it turns out, is most of them.

Here's how we think about the line.

### The sweet spot: bounded and repetitive

The calls an agent handles best share a shape: a clear goal, a short list of questions, and an answer that's a fact rather than a judgment.

- **Getting quotes.** Plumbers, movers, insurance, repairs, towing. Anything where three prices beat one and the questions are identical across vendors.
- **Booking appointments.** Dentists, salons, restaurants, mechanics — anyone with a calendar and a phone.
- **Checking availability or stock.** "Do you have it, when, and how much," asked across five places before you drive anywhere.
- **Chasing refunds and rescheduling.** Patient, repetitive, faintly tedious — exactly the calls people avoid, and exactly the ones an agent doesn't mind.
- **Confirming details.** Hours, address, what to bring, whether parking's validated.

The common thread: you could write down what "done" looks like before the call starts.

### A quick triage table

| Call | Good fit? | Why |
| --- | --- | --- |
| "Get 3 quotes to fix my fence" | Excellent | Bounded, comparison-shaped |
| "Book a dentist cleaning next week" | Excellent | Clear goal, calendar answer |
| "Reschedule my Saturday delivery" | Great | Repetitive, low ambiguity |
| "Negotiate my gym membership down" | Great | Script + patience win |
| "Call my landlord about the lease dispute" | Keep it | Sensitive, improvisational |
| "Authorize a $900 repair on my card" | Won't | Agent never commits your money |

### Keep these for yourself

Three categories are better off in your own hands:

1. **Emotional or sensitive conversations.** Anything where tone, relationship, and reading the room matter more than the facts. The agent is polite and clear, but it isn't *you*, and some calls should be.
2. **Anything requiring a commitment.** Payments, deposits, signatures, legal agreements. By design, the agent won't — so don't send it to a call whose entire purpose is to commit.
3. **Genuinely ambiguous goals.** If you'd want to improvise mid-call and redefine success on the fly, that's a sign the goal isn't ready to hand off yet.

### The one-sentence test

The rule of thumb we keep coming back to: **if you can write the goal in a sentence and three questions, hand it off.** If you can't — if the goal keeps sprouting "well, it depends" — that's usually a call worth making yourself, at least the first time.

Most of the list, though, passes the test. That's the quiet surprise of using an agent for a few weeks: how many of the calls you dreaded were never really about you at all.`,
  },
  {
    slug: "knowing-when-to-stop",
    title: "Building a voice agent that knows when to stop",
    excerpt:
      "The hard part of a calling agent isn't talking — it's listening, not interrupting, and getting off the phone the moment the job is done.",
    tag: "Engineering",
    author: "",
    authorRole: "Voice & Conversation",
    date: "2026-02-26",
    readMinutes: 8,
    takeaways: [
      "Latency is a feature: under ~700ms, calls stop feeling robotic.",
      "Barge-in and graceful turn-taking matter more than eloquence.",
      "A great call ends early — the agent confirms the answer and hangs up instead of filling air.",
    ],
    body: `Ask people what makes an AI phone call good and they'll talk about the voice — how natural it sounds, how human. That's the part you notice. It's not the part that's hard.

The hard parts are timing and restraint: responding fast enough to feel present, *not* talking over the person, and recognizing the exact moment the job is done so the agent can thank them and hang up. Get those wrong and the most beautiful voice in the world still feels like a robot.

### Latency is a feature, not a metric

There's a threshold — somewhere around 700 milliseconds of response delay — below which a call simply feels normal and above which it feels like you're talking to a machine on a satellite link. Humans are exquisitely tuned to conversational rhythm. A half-second too long before a reply reads as "something's wrong."

> We treat response latency the way a game studio treats frame rate. It isn't a stat in a dashboard; it's whether the thing feels alive.

That budget gets spent across hearing the caller, understanding them, deciding what to say, and speaking. Every component has to be fast, because the user doesn't experience the components — they experience the pause.

### Barge-in: the right to be interrupted

Real conversations overlap. The receptionist starts answering before you've finished the question; you start talking before they're done. An agent that can't handle this — that plows through its scripted sentence while a human is mid-word — feels deaf, because it is.

So the agent has to do something genuinely unnatural for a text model: **stop talking the instant it's interrupted**, figure out what the person said, and respond to *that* rather than finishing its own thought. We call it barge-in. It's unglamorous and it's most of the battle for "this feels like a person."

### Recovering from the curveball

Scripts break on contact with reality. You call for a quote and the receptionist says "the owner handles pricing, he's back at two." A brittle agent treats that as an error. A good one treats it as information: it offers to call back at two, notes it, and moves on — without you having to anticipate that branch in advance.

Most of our hardest work is in these off-script moments, because they're where the difference between a demo and a product lives.

### The discipline of ending early

Here's the counterintuitive one. A great call usually ends *before* the agent has said everything it could. The goal isn't a long, impressive conversation — it's the answer, confirmed, and a clean goodbye.

> The instinct to fill silence and keep talking is exactly what makes assistants exhausting. The best thing our agent does on most calls is get the answer and get off the phone.

We tune hard against rambling. Once the objective is met and confirmed, the agent wraps up politely and ends the call. The person on the other end gets thirty seconds of their day back, and so do you.

### What "good" sounds like

Put it together and a good CallPilot call is unremarkable in the best way: it responds without lag, it lets people talk, it rolls with the unexpected, and it leaves the moment it's done. No one on the other end tells a story about it afterward. That's the win.`,
  },
  {
    slug: "anatomy-of-a-callpilot-report",
    title: "The anatomy of a CallPilot report",
    excerpt:
      "A confirmation screen that shows only the winner isn't transparency — it's a fait accompli. How we surface the reasoning, not just the result.",
    tag: "Product",
    author: "",
    authorRole: "Product",
    date: "2026-01-29",
    readMinutes: 6,
    takeaways: [
      "Show the options evaluated and the criteria ranked — not just the chosen one.",
      "Every claim links back to the transcript line that supports it.",
      "The report ends in a decision you can act on, with the trade-offs visible.",
    ],
    body: `When the calls are done, you get a report. It would be easy to make that report a single triumphant line — "Booked! AquaFix, Thursday 9am, $1,250." Easy, and wrong.

A result with no reasoning isn't transparency. It's a fait accompli. You're being told what happened, not shown why, and you have no way to tell a good decision from a lucky one. So we built the report around the reasoning, not the conclusion.

### What's in it

Every CallPilot report has four layers, top to bottom:

1. **The recommendation.** The single thing we think you should do, stated plainly, up front. You came for a decision; here it is.
2. **The comparison.** Every option we actually reached, side by side — price, availability, and whatever else your goal cared about — with the recommended one marked and the reason it won.
3. **The reasoning.** Not "AquaFix is best," but *why*: cheapest of the four, soonest availability, agreed to haul-away. And the trade-off you're accepting: HomePro was rated higher online but cost $350 more and couldn't come until next week.
4. **The receipts.** The full transcript of each call, so any claim in the summary can be traced back to the sentence that supports it.

### Why the reasoning layer matters most

> A confirmation screen showing only the booked option isn't transparency. It's a fait accompli.

The recommendation is what you want; the reasoning is what lets you trust it. When you can see that we evaluated four vendors, ranked them on the criteria you set, and can read the exact line where the price was agreed, the recommendation stops being something you have to take on faith.

It also keeps *us* honest. A system that has to show its work can't quietly pick the first option and dress it up. The reasoning layer is a forcing function as much as a feature.

### Designed to be skimmed, then trusted

Most of the time you'll read the top line, glance at the comparison, and act. That's the point — the report is built so the fast path is the recommendation and the deep path is right there when you want it. Trust isn't built by burying you in detail; it's built by making the detail available and the decision obvious.

A good report respects two things at once: your time, and your right to know why. You should be able to decide in thirty seconds — and, if you ever want to, reconstruct exactly how that decision was made.`,
  },
];

export const getPost = (slug: string) => POSTS.find((p) => p.slug === slug);

/**
 * A post's date as a local-midnight Date. The bare `YYYY-MM-DD` string parses as
 * UTC midnight, which renders as the previous day west of Greenwich — pinning
 * the time keeps the published date the one we wrote. Formatting is the
 * caller's job (`fmt.date`), so the month name follows the UI locale.
 */
export const postDate = (iso: string) => new Date(iso + "T00:00:00");
