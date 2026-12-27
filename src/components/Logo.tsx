import {cn} from '../lib/utils';

export function TomatoLogo({compact = false, className}: {compact?: boolean; className?: string}) {
  return (
    <span className={cn('inline-flex items-center gap-2 select-none whitespace-nowrap shrink-0', className)}>
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle cx="12" cy="13.5" r="8" fill="#E5484D" />
        <path
          d="M12 5.5C12 3.8 13.4 2.5 15 2.5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M8.5 6.4C10 7.4 14 7.4 15.5 6.4"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.85"
        />
      </svg>
      {!compact && (
        <span className="text-[15px] font-semibold tracking-tight text-ink">
          Tomato Live
        </span>
      )}
    </span>
  );
}
