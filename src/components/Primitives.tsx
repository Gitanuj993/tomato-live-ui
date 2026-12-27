import React from 'react';
import {AlertCircle, Ban, Loader2} from 'lucide-react';
import {cn} from '../lib/utils';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-accent-solid text-white border border-transparent hover:bg-accent-solid-hover disabled:opacity-55',
  secondary:
    'bg-surface-elevated text-ink border border-border hover:bg-surface hover:border-border-strong disabled:opacity-55',
  ghost:
    'bg-transparent text-ink-secondary border border-transparent hover:bg-surface hover:text-ink disabled:opacity-50',
  danger:
    'bg-danger-bg text-danger border border-danger-border hover:opacity-90 disabled:opacity-55',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[12px] gap-1.5',
  md: 'h-9 px-4 text-[13px] gap-2',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {variant = 'secondary', size = 'md', loading = false, disabled, className, children, type = 'button', ...props},
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center rounded-[10px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
});

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function Input({className, ...props}, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        'h-9 w-full rounded-[10px] border border-border bg-surface-elevated px-3 text-[13px] text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none disabled:opacity-60 disabled:bg-surface',
        className,
      )}
      {...props}
    />
  );
});

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({className, ...props}, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(
        'w-full rounded-[10px] border border-border bg-surface-elevated px-3 py-2 text-[13px] text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none disabled:opacity-60 disabled:bg-surface',
        className,
      )}
      {...props}
    />
  );
});

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(function Select({className, children, ...props}, ref) {
  return (
    <select
      ref={ref}
      className={cn(
        'h-9 w-full rounded-[10px] border border-border bg-surface-elevated px-3 text-[13px] text-ink transition-colors duration-150 focus:border-accent focus:outline-none disabled:opacity-60 disabled:bg-surface',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
});

export function Panel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'rounded-[12px] border border-border bg-surface-elevated',
        className,
      )}
    >
      {children}
    </section>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  meta,
}: {
  title: string;
  description?: string;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-5 border-b border-border">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-[20px] sm:text-[24px] font-semibold tracking-tight text-ink">
            {title}
          </h1>
          {meta && <span className="text-[12px] text-ink-secondary">{meta}</span>}
        </div>
        {description && (
          <p className="mt-1 text-[13px] text-ink-secondary max-w-3xl">{description}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      )}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  subtext,
  unavailable = false,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  unavailable?: boolean;
}) {
  return (
    <div className="rounded-[12px] border border-border bg-surface-elevated p-4">
      <p className="text-[12px] font-medium text-ink-secondary">{label}</p>
      <p
        className={cn(
          'mt-2 tabular-nums tracking-tight',
          unavailable ? 'text-[14px] font-medium text-ink-muted' : 'text-[28px] font-semibold leading-8 text-ink',
        )}
      >
        {value}
      </p>
      {subtext && (
        <p className="mt-1.5 text-[12px] text-ink-secondary truncate" title={subtext}>
          {subtext}
        </p>
      )}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ComponentType<{className?: string}>;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-[12px] border border-dashed border-border bg-surface/50 px-6 py-10 text-center',
        className,
      )}
    >
      {Icon && (
        <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-[10px] border border-border bg-surface-elevated text-ink-secondary">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-[14px] font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-md text-[13px] text-ink-secondary">{description}</p>
      {action && <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  );
}

export function UnavailableState({
  title,
  reason,
  action,
}: {
  title: string;
  reason: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-[12px] border border-border bg-surface p-4">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-border bg-surface-elevated text-ink-secondary">
        <Ban className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-ink">{title}</p>
        <p className="mt-0.5 text-[12px] text-ink-secondary">{reason}</p>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load data',
  message,
  onRetry,
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col sm:flex-row sm:items-start gap-3 rounded-[12px] border border-danger-border bg-danger-bg p-4 text-danger',
        className,
      )}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold">{title}</p>
        <p className="mt-0.5 text-[12px] opacity-90">{message}</p>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function Skeleton({className}: {className?: string}) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-[8px] bg-surface-hover', className)}
    />
  );
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-[12px] font-medium text-ink">
        {label}
        {required && <span className="ml-0.5 text-accent" aria-hidden="true">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-[12px] text-ink-muted">{hint}</p>}
      {error && (
        <p role="alert" className="text-[12px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
