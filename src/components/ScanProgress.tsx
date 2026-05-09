import { useEffect, useState } from "react";
import { Progress } from "@/components/ui/progress";
import { Check, Loader2 } from "lucide-react";

interface ScanProgressProps {
  /** Whether the scan is actively running. When it flips to false, the bar completes. */
  active: boolean;
  /**
   * Optional server-driven progress as a fraction in [0, 1]. When provided,
   * the bar reflects this value (clamped at 96% until `active` becomes false).
   * No step names or phase indices are exposed to the user.
   */
  progress?: number;
  /** Approximate full-run duration (seconds) for the simulated fallback. */
  estimatedSeconds?: number;
}

/**
 * Generic, anonymous progress indicator. The internal pipeline structure is
 * intentionally hidden from the user — only a percentage is shown.
 */
export function ScanProgress({
  active,
  progress,
  estimatedSeconds = 60,
}: ScanProgressProps) {
  const [elapsed, setElapsed] = useState(0);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (!active) {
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

  let value: number;
  if (typeof progress === "number" && Number.isFinite(progress)) {
    const clamped = Math.max(0, Math.min(1, progress));
    value = completed ? 100 : Math.min(96, clamped * 100);
  } else {
    const raw = Math.min(100, (elapsed / estimatedSeconds) * 100);
    value = completed ? 100 : Math.min(92, raw);
  }

  return (
    <div className="mt-4 overflow-hidden rounded-md border border-primary/30 bg-card/50">
      <div className="px-4 py-3">
        <div className="mb-2 flex items-center justify-between gap-3 font-mono text-[11px] uppercase tracking-[0.2em]">
          <span className="flex items-center gap-2 text-primary">
            {completed ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            {completed ? "Scan terminé" : "Analyse en cours…"}
          </span>
          <span
            className="text-muted-foreground"
            aria-label={`Progression : ${Math.floor(value)}%`}
          >
            {Math.floor(value)}%
          </span>
        </div>
        <Progress value={value} className="h-1.5" />
      </div>
    </div>
  );
}
