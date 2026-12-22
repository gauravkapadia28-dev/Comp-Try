import { Fragment } from 'react';
import { formatTimeLabel } from '../constants/schedule';
import { clockOf, dateOf, formatLongDate, formatShortDate, formatStamp } from './clock';
import type { SampleMessage } from './types';
import { SamplePhoto } from './ui';

export function speakerOf(message: SampleMessage): string {
  return message.role === 'user' ? 'You' : 'Mina';
}

interface SampleThreadProps {
  messages: SampleMessage[];
  /** Marks one message, either the source being read or the reply just returned to. */
  highlightId?: string | null;
  onOpenActions?: (messageId: string) => void;
  onOpenSource?: (messageId: string, openerKey: string) => void;
}

export function SampleThread({
  messages,
  highlightId,
  onOpenActions,
  onOpenSource,
}: SampleThreadProps) {
  return (
    <div className="flex flex-col gap-3 px-4 py-5">
      {messages.map((message, index) => {
        const isUser = message.role === 'user';
        const previous = messages[index - 1];
        const startsDay = !previous || dateOf(previous.at) !== dateOf(message.at);
        const quoted = message.quotedId
          ? messages.find((item) => item.id === message.quotedId)
          : undefined;
        const caption = [
          formatTimeLabel(clockOf(message.at)),
          message.origin === 'outreach' ? 'Sent while you were away' : '',
          message.origin === 'reply'
            ? `Sample reply${message.providerLabel ? ` · ${message.providerLabel}` : ''}`
            : '',
          message.origin === 'reply' || message.origin === 'outreach' ? 'Simulated' : '',
        ].filter(Boolean);

        return (
          <Fragment key={message.id}>
            {startsDay && (
              <h2 className="py-2 text-center text-xs font-medium text-[var(--color-ink-muted)]">
                {formatLongDate(dateOf(message.at))}
              </h2>
            )}
            <div
              data-message-id={message.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[85%] overflow-hidden rounded-2xl ${
                  isUser
                    ? 'bg-[var(--color-accent)] text-white'
                    : 'border border-[var(--color-hairline)] bg-[var(--color-surface)] text-[var(--color-ink)]'
                } ${
                  highlightId === message.id
                    ? 'ring-2 ring-[var(--color-accent)] ring-offset-2 ring-offset-[var(--color-canvas)]'
                    : ''
                }`}
              >
                {quoted && (
                  <button
                    type="button"
                    disabled={!onOpenSource}
                    data-focus-key={`quote-${message.id}`}
                    onClick={() => onOpenSource?.(quoted.id, `quote-${message.id}`)}
                    className="mx-2 mt-2 block min-h-[48px] w-[calc(100%-1rem)] rounded-xl bg-black/15 px-3 py-2 text-left text-[0.8125rem] leading-snug"
                  >
                    <span className="block font-semibold">
                      {speakerOf(quoted)} · {formatShortDate(dateOf(quoted.at))}
                    </span>
                    <span className="mt-0.5 block">{quoted.text}</span>
                  </button>
                )}
                {message.photo && (
                  <SamplePhoto className="mx-2 mt-2 block w-[calc(100%-1rem)] rounded-xl" />
                )}
                {onOpenActions ? (
                  <button
                    type="button"
                    data-focus-key={`message-${message.id}`}
                    aria-haspopup="dialog"
                    aria-label={`${speakerOf(message)}, ${formatStamp(message.at)}: ${
                      message.text || 'Photo'
                    }`}
                    onClick={() => onOpenActions(message.id)}
                    onContextMenu={(event) => {
                      // Holding a message opens the same choices as tapping it.
                      event.preventDefault();
                      onOpenActions(message.id);
                    }}
                    className="block min-h-[44px] w-full px-4 py-2.5 text-left text-[0.9375rem] leading-[1.5] break-words whitespace-pre-wrap select-none focus-visible:outline-offset-[-3px] active:opacity-80"
                  >
                    {message.text || 'Photo'}
                  </button>
                ) : (
                  <p className="px-4 py-2.5 text-[0.9375rem] leading-[1.5] break-words whitespace-pre-wrap">
                    {message.text || 'Photo'}
                  </p>
                )}
              </div>
              <span
                className={`mt-1 px-1 text-xs text-[var(--color-ink-muted)] tabular-nums ${
                  isUser ? 'text-right' : ''
                }`}
              >
                {caption.join(' · ')}
              </span>
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}
