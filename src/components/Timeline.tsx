import {formatTime} from '../lib/utils';
import type {ObservedOrderEvent} from '../types/domain';

export function Timeline({
  events,
  emptyMessage = 'No changes observed in this browser session yet.',
}: {
  events: ObservedOrderEvent[];
  emptyMessage?: string;
}) {
  if (events.length === 0) {
    return <p className="text-[13px] text-ink-secondary">{emptyMessage}</p>;
  }

  return (
    <ol className="relative flex flex-col gap-3 border-l border-border pl-4 ml-1.5">
      {events.map((evt) => (
        <li key={evt.id} className="relative">
          <span
            aria-hidden="true"
            className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full border border-border-strong bg-surface-elevated"
          />
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <p className="text-[13px] font-medium text-ink">{evt.label}</p>
            <time
              dateTime={evt.timestamp}
              className="font-mono text-[11px] text-ink-muted tabular-nums"
            >
              {formatTime(evt.timestamp)}
            </time>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-ink-secondary">
            {evt.detail && <span>{evt.detail}</span>}
            {evt.detail && <span aria-hidden="true">·</span>}
            <span className="capitalize">
              {evt.source === 'sse'
                ? 'Live stream'
                : evt.source === 'demo'
                  ? 'Demo fixture'
                  : 'Observed this session'}
            </span>
          </div>
        </li>
      ))}
    </ol>
  );
}
