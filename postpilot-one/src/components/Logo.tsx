/** Eigenständiges Logo: ein zentraler Inhalt verteilt sich auf mehrere Plattformen. */
export function LogoMark({ size = 40, title = "PostPilot One" }: { size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={title}>
      <defs>
        <linearGradient id="ppg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0b2545" />
          <stop offset="1" stopColor="#0f4c5c" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#ppg)" />
      <g stroke="#5eead4" strokeWidth="3" strokeLinecap="round">
        <line x1="32" y1="32" x2="32" y2="12" />
        <line x1="32" y1="32" x2="51" y2="24" />
        <line x1="32" y1="32" x2="46" y2="50" />
        <line x1="32" y1="32" x2="18" y2="50" />
        <line x1="32" y1="32" x2="13" y2="24" />
      </g>
      <g fill="#2dd4bf">
        <circle cx="32" cy="11" r="4.5" />
        <circle cx="52" cy="23.5" r="4.5" />
        <circle cx="46.5" cy="51" r="4.5" />
        <circle cx="17.5" cy="51" r="4.5" />
        <circle cx="12" cy="23.5" r="4.5" />
      </g>
      <circle cx="32" cy="32" r="9.5" fill="#ffffff" />
      <path d="M29 27.5 L37.5 32 L29 36.5 Z" fill="#0f4c5c" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={36} />
      <span className="text-lg font-extrabold tracking-tight text-text">
        PostPilot <span className="text-accent">One</span>
      </span>
    </span>
  );
}
