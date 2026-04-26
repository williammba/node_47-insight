import { Card, CardContent } from "@/components/ui/card";
import { Trophy, Crown, Target, AlertTriangle, TrendingDown, TrendingUp, Activity, FileText } from "lucide-react";
import { parseScan, decisionKind, trapKind, type MatchCard } from "@/lib/parseScan";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function ScanCards({ text }: { text: string }) {
  const parsed = parseScan(text);
  const [showRaw, setShowRaw] = useState(false);

  const noCards = parsed.cards.length === 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between rounded-md border border-border bg-secondary/40 px-4 py-2.5">
        <span className="font-mono text-xs uppercase tracking-[0.25em] text-primary">
          &gt; Scan Output
        </span>
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] text-muted-foreground">
            {parsed.cards.length} match{parsed.cards.length === 1 ? "" : "es"} · {parsed.topPicks.length} top pick{parsed.topPicks.length === 1 ? "" : "s"}
          </span>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 gap-1.5 px-2 font-mono text-[10px] uppercase tracking-wider"
            onClick={() => setShowRaw((s) => !s)}
          >
            <FileText className="h-3 w-3" />
            {showRaw ? "Hide raw" : "Raw"}
          </Button>
        </div>
      </div>

      {/* Top picks */}
      {parsed.topPicks.length > 0 && (
        <Card className="border-banker/40 bg-gradient-to-br from-banker/10 to-transparent shadow-card">
          <CardContent className="p-5">
            <div className="mb-4 flex items-center gap-2">
              <Trophy className="h-4 w-4 text-banker" />
              <h3 className="font-mono text-xs uppercase tracking-[0.25em] text-banker">Top Picks</h3>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {parsed.topPicks.slice(0, 5).map((pick) => (
                <div
                  key={pick.rank}
                  className="rounded-md border border-banker/30 bg-banker/5 px-3 py-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-banker">
                      {pick.rank === 1 ? "🥇 #1" : pick.rank === 2 ? "🥈 #2" : pick.rank === 3 ? "🥉 #3" : `#${pick.rank}`}
                    </span>
                    {pick.stake && (
                      <span className="rounded-sm bg-banker/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-banker">
                        {pick.stake}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm font-semibold leading-tight">{pick.match}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Banker callout */}
      {parsed.banker && (
        <Card className="border-banker bg-banker/10 shadow-glow">
          <CardContent className="flex items-start gap-3 p-4">
            <Crown className="mt-0.5 h-5 w-5 shrink-0 text-banker" />
            <div className="flex-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-banker">Banker</p>
              <p className="text-base font-bold">{parsed.banker.match}</p>
              {parsed.banker.score && (
                <p className="mt-0.5 font-mono text-xs text-banker/80">Score {parsed.banker.score}</p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Match cards */}
      {parsed.cards.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {parsed.cards.map((card, i) => (
            <MatchCardView key={i} card={card} />
          ))}
        </div>
      )}

      {/* Empty state — show raw output */}
      {noCards && (
        <Card className="border-border bg-card/60">
          <CardContent className="p-5">
            <div className="mb-3 flex items-center gap-2 text-muted-foreground">
              <AlertTriangle className="h-4 w-4" />
              <span className="font-mono text-xs uppercase tracking-wider">No structured cards detected</span>
            </div>
            <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap break-words font-mono text-[13px] leading-relaxed text-muted-foreground">
              {text}
            </pre>
          </CardContent>
        </Card>
      )}

      {/* Raw toggle */}
      {showRaw && !noCards && (
        <Card className="border-border bg-card/80">
          <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-4 py-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">Raw output</span>
          </div>
          <CardContent className="p-0">
            <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap break-words p-5 font-mono text-[12px] leading-relaxed text-muted-foreground">
              {text}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function MatchCardView({ card }: { card: MatchCard }) {
  const dk = decisionKind(card.decision);
  const tk = trapKind(card.trapLevel);

  const decisionStyles =
    dk === "banker"
      ? "border-banker bg-banker/10 text-banker"
      : dk === "bet"
      ? "border-bet bg-bet/10 text-bet"
      : dk === "no_bet"
      ? "border-nobet bg-nobet/10 text-nobet"
      : "border-border bg-secondary/30 text-muted-foreground";

  const trapStyles =
    tk === "high"
      ? "border-nobet/50 bg-nobet/10 text-nobet"
      : tk === "medium"
      ? "border-banker/50 bg-banker/10 text-banker"
      : tk === "low"
      ? "border-bet/50 bg-bet/10 text-bet"
      : "border-border bg-secondary/30 text-muted-foreground";

  const movementIcon = /Drop/i.test(card.oddsMovement ?? "") ? (
    <TrendingDown className="h-3 w-3 text-bet" />
  ) : /Ris/i.test(card.oddsMovement ?? "") ? (
    <TrendingUp className="h-3 w-3 text-nobet" />
  ) : (
    <Activity className="h-3 w-3 text-muted-foreground" />
  );

  return (
    <Card
      className={`overflow-hidden border bg-card/70 shadow-card backdrop-blur transition ${
        dk === "banker"
          ? "border-banker/50"
          : dk === "bet"
          ? "border-bet/40"
          : dk === "no_bet"
          ? "border-nobet/40 opacity-90"
          : "border-border"
      }`}
    >
      <div className="flex items-start justify-between gap-3 border-b border-border bg-secondary/30 px-4 py-3">
        <div className="flex items-start gap-2">
          <Target className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p className="text-sm font-bold leading-tight">{card.match}</p>
        </div>
        <span
          className={`shrink-0 rounded-sm border px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider ${decisionStyles}`}
        >
          {card.decision ?? "—"}
        </span>
      </div>

      <CardContent className="space-y-3 p-4">
        {/* Score + Stake row */}
        <div className="flex items-center justify-between gap-3">
          {card.score && (
            <div className="flex-1 rounded-md border border-primary/30 bg-primary/5 px-3 py-2">
              <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Score</p>
              <p className="font-mono text-base font-bold text-primary">{card.score}</p>
            </div>
          )}
          {card.stake && (
            <div className="flex-1 rounded-md border border-banker/30 bg-banker/5 px-3 py-2">
              <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Stake</p>
              <p className="font-mono text-base font-bold text-banker">{card.stake}</p>
            </div>
          )}
        </div>

        {/* Trap + Bookmaker pills */}
        <div className="flex flex-wrap gap-2">
          {card.trapLevel && (
            <span className={`rounded-sm border px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider ${trapStyles}`}>
              ⚠ Trap · {card.trapLevel}
            </span>
          )}
          {card.bookmaker && (
            <span className="rounded-sm border border-border bg-secondary/40 px-2 py-1 font-mono text-[10px] uppercase tracking-wider">
              🧠 {card.bookmaker}
            </span>
          )}
          {card.market && (
            <span className="rounded-sm border border-border bg-secondary/40 px-2 py-1 font-mono text-[10px] uppercase tracking-wider">
              📈 {card.market}
            </span>
          )}
        </div>

        {/* Detail grid */}
        <dl className="grid grid-cols-2 gap-2 text-xs">
          {card.oddsRating && (
            <Detail label="Odds Rating" value={card.oddsRating} />
          )}
          {card.oddsMovement && (
            <Detail label="Movement" value={card.oddsMovement} icon={movementIcon} />
          )}
          {card.lineup && <Detail label="Lineup" value={card.lineup} fullWidth />}
        </dl>

        {/* Reason */}
        {card.reason && (
          <div className="rounded-md border border-border bg-background/40 p-3">
            <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Reason</p>
            <p className="mt-1 text-xs leading-relaxed text-foreground/90">{card.reason}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Detail({
  label,
  value,
  icon,
  fullWidth,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
  fullWidth?: boolean;
}) {
  return (
    <div className={`rounded-md border border-border bg-background/30 px-2.5 py-1.5 ${fullWidth ? "col-span-2" : ""}`}>
      <dt className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 flex items-center gap-1.5 font-mono text-xs">
        {icon}
        <span className="truncate">{value}</span>
      </dd>
    </div>
  );
}
