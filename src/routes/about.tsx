import { createFileRoute, Link } from "@tanstack/react-router";
import { useT } from "@/lib/i18n";
import { NavBar, Footer } from "@/components/NavBar";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "À propos — NODE_47" },
      {
        name: "description",
        content:
          "NODE_47 — Fusion Engine. Un desk de scan discipliné des marchés football. Filtrage en douze phases, détection de pièges, exécution propre.",
      },
      { property: "og:title", content: "À propos — NODE_47" },
      {
        property: "og:description",
        content:
          "Découvrez le moteur d'analyse NODE_47 : douze phases de filtrage, scan discipliné, et exécution claire pour les marchés football.",
      },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  const t = useT();

  const sections: { title: string; body: string }[] = [
    { title: t("about.s1.title"), body: t("about.s1.body") },
    { title: t("about.s2.title"), body: t("about.s2.body") },
    { title: t("about.s3.title"), body: t("about.s3.body") },
    { title: t("about.s4.title"), body: t("about.s4.body") },
    { title: t("about.s5.title"), body: t("about.s5.body") },
  ];

  return (
    <div className="min-h-screen">
      <NavBar />

      <section className="border-b border-border">
        <div className="mx-auto max-w-3xl px-5 py-14 sm:py-20">
          <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-primary">
            {t("about.eyebrow")}
          </p>
          <h1 className="mt-4 font-serif text-[2.5rem] font-semibold leading-[1.05] tracking-tight sm:text-6xl">
            {t("about.title1")}{" "}
            <span className="italic text-primary">{t("about.title2")}</span>
          </h1>
          <p className="mt-8 font-serif text-xl leading-relaxed text-foreground/90">
            {t("about.lede")}
          </p>
        </div>
      </section>

      <section className="border-b border-border">
        <div className="mx-auto max-w-3xl px-5 py-16">
          <div className="space-y-12">
            {sections.map((s, i) => (
              <article key={i}>
                <p className="font-mono text-xs uppercase tracking-[0.25em] text-primary">
                  {String(i + 1).padStart(2, "0")}
                </p>
                <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight sm:text-4xl">
                  {s.title}
                </h2>
                <p className="mt-4 font-serif text-lg leading-relaxed text-muted-foreground">
                  {s.body}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-border">
        <div className="mx-auto max-w-3xl px-5 py-16 text-center">
          <h2 className="font-serif text-4xl font-semibold leading-tight sm:text-5xl">
            {t("about.ctaTitle")}
          </h2>
          <p className="mt-5 font-serif text-lg leading-relaxed text-muted-foreground">
            {t("about.ctaBody")}
          </p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link to="/subscribe">
              <Button className="h-12 rounded-md bg-primary px-8 font-mono text-sm font-bold uppercase tracking-[0.25em] text-primary-foreground hover:bg-primary/90">
                {t("nav.plans")}
              </Button>
            </Link>
            <Link to="/auth">
              <Button
                variant="outline"
                className="h-12 rounded-md border-primary/60 bg-transparent px-8 font-mono text-sm font-bold uppercase tracking-[0.25em] text-primary hover:bg-primary/10"
              >
                {t("landing.openDesk")}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
