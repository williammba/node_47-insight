import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { NavBar, Footer } from "@/components/NavBar";
import { Button } from "@/components/ui/button";
import { PLANS } from "@/lib/plans";
import { ChevronDown, Loader2 } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "NODE_47 — The market whispers. We listen." },
      {
        name: "description",
        content:
          "NODE_47 — Fusion Engine. A disciplined football market analysis desk. Twelve phases. No noise. No fabricated value.",
      },
      { property: "og:title", content: "NODE_47 — The market whispers. We listen." },
      {
        property: "og:description",
        content: "Scan. Validate. Proceed. The football market filtering engine for sharp traders.",
      },
    ],
  }),
  component: LandingPage,
});

function LandingPage() {
  const t = useT();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    if (!loading && user) navigate({ to: "/scan" });
  }, [user, loading, navigate]);

  if (loading || user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const FAQ = [
    { q: t("faq.q1"), a: t("faq.a1") },
    { q: t("faq.q2"), a: t("faq.a2") },
    { q: t("faq.q3"), a: t("faq.a3") },
    { q: t("faq.q4"), a: t("faq.a4") },
    { q: t("faq.q5"), a: t("faq.a5") },
  ];

  return (
    <div className="min-h-screen">
      <NavBar />

      <section className="relative border-b border-border">
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-5 sm:py-20">
          <div className="mb-10 flex flex-wrap items-baseline gap-x-4 gap-y-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-primary sm:mb-12 sm:gap-x-6 sm:gap-y-2 sm:text-[11px] sm:tracking-[0.22em]">
            <span>{t("landing.masthead")}</span>
            <span className="text-muted-foreground">·</span>
            <span className="text-muted-foreground">{t("landing.svp")}</span>
          </div>

          <p className="mb-4 font-serif text-base italic text-primary sm:mb-5 sm:text-lg">
            {t("landing.eyebrow")}
          </p>

          <h1 className="break-words font-serif text-[2.25rem] font-semibold leading-[1.05] tracking-tight sm:text-[3.5rem] sm:leading-[1.02] lg:text-[5rem] lg:leading-[0.98]">
            {t("landing.heroPart1")}{" "}
            <span className="italic text-primary underline decoration-primary/70 decoration-[2px] underline-offset-[6px] sm:decoration-[3px] sm:underline-offset-[10px]">
              {t("landing.heroWhispers")}
            </span>
            {t("landing.heroPart2")}
            <br />
            {t("landing.heroPart3")}
          </h1>

          <div className="my-10 flex items-center gap-4">
            <div className="h-px flex-1 bg-border" />
            <span className="text-primary">◆</span>
            <div className="h-px flex-1 bg-border" />
          </div>

          <p className="font-serif text-xl leading-relaxed text-foreground/90 sm:text-2xl">
            {t("landing.lede")}
          </p>

          <div className="mt-10 space-y-3">
            <Link to="/auth" className="block">
              <Button className="h-14 w-full rounded-md bg-primary font-mono text-sm font-bold uppercase tracking-[0.25em] text-primary-foreground hover:bg-primary/90">
                {t("landing.openDesk")}
              </Button>
            </Link>
            <a href="#pricing" className="block">
              <Button
                variant="outline"
                className="h-14 w-full rounded-md border-primary/60 bg-transparent font-mono text-sm font-bold uppercase tracking-[0.25em] text-primary hover:bg-primary/10"
              >
                {t("landing.viewPlans")}
              </Button>
            </a>
          </div>

          <p className="mt-6 text-center font-mono text-[11px] uppercase tracking-[0.3em] text-muted-foreground">
            {t("landing.usdtLine")}
          </p>
        </div>
      </section>

      <section id="pricing" className="border-b border-border">
        <div className="mx-auto max-w-3xl px-4 py-14 sm:px-5 sm:py-20">
          <div className="text-center">
            <p className="font-mono text-xs tracking-[0.25em] text-primary sm:text-sm">{t("landing.pricing")}</p>
            <h2 className="mt-4 break-words font-serif text-3xl font-semibold leading-tight sm:text-4xl lg:text-5xl">
              {t("landing.pricingTitle")}
            </h2>
            <p className="mt-5 font-serif text-base leading-relaxed text-muted-foreground sm:text-lg">
              {t("landing.pricingSub1")} <span className="font-mono text-primary">{t("landing.pricingSub2")}</span>.
              <br />
              {t("landing.pricingSub3")} <span className="font-mono text-primary">{t("landing.pricingSub4")}</span> {t("landing.pricingSub5")}
            </p>
          </div>

          <div className="mt-12 space-y-5">
            {PLANS.map((p) => (
              <article
                key={p.id}
                className={`relative rounded-xl border p-6 sm:p-7 ${
                  p.popular
                    ? "border-primary/70 bg-primary/[0.04] shadow-glow"
                    : p.highlight
                      ? "border-primary/40 bg-card/40"
                      : "border-border bg-card/40"
                }`}
              >
                {p.badge && (
                  <span
                    className={`absolute -top-3 left-5 rounded-md border px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] ${
                      p.popular
                        ? "border-primary bg-background text-primary"
                        : "border-primary/50 bg-background text-primary"
                    }`}
                  >
                    {p.badge}
                  </span>
                )}

                <p className="font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
                  {p.label}
                </p>

                <div className="mt-3 flex flex-wrap items-baseline gap-2 sm:gap-3">
                  <span className="font-mono text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
                    {p.amount_usdt}
                  </span>
                  <span className="font-mono text-xl font-semibold text-foreground sm:text-2xl">USDT</span>
                </div>

                <p className="mt-2 text-sm text-muted-foreground">
                  {p.fcfa} · {p.duration_label}
                </p>

                <ul className="mt-6 space-y-2.5">
                  {p.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-3 text-sm text-foreground/85">
                      <span className="mt-0.5 text-primary">✓</span>
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>

                <Link to="/auth" className="mt-7 block">
                  <Button
                    variant="outline"
                    className={`h-12 w-full rounded-md font-mono text-sm font-bold uppercase tracking-[0.25em] ${
                      p.popular
                        ? "border-transparent bg-primary text-primary-foreground hover:bg-primary/90"
                        : "border-primary/40 bg-transparent text-foreground hover:bg-primary/10 hover:text-primary"
                    }`}
                  >
                    {t("landing.signupCta")}
                  </Button>
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="border-b border-border">
        <div className="mx-auto max-w-3xl px-4 py-14 sm:px-5 sm:py-20">
          <div className="text-center">
            <p className="font-mono text-xs tracking-[0.25em] text-primary sm:text-sm">{t("landing.notes")}</p>
            <h2 className="mt-5 break-words font-serif text-3xl font-semibold leading-[1.1] sm:text-5xl lg:text-6xl">
              {t("landing.notesTitle")}
            </h2>
          </div>

          <div className="mt-10 sm:mt-12">
            <div className="border-t border-border" />
            {FAQ.map((item, i) => {
              const open = openFaq === i;
              return (
                <div key={i} className="border-b border-border">
                  <button
                    onClick={() => setOpenFaq(open ? null : i)}
                    className="flex w-full items-start justify-between gap-3 py-5 text-left transition hover:opacity-90 sm:gap-4 sm:py-6"
                  >
                    <h3 className="break-words font-serif text-xl font-medium leading-snug text-foreground sm:text-2xl md:text-[28px]">
                      {item.q}
                    </h3>
                    <ChevronDown
                      className={`mt-2 h-5 w-5 shrink-0 text-primary transition-transform ${
                        open ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {open && (
                    <div className="pb-6 pr-2 sm:pb-7 sm:pr-10">
                      <p className="font-serif text-base italic leading-relaxed text-muted-foreground sm:text-lg">
                        {item.a}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
