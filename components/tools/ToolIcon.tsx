/**
 * One monochrome line icon per tool.
 *
 * The registry's emoji are fine in prose, but a narrow navigation rail needs
 * a consistent optical weight. These are all 24×24, 1.7px stroke, round
 * caps, and inherit colour from the parent, so active / hover / dark states
 * can be driven with CSS instead of swapping assets.
 */

export interface ToolIconProps {
  id: string;
  className?: string;
}

export function ToolIcon({ id, className }: ToolIconProps) {
  const common = {
    className,
    viewBox: "0 0 24 24",
    width: 24,
    height: 24,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    focusable: false,
  };

  switch (id) {
    case "uninstall-preinstalled-apps":
      return (
        <svg {...common}>
          <path d="M4 7h16" />
          <path d="M10 11v6M14 11v6" />
          <path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" />
          <path d="M9 7V4h6v3" />
        </svg>
      );
    case "export-messages":
      return (
        <svg {...common}>
          <path d="M21 12a8.5 8.5 0 0 1-8.5 8.5H7L3 22l1.2-4.4A8.5 8.5 0 1 1 21 12Z" />
          <path d="M12 15.5V8.5M12 8.5l-3 3M12 8.5l3 3" />
        </svg>
      );
    case "identity-editor":
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <circle cx="8.3" cy="11" r="1.5" />
          <path d="M5.8 16c.7-1.3 1.7-2 2.5-2s1.8.7 2.5 2" />
          <path d="M14 10h4M14 14h3" />
        </svg>
      );
    case "property-lab":
      return (
        <svg {...common}>
          <path d="M4 6h8M16 6h4" />
          <circle cx="14" cy="6" r="2" />
          <path d="M4 12h3M11 12h9" />
          <circle cx="9" cy="12" r="2" />
          <path d="M4 18h8M16 18h4" />
          <circle cx="14" cy="18" r="2" />
        </svg>
      );
    case "apk-analyzer":
      return (
        <svg {...common}>
          <path d="M21 8.5 12 3 3 8.5v7L12 21l9-5.5v-7Z" />
          <path d="m3 8.5 9 5.5 9-5.5M12 14v7" />
        </svg>
      );
    case "frequency-lab":
      return (
        <svg {...common}>
          <path d="M4 19V5M4 19h16" />
          <path d="m7 15 3-4 3 3 4-6 2 2" />
        </svg>
      );
    case "database-viewer":
      return (
        <svg {...common}>
          <ellipse cx="12" cy="6" rx="7" ry="3" />
          <path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6" />
          <path d="M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" />
        </svg>
      );
    case "crash-collector":
      return (
        <svg {...common}>
          <path d="M12 4 3 20h18L12 4Z" />
          <path d="M12 9v5" />
          <circle cx="12" cy="17" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      );
    case "network-tools":
      return (
        <svg {...common}>
          <path d="M2.5 9.5a15 15 0 0 1 19 0" />
          <path d="M6 13a9.5 9.5 0 0 1 12 0" />
          <path d="M9.3 16.3a4.7 4.7 0 0 1 5.4 0" />
          <circle cx="12" cy="19" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "battery-doctor":
      return (
        <svg {...common}>
          <rect x="3" y="7" width="16" height="10" rx="2.5" />
          <path d="M21 10v4" />
          <path d="M10 10v4M8 12h4" />
        </svg>
      );
    case "sensor-simulator":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="5.5" />
          <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
          <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
        </svg>
      );
    case "screen-mirror":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="13" rx="2.5" />
          <path d="M8 21h8M12 17v4" />
          <path d="M7.5 8.5h4M7.5 11.5h2.5" />
        </svg>
      );
    case "game-mirror":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="13" rx="2.5" />
          <path d="M8 21h8M12 17v4" />
          <path d="M7.5 10.5h3M9 9v3" />
          <circle cx="15.2" cy="10.6" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "phone-control":
      return (
        <svg {...common}>
          <rect x="6" y="2.5" width="10" height="19" rx="2.5" />
          <path d="M10 18.5h2" />
          <path d="m13.5 11.5 5 2-2 .9-1 2-2-4.9Z" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="7" />
          <path d="M9 12h6M12 9v6" />
        </svg>
      );
  }
}
