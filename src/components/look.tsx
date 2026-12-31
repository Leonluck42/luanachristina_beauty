export function EyeMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 78" className={className} aria-hidden="true">
      <path d="M12 52 C58 6 162 6 208 52" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M36 50 C74 24 146 24 184 50" fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.45" />
      <circle cx="110" cy="46" r="7" fill="currentColor" />
    </svg>
  );
}

export function LookPanel({ kind }: { kind: "cilios" | "maquiagem" | "sobrancelhas" }) {
  if (kind === "cilios") return <div className="lash-fan h-full w-full" />;
  if (kind === "sobrancelhas") return <div className="brow-arc h-full w-full bg-blush" />;
  return <div className="glam-wash h-full w-full" />;
}
