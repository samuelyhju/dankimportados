interface DankLogoProps {
  className?: string;
  compact?: boolean;
}

export function DankLogo({ className = '', compact = false }: DankLogoProps) {
  return (
    <span className={`inline-flex items-center gap-3 select-none ${className}`}>
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-amber-400/50 bg-zinc-950 text-white shadow-sm">
        <svg
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="h-6 w-6"
        >
          {/* Smartwatch strap top & bottom */}
          <path
            d="M14 5.5H22L23 9.5H13L14 5.5Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
            className="text-zinc-300"
          />
          <path
            d="M13 26.5H23L22 30.5H14L13 26.5Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
            className="text-zinc-300"
          />
          {/* Watch case */}
          <rect
            x="10.5"
            y="9.5"
            width="15"
            height="17"
            rx="4"
            stroke="currentColor"
            strokeWidth="1.75"
            className="text-white"
          />
          {/* Watch crown */}
          <rect
            x="25.8"
            y="14.5"
            width="2.2"
            height="4.5"
            rx="1"
            className="fill-amber-400"
          />
          {/* Subtle dial indicator */}
          <path
            d="M18 14.5V18L20.5 19.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-amber-400"
          />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-lg font-bold tracking-[0.16em] text-white whitespace-nowrap">
          DANK
        </span>
        {!compact && (
          <span className="mt-0.5 text-[10px] font-medium tracking-[0.34em] text-amber-400 whitespace-nowrap">
            IMPORTS
          </span>
        )}
      </span>
    </span>
  );
}
