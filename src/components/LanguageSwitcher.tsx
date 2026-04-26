import { useI18n } from "@/lib/i18n";
import { Languages } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale } = useI18n();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="sm"
          variant="ghost"
          className="gap-1.5 px-2 font-mono text-[11px] uppercase tracking-wider"
          aria-label="Change language"
        >
          <Languages className="h-4 w-4" />
          <span className={compact ? "hidden sm:inline" : ""}>{locale.toUpperCase()}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[140px]">
        <DropdownMenuItem onSelect={() => setLocale("fr")} className={locale === "fr" ? "font-bold text-primary" : ""}>
          🇫🇷 Français
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setLocale("en")} className={locale === "en" ? "font-bold text-primary" : ""}>
          🇬🇧 English
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
