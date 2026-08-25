import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import { Link, Navigate, useParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { POSTS, getPost, postDate } from "../blog";
import { Aurora } from "@/components/Aurora";
import { Logomark } from "@/components/Logomark";
import { Newsletter } from "@/components/Newsletter";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";

// Custom renderers so prose elements match the cinematic system.
const MD_COMPONENTS = {
  blockquote: ({ children }: { children?: React.ReactNode }) => (
    <blockquote className="my-7 border-s-2 border-primary/60 bg-primary/[0.05] py-1 pe-4 ps-5 text-lg font-medium not-italic text-foreground/90 [&>p]:my-1.5">
      {children}
    </blockquote>
  ),
  table: ({ children }: { children?: React.ReactNode }) => (
    <div className="my-7 overflow-x-auto rounded-xl border border-border/70">
      <table className="my-0 w-full border-collapse text-sm">{children}</table>
    </div>
  ),
  thead: ({ children }: { children?: React.ReactNode }) => (
    <thead className="bg-secondary/50 text-start">{children}</thead>
  ),
  th: ({ children }: { children?: React.ReactNode }) => (
    <th className="border-b border-border/70 px-4 py-2.5 font-display text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      {children}
    </th>
  ),
  td: ({ children }: { children?: React.ReactNode }) => (
    <td className="border-b border-border/40 px-4 py-2.5 align-top text-foreground/85">{children}</td>
  ),
};

export default function BlogPost() {
  // The post itself stays in its language of authorship; the chrome around it
  // (dates, takeaways heading, CTAs) follows the UI locale.
  const { t, fmt } = useI18n();
  const { slug } = useParams();
  const post = slug ? getPost(slug) : undefined;
  if (!post) return <Navigate to="/blog" replace />;

  const more = POSTS.filter((p) => p.slug !== post.slug).slice(0, 2);

  return (
    <article className="relative isolate overflow-hidden">
      <Aurora className="-z-10" intensity="subtle" />

      <Link
        to="/blog"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4 flip-rtl" aria-hidden />
        {t("blog.allPosts")}
      </Link>

      {post.hero && (
        <div className="mx-auto mt-8 max-w-3xl overflow-hidden rounded-2xl border border-border/70 bg-card/40 shadow-2xl">
          <img
            src={post.hero}
            alt={post.heroAlt ?? ""}
            width={1376}
            height={768}
            className="aspect-[16/9] w-full object-cover"
          />
        </div>
      )}

      <header className="mx-auto mt-8 max-w-2xl">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 font-medium text-primary">
            {post.tag}
          </span>
          {post.region && (
            <span className="telemetry text-muted-foreground">{post.region}</span>
          )}
          <span className="font-mono text-muted-foreground">
            {fmt.date(postDate(post.date))} · {t("blog.readMinutes", { count: post.readMinutes })}
          </span>
        </div>
        <h1 className="mt-4 text-balance text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          {post.title}
        </h1>
        <p className="mt-4 text-pretty text-lg text-muted-foreground">{post.excerpt}</p>
        <div className="mt-6 flex items-center gap-3 border-t border-border/60 pt-5">
          <span className="flex size-10 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-sm font-semibold text-primary">
            {post.author ? (
              <span className="font-display">{post.author.charAt(0)}</span>
            ) : (
              <Logomark className="size-4.5" />
            )}
          </span>
          <div className="text-sm">
            <p className="font-medium text-foreground">{post.author || post.authorRole}</p>
            <p className="text-muted-foreground">{post.author ? post.authorRole : t("app.brand")}</p>
          </div>
        </div>
      </header>

      {/* Key takeaways */}
      <div className="mx-auto mt-10 max-w-2xl rounded-2xl border border-border/70 bg-card/50 p-6 backdrop-blur-sm">
        <p className="telemetry flex items-center gap-2 text-primary">
          <Sparkles className="size-3.5" aria-hidden />
          {t("blog.takeaways")}
        </p>
        <ul className="mt-4 space-y-2.5">
          {post.takeaways.map((takeaway) => (
            <li key={takeaway} className="flex items-start gap-3 text-sm text-foreground/85">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary shadow-[var(--glow-signal)]" />
              {takeaway}
            </li>
          ))}
        </ul>
      </div>

      <div className="prose prose-invert mx-auto mt-10 max-w-2xl prose-headings:font-display prose-headings:tracking-tight prose-h3:mt-10 prose-h3:text-xl prose-p:text-foreground/85 prose-a:text-primary prose-a:underline-offset-4 prose-strong:text-foreground prose-li:text-foreground/85 prose-li:marker:text-primary prose-hr:border-border/60">
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={MD_COMPONENTS}>
          {post.body}
        </ReactMarkdown>
      </div>

      {/* Newsletter CTA */}
      <div className="mx-auto mt-14 max-w-2xl rounded-2xl border border-primary/25 bg-card/40 p-8 backdrop-blur-sm">
        <h2 className="text-xl font-bold tracking-tight">{t("blog.newsletterTitle")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("blog.newsletterBody")}</p>
        <Newsletter className="mt-5" />
      </div>

      {/* More posts */}
      <div className="mx-auto mt-14 max-w-2xl">
        <p className="telemetry text-muted-foreground">{t("blog.keepReading")}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {more.map((p) => (
            <Link
              key={p.slug}
              to={`/blog/${p.slug}`}
              className="group rounded-2xl border border-border/70 bg-card/50 p-5 backdrop-blur-sm transition-colors hover:border-primary/40"
            >
              <p className="telemetry text-muted-foreground">{p.tag}</p>
              <h3 className="mt-2 text-base font-semibold tracking-tight">{p.title}</h3>
              <span className="mt-3 inline-flex items-center gap-1.5 text-sm text-primary">
                {t("blog.read")}
                <ArrowRight className="size-3.5 flip-rtl nudge-fwd" aria-hidden />
              </span>
            </Link>
          ))}
        </div>
        <div className="mt-10 text-center">
          <Button asChild size="lg">
            <Link to="/new">
              {t("blog.tryCta")}
              <ArrowRight className="size-4 flip-rtl" aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}
