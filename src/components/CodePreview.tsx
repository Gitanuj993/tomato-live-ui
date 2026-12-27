import {useState} from 'react';
import {Check, Copy} from 'lucide-react';
import {cn, safeJsonStringify} from '../lib/utils';

export function CodePreview({
  title,
  value,
  language = 'json',
  maxHeight = 'max-h-72',
  className,
}: {
  title?: string;
  value: unknown;
  language?: 'json' | 'bash' | 'text';
  maxHeight?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const text = typeof value === 'string' ? value : safeJsonStringify(value, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  };

  return (
    <div className={cn('rounded-[10px] border border-border bg-surface overflow-hidden', className)}>
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-1.5">
        <span className="text-[12px] font-medium text-ink-secondary">
          {title ?? language.toUpperCase()}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[12px] text-ink-secondary hover:bg-surface-elevated hover:text-ink transition-colors"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy
            </>
          )}
        </button>
      </div>
      <pre
        className={cn(
          'overflow-auto p-3 font-mono text-[12px] leading-5 text-ink whitespace-pre-wrap break-all',
          maxHeight,
        )}
      >
        <code>{text}</code>
      </pre>
    </div>
  );
}
