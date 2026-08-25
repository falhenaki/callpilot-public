import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { POSTS, postDate } from "../blog";
import { Aurora } from "@/components/Aurora";
import { Logomark } from "@/components/Logomark";
import { Reveal } from "@/components/Reveal";
import { useI18n } from "@/i18n";

export default function Blog() {
  // Post titles and bodies stay in their language of authorship; the surrounding
  // chrome (kicker, dates, "Read", counts) follows the UI locale.
  const { t, fmt } = useI18n();
  const [lead, ...rest] = POSTS;
  return (
    <div className="relative isolate overflow-hidden">
      <Aurora className="-z-10" intensity="subtle" />

      <header className="mx-auto max-w-2xl text-center">
        <p className="telemetry text-primary">{t("blog.kicker")}</p>
        <h1 className="mt-3 text-balance text-4xl font-bold tracking-tight sm:text-5xl">
          {t("blog.title")}
        </h1>
        <p className="mt-4 text-muted-foreground">{t("blog.body")}</p>
      </header>

      {/* Featured post */}
      <Reveal className="mt-14">
        <Link
          to={`/blog/${lead.slug}`}
          className="group block overflow-hidden rounded-2xl border border-border/70 bg-card/50 p-8 backdrop-blur-sm transition-colors hover:border-primary/40 sm:p-10"
        >
          {lead.hero && (
            <img
              src={lead.hero}
              alt={lead.heroAlt ?? ""}
              width={1376}
              height={768}
              className="mb-7 aspect-[16/9] w-full rounded-xl border border-border/60 object-cover"
            />
          )}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 font-medium text-primary">
              {lead.tag}
            </span>
            {lead.region && <span className="telemetry text-muted-foreground">{lead.region}</span>}
            <span className="font-mono text-muted-foreground">
              {fmt.date(postDate(lead.date))} · {t("blog.readMinutes", { count: lead.readMinutes })}
            </span>
          </div>
          <h2 className="mt-4 max-w-2xl text-balance text-2xl font-bold tracking-tight sm:text-3xl">
            {lead.title}
          </h2>
          <p className="mt-3 max-w-2xl text-pretty text-muted-foreground">{lead.excerpt}</p>
          <div className="mt-6 flex items-center gap-3">
            <span className="flex size-8 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-xs font-semibold text-primary">
              {lead.author ? (
                <span className="font-display">{lead.author.charAt(0)}</span>
              ) : (
                <Logomark className="size-4" />
              )}
            </span>
            <span className="text-sm text-muted-foreground">
              {lead.author ? (
                <>
                  {lead.author} · <span className="text-foreground/70">{lead.authorRole}</span>
                </>
              ) : (
                <span className="text-foreground/70">{lead.authorRole}</span>
              )}
            </span>
            <span className="ms-auto inline-flex items-center gap-1.5 text-sm font-medium text-primary">
              {t("blog.read")}
              <ArrowRight className="size-4 flip-rtl nudge-fwd" aria-hidden />
            </span>
          </div>
        </Link>
      </Reveal>

      {/* Grid */}
      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {rest.map((post, i) => (
          <Reveal key={post.slug} delay={0.05 * i}>
            <Link
              to={`/blog/${post.slug}`}
              className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border/70 bg-card/50 backdrop-blur-sm transition-colors hover:border-primary/40"
            >
              {post.hero && (
                <img
                  src={post.hero}
                  alt={post.heroAlt ?? ""}
                  width={1376}
                  height={768}
                  className="aspect-[16/9] w-full border-b border-border/60 object-cover"
                />
              )}
              <div className="flex flex-1 flex-col p-6">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full border border-border bg-secondary/50 px-2 py-0.5 font-medium text-muted-foreground">
                  {post.tag}
                </span>
                {post.region && <span className="telemetry text-muted-foreground">{post.region}</span>}
              </div>
              <h3 className="mt-4 text-lg font-semibold tracking-tight">{post.title}</h3>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">{post.excerpt}</p>
              <p className="mt-5 text-xs text-muted-foreground">
                {post.author || post.authorRole} ·{" "}
                <span className="font-mono">
                  {fmt.date(postDate(post.date))} · {t("blog.minutes", { count: post.readMinutes })}
                </span>
              </p>
              </div>
            </Link>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
