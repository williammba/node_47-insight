import logo from "@/assets/logo.png";

export function Logo({ className = "h-10" }: { className?: string }) {
  return <img src={logo} alt="NODE_47 — Scan. Validate. Proceed." className={className} />;
}

export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <div
      className="inline-flex items-center justify-center rounded-md font-mono font-bold gradient-signal text-primary-foreground"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      47
    </div>
  );
}
