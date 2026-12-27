import {
  CheckCircle2,
  CircleDot,
  HelpCircle,
  PackageCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import {getOrderStatusMeta, type StatusTone} from '../lib/status';
import {cn} from '../lib/utils';

const TONE_STYLES: Record<StatusTone, string> = {
  neutral: 'border-border bg-surface text-ink-secondary',
  info: 'border-info-border bg-info-bg text-info',
  warning: 'border-warning-border bg-warning-bg text-warning',
  success: 'border-success-border bg-success-bg text-success',
  danger: 'border-danger-border bg-danger-bg text-danger',
};

function StatusIcon({status}: {status: string}) {
  const norm = status.toUpperCase();
  const cls = 'h-3 w-3 shrink-0';
  if (norm === 'PLACED') return <CircleDot className={cls} aria-hidden="true" />;
  if (norm === 'ACCEPTED') return <CheckCircle2 className={cls} aria-hidden="true" />;
  if (norm === 'READY') return <PackageCheck className={cls} aria-hidden="true" />;
  if (norm === 'PICKED_UP') return <Truck className={cls} aria-hidden="true" />;
  if (norm === 'DELIVERED') return <CheckCircle2 className={cls} aria-hidden="true" />;
  if (norm === 'CANCELLED') return <XCircle className={cls} aria-hidden="true" />;
  return <HelpCircle className={cls} aria-hidden="true" />;
}

export function StatusBadge({
  status,
  showCode = false,
  className,
}: {
  status: string | null | undefined;
  showCode?: boolean;
  className?: string;
}) {
  const meta = getOrderStatusMeta(status);
  return (
    <span
      title={meta.description}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[12px] font-medium leading-4 whitespace-nowrap',
        TONE_STYLES[meta.tone],
        className,
      )}
    >
      <StatusIcon status={meta.value} />
      <span>{showCode ? meta.value : meta.label}</span>
    </span>
  );
}

export function MethodBadge({method}: {method: string}) {
  const upper = method.toUpperCase();
  const style =
    upper === 'GET'
      ? 'border-info-border bg-info-bg text-info'
      : upper === 'POST'
        ? 'border-success-border bg-success-bg text-success'
        : upper === 'DELETE'
          ? 'border-danger-border bg-danger-bg text-danger'
          : 'border-warning-border bg-warning-bg text-warning';
  return (
    <span
      className={cn(
        'inline-flex min-w-[50px] items-center justify-center rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-semibold tracking-tight whitespace-nowrap',
        style,
      )}
    >
      {upper}
    </span>
  );
}
