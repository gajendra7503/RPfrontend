interface LogoMarkProps {
  size?: number;     // px, controls the icon square
  className?: string;
}

interface LogoFullProps {
  size?: number;
  showTagline?: boolean;
  dark?: boolean;    // true = white text (for dark backgrounds)
  className?: string;
}

// ── Icon mark only (the red square with R+chart) ──────────────────────────────
export const LogoMark = ({ size = 36, className = "" }: LogoMarkProps) => (
  <svg
    width={size} height={size}
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
  >
    {/* Rounded square background */}
    <rect width="40" height="40" rx="10" fill="#ED1C25" />

    {/* Bold "R" glyph — drawn as paths for crisp rendering */}
    {/* Vertical stem */}
    <rect x="9" y="9" width="4" height="22" rx="1.5" fill="white" />
    {/* Top bowl top bar */}
    <rect x="9" y="9" width="14" height="4" rx="1.5" fill="white" />
    {/* Bowl right curve — approximated with a rect + rounded right */}
    <rect x="19" y="9" width="4" height="4" rx="1.5" fill="white" />
    {/* Bowl middle connector */}
    <rect x="19" y="17" width="4" height="4" rx="1.5" fill="white" />
    {/* Mid bar */}
    <rect x="9" y="17" width="14" height="4" rx="1.5" fill="white" />
    {/* Leg — diagonal (approximated as a rotated rect via polygon) */}
    <polygon points="21,21 27,31 23,31 17,21" fill="white" />

    {/* Mini chart line — bottom right accent */}
    <polyline
      points="24,33 27,28 30,30 33,24"
      stroke="white"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity="0.7"
    />
    {/* Chart dot */}
    <circle cx="33" cy="24" r="1.5" fill="white" opacity="0.9" />
  </svg>
);

// ── Full logo: mark + wordmark ────────────────────────────────────────────────
export const LogoFull = ({
  size = 36,
  showTagline = false,
  dark = false,
  className = "",
}: LogoFullProps) => (
  <div className={`flex items-center gap-2.5 ${className}`}>
    <LogoMark size={size} />
    <div>
      <p
        className="font-extrabold leading-tight tracking-tight"
        style={{ fontSize: size * 0.44, color: dark ? "#ffffff" : "#1A1D23" }}
      >
        Retire<span style={{ color: "#ED1C25" }}>ment</span>
        <span style={{ color: dark ? "#ffffff" : "#1A1D23" }}> Planner</span>
      </p>
      {showTagline && (
        <p
          className="leading-none mt-0.5"
          style={{
            fontSize: size * 0.28,
            color: dark ? "rgba(255,255,255,0.5)" : "#9CA3AF",
          }}
        >
          Financial Planning Tool
        </p>
      )}
    </div>
  </div>
);

export default LogoFull;
