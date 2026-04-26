export const USDT_WALLET = "TToh2Y4kT7fBW2EKXaLs7mwXGQCE4bfxKj";

export interface Plan {
  id: string;
  label: string;
  duration_days: number;
  amount_usdt: number;
  highlight?: boolean;
}

export const PLANS: Plan[] = [
  { id: "1d", label: "1 Day", duration_days: 1, amount_usdt: 2 },
  { id: "3d", label: "3 Days", duration_days: 3, amount_usdt: 5 },
  { id: "7d", label: "7 Days", duration_days: 7, amount_usdt: 9, highlight: true },
  { id: "1m", label: "1 Month", duration_days: 30, amount_usdt: 30 },
];
