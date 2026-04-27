import { useEffect, useState } from "react";
import { Progress } from "@/components/ui/progress";
import { Check, Loader2 } from "lucide-react";

export interface ScanPhase {
  id: number;
  label: string;
  /** Approximate seconds this phase typically takes. Used to drive the simulated timeline. */
  weight: number;
}

const DEFAULT_PHASES: ScanPhase[] = [
  { id: 0, label: "Phase 0 · Filtre temporel", weight: 4 },
  { id: 1, label: "Phase 1 · Signaux structurels", weight: 8 },
  { id: 2, label: "Phase 2 · Mouvement de cotes", weight: 8 },
  { id: 3, label: "Phase 3 · Lineup & confirmations", weight: 7 },
  { id: 4, label: "Phase 4 · Pricing bookmaker", weight: 7 },
  { id: 5, label: "Phase 5 · Détection de pièges", weight: 8 },
  { id: 6, label: "Phase 6 · Cross-market consistency", weight: 6 },
  { id: 7, label: "Phase 7 · Validation finale & top picks", weight: 9 },
];

interface ScanProgressProps {
  /** Whether the scan is actively running. When it flips to false, the bar completes. */
  active: boolean;
  /** Optional override of the phase list. */
  phases?: ScanPhase[];
}

/**
 * Visual progress indicator simulating the multi-phase scan pipeline.
 * The backend doesn't stream — we fake a realistic timeline driven by per-phase
 * weights, but cap progress at ~92% until `active` becomes false (then we
 * snap to 100% to show completion).
 */
export function ScanProgress({ active, phases = DEFAULT_PHASES }: ScanProgressProps) {
  const totalWeight = phases.reduce((s, p) => s + p.weight, 0);
  const [elapsed, setElapsed] = useState(0); // seconds since start
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (!active) {
      // On stop: finish the bar at 100% briefly
      setCompleted(true);
      return;
    }
    setCompleted(false);
    setElapsed(0);
    const start = performance.now();
    const id = window.setInterval(() => {
      setElapsed((performance.now() - start) / 1000);
    }, 200);
    return () => window.clearInterval(id);
  }, [active]);

  // Determine current phase index from elapsed seconds — but cap at last phase.
  let acc = 0;
  let currentIdx = 0;
  for (let i = 0; i < phases.length; i++) {
    if (elapsed < acc + phases[i].weight) {
      currentIdx = i;
      break;
    }
    acc += phases[i].weight;
    currentIdx = i; // last one if we overflow
  }

  // Raw progress in % based on time vs total weight, capped at 92 while active.
  const raw = Math.min(100, (elapsed / totalWeight) * 100);
  const value = completed ? 100 : Math.min(92, raw);

  return (
    <div className="mt-4 overflow-hidden rounded-md border border-primary/30 bg-card/50">
      <div className="px-4 pt-3">
        <div className="mb-2 flex items-center justify-between gap-3 font-mono text-[11px] uppercase tracking-[0.2em]">
          <span className="flex items-center gap-2 text-primary">
            {completed ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            {completed ? "Scan terminé" : phases[currentIdx]?.label}
          </span>
          <span className="text-muted-foreground">{Math.floor(value)}%</span>
        </div>
        <Progress value={value} className="h-1.5" />
      </div>

      <ol className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 px-4 pb-3 sm:grid-cols-4">
        {phases.map((p, i) => {
          const done = completed || i < currentIdx;
          const current = !completed && i === currentIdx;
          return (
            <li
              key={p.id}
              className={`flex items-center gap-1.5 truncate font-mono text-[10px] uppercase tracking-wider ${
                done
                  ? "text-primary"
                  : current
                    ? "text-foreground"
                    : "text-muted-foreground/60"
              }`}
              title={p.label}
            >
              <span
                className={`inline-flex h-3 w-3 shrink-0 items-center justify-center rounded-full border ${
                  done
                    ? "border-primary bg-primary/20"
                    : current
                      ? "border-primary"
                      : "border-border"
                }`}
              >
                {done && <Check className="h-2 w-2 text-primary" />}
                {current && (
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                )}
              </span>
              <span className="truncate">P{p.id}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
