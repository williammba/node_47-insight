import logo from "@/assets/logo.png";

export function Logo({ className = "h-10" }: { className?: string }) {
  return <img src={logo} alt="NODE_47 — Scan. Validate. Proceed." className={className} />;
}

export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <div
      className="inline-flex items-center justify-center rounded-md border-2 border-primary font-mono font-bold text-primary"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      N47
    </div>
  );
}
