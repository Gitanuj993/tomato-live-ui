import {useEffect, useRef, useState} from 'react';
import {AlertCircle, Loader2, MessageSquare, RotateCcw, Send} from 'lucide-react';
import {useApp} from '../../app/AppContext';
import {
  Button,
  EmptyState,
  Input,
  PageHeader,
  Panel,
  Textarea,
} from '../../components/Primitives';
import {cn, formatTime, generateUuid} from '../../lib/utils';
import type {AskRequest} from '../../types/domain';

const MAX_QUESTION_LEN = 500;

export function SupportPage() {
  const {
    repos,
    settings,
    trackedOrders,
    supportMessages,
    setSupportMessages,
  } = useApp();

  const [question, setQuestion] = useState('');
  const [orderId, setOrderId] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({behavior: 'smooth', block: 'end'});
  }, [supportMessages, loading]);

  const sendQuestion = async (payload: AskRequest, isRetry = false) => {
    if (loading) return;
    if (!isRetry) {
      setSupportMessages((prev) => [
        ...prev,
        {
          id: generateUuid(),
          role: 'user',
          content: payload.question,
          order_id: payload.order_id,
          timestamp: new Date().toISOString(),
        },
      ]);
      setQuestion('');
    }
    setLoading(true);
    try {
      const response = await repos.support.ask(payload);
      setSupportMessages((prev) => [
        ...prev,
        {
          id: generateUuid(),
          role: 'assistant',
          content: response.answer,
          order_id: response.order_id,
          delay_reason: response.delay_reason,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (error) {
      setSupportMessages((prev) => [
        ...prev,
        {
          id: generateUuid(),
          role: 'error',
          content: error instanceof Error ? error.message : 'Unable to reach POST /api/support/ask.',
          order_id: payload.order_id,
          timestamp: new Date().toISOString(),
          retryPayload: payload,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || trimmed.length > MAX_QUESTION_LEN || settings.demoMode || loading) return;
    void sendQuestion({
      question: trimmed,
      order_id: orderId.trim() ? orderId.trim() : null,
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Customer Support"
        meta="POST /api/support/ask · Session chat history"
        description="Ask operational or delivery support questions with an optional Order ID context. Answers are rendered safely as plain text and include delay_reason when returned."
        actions={
          supportMessages.length > 0 ? (
            <Button size="sm" variant="secondary" onClick={() => setSupportMessages([])}>
              Clear session chat
            </Button>
          ) : undefined
        }
      />

      <Panel className="flex flex-col overflow-hidden min-h-[520px] max-h-[calc(100vh-220px)]">
        {/* Transcript */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col gap-4">
          {supportMessages.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="No messages in this session"
              description="Enter a question below (1–500 characters) and optionally attach a tracked Order ID to query POST /api/support/ask."
              className="my-auto"
            />
          ) : (
            supportMessages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  'flex flex-col max-w-[85%] sm:max-w-[75%]',
                  msg.role === 'user' ? 'self-end items-end' : 'self-start items-start',
                )}
              >
                <div
                  className={cn(
                    'rounded-[12px] border px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap break-words',
                    msg.role === 'user'
                      ? 'border-border-strong bg-surface text-ink'
                      : msg.role === 'error'
                        ? 'border-danger-border bg-danger-bg text-danger'
                        : 'border-border bg-surface-elevated text-ink',
                  )}
                >
                  {msg.role === 'error' ? (
                    <div className="flex flex-col gap-2">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{msg.content}</span>
                      </div>
                      {msg.retryPayload && !settings.demoMode && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void sendQuestion(msg.retryPayload!, true)}
                          className="w-fit"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Retry
                        </Button>
                      )}
                    </div>
                  ) : (
                    <>
                      <p>{msg.content}</p>
                      {msg.delay_reason && (
                        <div className="mt-2 rounded-[8px] border border-warning-border bg-warning-bg px-2.5 py-1.5 text-[12px] text-warning">
                          <span className="font-semibold">Delay reason:</span> {msg.delay_reason}
                        </div>
                      )}
                    </>
                  )}
                </div>
                <span className="mt-1 flex items-center gap-1.5 px-1 text-[11px] text-ink-muted font-mono tabular-nums">
                  <span>{msg.role === 'user' ? 'You' : msg.role === 'error' ? 'Error' : 'Support API'}</span>
                  {msg.order_id && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{msg.order_id}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{formatTime(msg.timestamp)}</span>
                </span>
              </div>
            ))
          )}
          {loading && (
            <div className="self-start inline-flex items-center gap-2 rounded-[12px] border border-border bg-surface px-3.5 py-2.5 text-[13px] text-ink-secondary">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Waiting for response…</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <form onSubmit={handleSubmit} className="border-t border-border bg-surface/50 p-3.5 sm:p-4 flex flex-col gap-3">
          {settings.demoMode && (
            <p className="text-[12px] text-warning">
              Demo Mode is active. Support requests are disabled until Demo Mode is turned off in Settings.
            </p>
          )}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <label htmlFor="support-order-id" className="text-[12px] text-ink-secondary whitespace-nowrap">
              Order ID (optional)
            </label>
            <Input
              id="support-order-id"
              list="tracked-orders-datalist"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="Attach order_id context..."
              disabled={settings.demoMode || loading}
              className="font-mono text-[12px] sm:max-w-xs h-8"
            />
            <datalist id="tracked-orders-datalist">
              {trackedOrders.map((o) => (
                <option key={o.id} value={o.id} />
              ))}
            </datalist>
            <span className="sm:ml-auto font-mono text-[11px] text-ink-muted tabular-nums">
              {question.length} / {MAX_QUESTION_LEN}
            </span>
          </div>

          <div className="flex items-end gap-2">
            <Textarea
              aria-label="Support question"
              rows={2}
              maxLength={MAX_QUESTION_LEN}
              value={question}
              disabled={settings.demoMode || loading}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder="Ask about an order status or delay… (Enter to send, Shift+Enter for new line)"
              className="resize-none"
            />
            <Button
              type="submit"
              variant="primary"
              disabled={!question.trim() || settings.demoMode || loading}
              loading={loading}
              className="h-10"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </Button>
          </div>
        </form>
      </Panel>
    </div>
  );
}
