import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import { NavBar, Footer } from "@/components/NavBar";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/history")({
  component: HistoryPage,
});

interface ScanRow {
  id: string;
  target_date: string;
  result: string;
  created_at: string;
}

function HistoryPage() {
  const t = useT();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [scans, setScans] = useState<ScanRow[]>([]);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("scans")
      .select("id, target_date, result, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data }) => setScans(data ?? []));
  }, [user]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <NavBar />
      <main className="mx-auto max-w-4xl px-3 py-6 sm:px-4 sm:py-8">
        <h1 className="mb-6 font-mono text-xl font-bold sm:text-2xl">
          &gt; <span className="text-primary">{t("hist.title")}</span>
        </h1>
        {scans.length === 0 && (
          <Card className="border-dashed border-border bg-transparent">
            <CardContent className="p-10 text-center font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
              {t("hist.empty")}
            </CardContent>
          </Card>
        )}
        <div className="space-y-2">
          {scans.map((s) => {
            const isOpen = open === s.id;
            return (
              <Card key={s.id} className="border-border bg-card/60">
                <button
                  onClick={() => setOpen(isOpen ? null : s.id)}
                  className="flex w-full items-center justify-between p-4 text-left"
                >
                  <div>
                    <div className="font-mono text-sm font-medium uppercase">{s.target_date.replace(/_/g, " ")}</div>
                    <div className="font-mono text-[11px] text-muted-foreground">
                      {new Date(s.created_at).toLocaleString()}
                    </div>
                  </div>
                  <span className="font-mono text-xs text-primary">{isOpen ? "—" : "+"}</span>
                </button>
                {isOpen && (
                  <CardContent className="border-t border-border pt-4">
                    <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap break-words font-mono text-[12px] leading-relaxed">
                      {s.result}
                    </pre>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      </main>
      <Footer />
    </div>
  );
}
