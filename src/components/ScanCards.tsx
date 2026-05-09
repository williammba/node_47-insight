import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Target,
  AlertTriangle,
  Newspaper,
  Activity,
  Brain,
  Megaphone,
  CheckCircle2,
  XCircle,
  Ban,
  Check,
  X,
} from "lucide-react";
import {
  parseScan,
  type Analysis,
  type SignalLevel,
  type DecisionKind,
} from "@/lib/parseScan";
import { useT } from "@/lib/i18n";

export function ScanCards({ text }: { text: string }) {
  const t = useT();
  const parsed = parseScan(text);
  const noAnalyses = parsed.analyses.length === 0;
  const matchLabel =
    parsed.analyses.length === 1 ? t("cards.match") : t("cards.matches");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between rounded-md border border-border bg-secondary/40 px-4 py-2.5">
        <span className="font-mono text-xs uppercase tracking-[0.25em] text-primary">
          {t("cards.scanOutput")}
        </span>
        <span className="font-mono text-[10px] text-muted-foreground">
          {parsed.analyses.length} {matchLabel}
        </span>
      </div>

      {parsed.analyses.map((a, i) => (
        <AnalysisCard key={i} a={a} />
      ))}

      {noAnalyses && (
        <Card className="border-border bg-card/60">
          <CardContent className="p-5">
            <div className="mb-3 flex items-center gap-2 text-muted-foreground">
              <AlertTriangle className="h-4 w-4" />
              <span className="font-mono text-xs uppercase tracking-wider">
                {t("cards.noStructured")}
              </span>
            </div>
            <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap break-words font-mono text-[13px] leading-relaxed text-muted-foreground">
              {text}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ---------- Analysis ----------

function decisionStyle(d: DecisionKind) {
  switch (d) {
    case "bet":
      return {
        cls: "border-bet bg-bet/10 text-bet",
        icon: <CheckCircle2 className="h-4 w-4" />,
        label: "BET",
      };
    case "no_bet":
    case "pass":
      return {
        cls: "border-nobet bg-nobet/10 text-nobet",
        icon: <Ban className="h-4 w-4" />,
        label: d === "pass" ? "PASS" : "NO BET",
      };
    case "trap":
      return {
        cls: "border-nobet bg-nobet/10 text-nobet",
        icon: <XCircle className="h-4 w-4" />,
        label: "TRAP",
      };
    default:
      return {
        cls: "border-border bg-secondary/30 text-muted-foreground",
        icon: <AlertTriangle className="h-4 w-4" />,
        label: "—",
      };
  }
}

function signalStyle(level: SignalLevel) {
  switch (level) {
    case "PROPRE":
      return "border-bet/50 bg-bet/10 text-bet";
    case "MOYEN":
      return "border-banker/50 bg-banker/10 text-banker";
    case "FAIBLE":
      return "border-orange-500/50 bg-orange-500/10 text-orange-400";
    case "SALE":
      return "border-nobet/50 bg-nobet/10 text-nobet";
    default:
      return "border-border bg-secondary/30 text-muted-foreground";
  }
}

function trapStyle(level?: string) {
  const l = (level ?? "").toUpperCase();
  if (l === "HIGH") return "border-nobet/50 bg-nobet/10 text-nobet";
  if (l === "MEDIUM") return "border-banker/50 bg-banker/10 text-banker";
  if (l === "LOW") return "border-bet/50 bg-bet/10 text-bet";
  return "border-border bg-secondary/30 text-muted-foreground";
}

/**
 * Phase atteinte par l'analyse :
 *  0 — Collecte (données présentes)
 *  1 — Lecture marché (mécanique + intention + trap)
 *  2 — Décision (signal retenu + décision finale)
 */
function computePhase(a: Analysis): 0 | 1 | 2 {
  const hasDecision = a.decision !== "unknown" || Object.keys(a.signal).length > 0;
  const hasMarket =
    a.mechanics.length > 0 || a.intention.length > 0 || !!a.trapLevel;
  if (hasDecision) return 2;
  if (hasMarket) return 1;
  return 0;
}

type Criterion = { label: string; ok: boolean; detail?: string };

/**
 * Critères structurels (5) — utilisés pour le score et la modale.
 */
function computeCriteria(a: Analysis): Criterion[] {
  const mech = a.mechanics.find((l) => /STABLE|CONTR[ÔO]L[ÉE]|MANIPUL[ÉE]/i.test(l));
  const intent = a.intention.find((l) => /[ÉE]QUILIBR[ÉE]|D[ÉE]FENSIF|AGRESSIF/i.test(l));
  return [
    {
      label: "Données collectées",
      ok: a.data.length > 0,
      detail: a.data.length ? `${a.data.length} sources/champs` : "Aucune donnée détectée",
    },
    {
      label: "Mécanique stable / contrôlée",
      ok: !!mech && /STABLE|CONTR[ÔO]L[ÉE]/i.test(mech),
      detail: mech ?? "Non renseignée",
    },
    {
      label: "Intention BK équilibrée",
      ok: !!intent && /[ÉE]QUILIBR[ÉE]|D[ÉE]FENSIF/i.test(intent),
      detail: intent ?? "Non renseignée",
    },
    {
      label: "Trap maîtrisé (LOW/MEDIUM)",
      ok: !!a.trapLevel && /LOW|MEDIUM/i.test(a.trapLevel),
      detail: a.trapLevel ? `Niveau ${a.trapLevel}` : "Non évalué",
    },
    {
      label: "Market cleanliness PROPRE",
      ok: !!a.cleanliness && /^PROPRE$/i.test(a.cleanliness.trim()),
      detail: a.cleanliness ?? "Non renseignée",
    },
  ];
}

function computeStructuralScore(a: Analysis): { value: number; max: number } {
  const c = computeCriteria(a);
  return { value: c.filter((x) => x.ok).length, max: c.length };
}

function phaseStyle(p: 0 | 1 | 2) {
  return p === 2
    ? "border-bet/50 bg-bet/10 text-bet"
    : p === 1
      ? "border-banker/50 bg-banker/10 text-banker"
      : "border-border bg-secondary/40 text-muted-foreground";
}

function scoreStyle(value: number, max: number) {
  const ratio = value / max;
  if (ratio >= 0.8) return "border-bet/50 bg-bet/10 text-bet";
  if (ratio >= 0.5) return "border-banker/50 bg-banker/10 text-banker";
  return "border-nobet/40 bg-nobet/10 text-nobet";
}

function AnalysisCard({ a }: { a: Analysis }) {
  const dec = decisionStyle(a.decision);
  const phase = computePhase(a);
  const score = computeStructuralScore(a);
  const cote = a.signal["cote minimum acceptable"] ?? a.signal["cote"];
  const market = a.signal["marché"] ?? a.signal["marche"];
  const selection = a.signal["sélection"] ?? a.signal["selection"];
  const stakeReco =
    a.stake["mise recommandée"] ?? a.stake["mise recommandee"] ?? a.stake["mise"];

  return (
    <Card
      className={`overflow-hidden border bg-card/70 shadow-card backdrop-blur ${
        a.decision === "bet"
          ? "border-bet/40"
          : a.decision === "no_bet" || a.decision === "trap" || a.decision === "pass"
            ? "border-nobet/40"
            : "border-border"
      }`}
    >
      {/* Header */}
      <div className="flex flex-col gap-2 border-b border-border bg-secondary/30 px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-2">
          <Target className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-bold leading-tight">{a.match}</p>
            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              {[a.competition, a.dateTime].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`rounded-sm border px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider ${phaseStyle(phase)}`}
            title="Phase atteinte par l'analyse (0 collecte · 1 lecture marché · 2 décision)"
          >
            Phase {phase}/2
          </span>
          <span
            className={`rounded-sm border px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider ${scoreStyle(score.value, score.max)}`}
            title="Score structurel : nombre de critères validés (données · marché stable · intention équilibrée · trap maîtrisé · cleanliness propre)"
          >
            Score {score.value}/{score.max}
          </span>
          <DecisionDialog a={a} dec={dec} />
        </div>
      </div>


      <CardContent className="space-y-4 p-4">
        {/* Quick facts */}
        {(market || cote || stakeReco) && (
          <div className="grid gap-2 sm:grid-cols-3">
            {market && (
              <Fact label="Marché" value={[market, selection].filter(Boolean).join(" · ")} />
            )}
            {cote && <Fact label="Cote" value={cote} accent="primary" />}
            {stakeReco && <Fact label="Mise" value={stakeReco} accent="banker" />}
          </div>
        )}

        {/* Signals */}
        {a.signals.length > 0 && (
          <Section icon={<Activity className="h-3.5 w-3.5" />} title="Signaux par marché">
            <div className="flex flex-wrap gap-1.5">
              {a.signals.map((s, i) => (
                <span
                  key={i}
                  className={`rounded-sm border px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider ${signalStyle(s.level)}`}
                  title={s.reason}
                >
                  {s.market} · {s.level}
                </span>
              ))}
              {a.cleanliness && (
                <span className="rounded-sm border border-border bg-secondary/40 px-2 py-1 font-mono text-[10px] uppercase tracking-wider">
                  ✅ {a.cleanliness}
                </span>
              )}
            </div>
          </Section>
        )}

        {/* Trap & intention chips */}
        <div className="flex flex-wrap gap-1.5">
          {a.trapLevel && (
            <span
              className={`rounded-sm border px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider ${trapStyle(a.trapLevel)}`}
            >
              ⚠ Trap · {a.trapLevel}
            </span>
          )}
          {a.intention[0] && (
            <span className="rounded-sm border border-border bg-secondary/40 px-2 py-1 font-mono text-[10px] uppercase tracking-wider">
              🧠 {short(a.intention[0])}
            </span>
          )}
        </div>

        {/* Synthesis */}
        {a.synthesis && (
          <Section icon={<Megaphone className="h-3.5 w-3.5" />} title="Synthèse">
            <p className="text-xs leading-relaxed text-foreground/90">{a.synthesis}</p>
          </Section>
        )}

        {/* Details (collapsible-style sections, always shown compact) */}
        {a.data.length > 0 && (
          <DetailList icon={<Newspaper className="h-3.5 w-3.5" />} title="Données" items={a.data} />
        )}
        {a.mechanics.length > 0 && (
          <DetailList icon={<Activity className="h-3.5 w-3.5" />} title="Mécanique" items={a.mechanics} />
        )}
        {a.intention.length > 0 && (
          <DetailList icon={<Brain className="h-3.5 w-3.5" />} title="Intention BK" items={a.intention} />
        )}

      </CardContent>
    </Card>
  );
}

function short(s: string, n = 60) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

function Fact({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: "primary" | "banker";
}) {
  const cls =
    accent === "primary"
      ? "border-primary/30 bg-primary/5 text-primary"
      : accent === "banker"
        ? "border-banker/30 bg-banker/5 text-banker"
        : "border-border bg-background/30 text-foreground";
  return (
    <div className={`rounded-md border px-3 py-2 ${cls}`}>
      <p className="font-mono text-[9px] uppercase tracking-wider opacity-70">{label}</p>
      <p className="mt-0.5 font-mono text-sm font-bold">{value}</p>
    </div>
  );
}

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
        {icon}
        {title}
      </div>
      {children}
    </div>
  );
}

function DetailList({
  icon,
  title,
  items,
}: {
  icon: React.ReactNode;
  title: string;
  items: string[];
}) {
  return (
    <details className="rounded-md border border-border bg-background/30 px-3 py-2">
      <summary className="flex cursor-pointer items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
        {icon}
        {title}
        <span className="ml-auto opacity-60">{items.length}</span>
      </summary>
      <ul className="mt-2 space-y-1 text-xs leading-relaxed text-foreground/90">
        {items.map((it, i) => (
          <li key={i} className="flex gap-2">
            <span className="text-primary">▸</span>
            <span>{it}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function DecisionDialog({
  a,
  dec,
}: {
  a: Analysis;
  dec: ReturnType<typeof decisionStyle>;
}) {
  const criteria = computeCriteria(a);
  const market = a.signal["marché"] ?? a.signal["marche"];
  const selection = a.signal["sélection"] ?? a.signal["selection"];
  const cote = a.signal["cote minimum acceptable"] ?? a.signal["cote"];
  const stakeReco =
    a.stake["mise recommandée"] ?? a.stake["mise recommandee"] ?? a.stake["mise"];
  const trigger = a.signal["condition d'annulation"] ?? a.signal["condition"];

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className={`inline-flex cursor-pointer items-center gap-1 rounded-sm border px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition hover:opacity-80 focus:outline-none focus:ring-2 focus:ring-primary/50 ${dec.cls}`}
          aria-label={`Voir la justification : ${dec.label}`}
        >
          {dec.icon}
          {dec.label}
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-sm border px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider ${dec.cls}`}
            >
              {dec.icon}
              {dec.label}
            </span>
            <span className="truncate">{a.match}</span>
          </DialogTitle>
          <DialogDescription className="font-mono text-[10px] uppercase tracking-wider">
            {[a.competition, a.dateTime].filter(Boolean).join(" · ")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Justification */}
          <section>
            <h4 className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Justification
            </h4>
            {a.synthesis ? (
              <p className="text-sm leading-relaxed">{a.synthesis}</p>
            ) : (
              <p className="text-sm text-muted-foreground">
                Aucune synthèse fournie par l'analyse.
              </p>
            )}
          </section>

          {/* Signal retenu (si BET) */}
          {(market || cote || stakeReco) && (
            <section className="rounded-md border border-border bg-secondary/30 p-3">
              <h4 className="mb-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Signal retenu
              </h4>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                {market && (
                  <>
                    <dt className="text-muted-foreground">Marché</dt>
                    <dd className="font-mono">{[market, selection].filter(Boolean).join(" · ")}</dd>
                  </>
                )}
                {cote && (
                  <>
                    <dt className="text-muted-foreground">Cote min.</dt>
                    <dd className="font-mono">{cote}</dd>
                  </>
                )}
                {stakeReco && (
                  <>
                    <dt className="text-muted-foreground">Mise</dt>
                    <dd className="font-mono">{stakeReco}</dd>
                  </>
                )}
                {trigger && (
                  <>
                    <dt className="text-muted-foreground">Annulation</dt>
                    <dd className="font-mono">{trigger}</dd>
                  </>
                )}
              </dl>
            </section>
          )}

          {/* Critères structurels */}
          <section>
            <h4 className="mb-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Critères structurels ({criteria.filter((c) => c.ok).length}/{criteria.length})
            </h4>
            <ul className="space-y-1.5">
              {criteria.map((c, i) => (
                <li
                  key={i}
                  className={`flex items-start gap-2 rounded-md border px-3 py-2 text-xs ${
                    c.ok
                      ? "border-bet/30 bg-bet/5"
                      : "border-nobet/30 bg-nobet/5"
                  }`}
                >
                  {c.ok ? (
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-bet" />
                  ) : (
                    <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-nobet" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{c.label}</p>
                    {c.detail && (
                      <p className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
                        {c.detail}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
