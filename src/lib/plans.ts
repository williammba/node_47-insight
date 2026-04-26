export const USDT_WALLET = "TToh2Y4kT7fBW2EKXaLs7mwXGQCE4bfxKj";

export interface Plan {
  id: string;
  label: string;
  duration_days: number;
  amount_usdt: number;
  fcfa: string;
  duration_label: string;
  perks: string[];
  badge?: string;
  highlight?: boolean;
  popular?: boolean;
}

export const PLANS: Plan[] = [
  {
    id: "1d",
    label: "DÉCOUVERTE",
    duration_days: 1,
    amount_usdt: 2,
    fcfa: "≈ 1 000 FCFA",
    duration_label: "24 heures",
    perks: ["2 scans / jour", "Accès complet au moteur", "Support par e-mail"],
  },
  {
    id: "3d",
    label: "WEEKEND",
    duration_days: 3,
    amount_usdt: 5,
    fcfa: "≈ 2 500 FCFA",
    duration_label: "3 jours",
    badge: "Économie 17%",
    perks: ["2 scans / jour", "Couvre tout le weekend", "Support prioritaire"],
  },
  {
    id: "7d",
    label: "HEBDO",
    duration_days: 7,
    amount_usdt: 10,
    fcfa: "≈ 5 000 FCFA",
    duration_label: "7 jours",
    badge: "Le plus populaire",
    popular: true,
    perks: ["2 scans / jour", "Une semaine complète", "Top picks quotidiens", "Méthodologie complète"],
  },
  {
    id: "1m",
    label: "PRO",
    duration_days: 30,
    amount_usdt: 35,
    fcfa: "≈ 20 000 FCFA",
    duration_label: "1 mois",
    badge: "Meilleur tarif",
    highlight: true,
    perks: ["2 scans / jour", "30 jours d'analyses", "Top picks quotidiens", "Support prioritaire"],
  },
];
