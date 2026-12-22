import { useEffect, useRef } from 'react';
import { Search } from 'lucide-react';
import { SampleAvatar } from '../components/SampleAvatar';
import { getProviderSummaryText } from '../utils/companionLogic';
import { formatTimeLabel } from '../constants/schedule';
import { formatFullDate, formatStamp, isSampleClock, isSampleDate } from './clock';
import {
  formatPlanWhen,
  getMessage,
  getPlan,
  getReminderStatus,
  hasQuietHoursClash,
  planTime,
  searchMemories,
} from './logic';
import { SampleThread, speakerOf } from './SampleThread';
import type {
  SampleFrame,
  SampleMemory,
  SamplePlan,
  SamplePlanId,
  SampleState,
} from './types';
import {
  SAMPLE_INPUT_CLASS,
  SAMPLE_LINK_CLASS,
  SampleHeader,
  SampleRow,
  SampleScreen,
  SampleSection,
  SampleSwitch,
} from './ui';

interface SampleViewProps {
  state: SampleState;
  onBack: () => void;
  onOpen: (frame: SampleFrame) => void;
  onOpenPrototype: () => void;
}

function describeMemory(memory: SampleMemory): string {
  const messages = `${memory.sourceIds.length} messages`;
  return [
    memory.kind === 'told' ? 'You told Mina' : 'Mina’s guess',
    messages,
    memory.pinned ? 'Pinned' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

function describePlan(state: SampleState, plan: SamplePlan): string {
  const parts = [formatPlanWhen(plan)];
  if (plan.muted) parts.push('Muted');
  if (plan.id === 'practice') {
    const status = getReminderStatus(state).kind;
    parts.push(
      status === 'delivered'
        ? 'Reminder delivered'
        : status === 'ready'
          ? 'Reminder ready'
          : plan.reminder
            ? 'Reminder requested'
            : 'No reminder'
    );
  } else if (planTime(plan) <= state.now) {
    parts.push('Date has passed');
  }
  if (state.planDraft?.planId === plan.id) parts.push('Unsaved change');
  return parts.join(' · ');
}

/* ───────────── Why they said this ───────────── */

export function SampleWhyView({
  state,
  messageId,
  onBack,
  onOpen,
}: SampleViewProps & { messageId: string }) {
  const message = getMessage(state, messageId);
  const why = message?.why;
  const memories = state.memories.filter((memory) => why?.memoryIds.includes(memory.id));
  const answered = getMessage(state, why?.answersId);
  const plan = why?.planId ? getPlan(state, why.planId) : null;

  return (
    <SampleScreen
      title={message?.origin === 'outreach' ? 'Why they wrote first' : 'Why they said this'}
      onBack={onBack}
    >
      {message && why ? (
        <>
          <section className="space-y-3">
            <p className="text-xs text-[var(--color-ink-muted)] tabular-nums">
              Mina · {formatStamp(message.at)}
            </p>
            <blockquote className="text-lg leading-relaxed text-[var(--color-ink)]">
              “{message.text}”
            </blockquote>
            <p className="text-[0.9375rem] leading-relaxed text-[var(--color-ink-muted)]">{why.note}</p>
          </section>

          {memories.length > 0 && (
            <SampleSection title="What she remembered">
              {memories.map((memory) => (
                <SampleRow
                  key={memory.id}
                  focusKey={`memory-${memory.id}`}
                  title={memory.text}
                  detail={describeMemory(memory)}
                  onClick={() =>
                    onOpen({
                      screen: 'memory',
                      memoryId: memory.id,
                      opener: `memory-${memory.id}`,
                    })
                  }
                />
              ))}
            </SampleSection>
          )}

          {plan && (
            <SampleSection title="The plan behind it">
              <SampleRow
                focusKey={`plan-${plan.id}`}
                title={plan.title}
                detail={describePlan(state, plan)}
                onClick={() =>
                  onOpen({ screen: 'plan', planId: plan.id, opener: `plan-${plan.id}` })
                }
              />
            </SampleSection>
          )}

          {answered && (
            <SampleSection title="What she was answering">
              <SampleRow
                focusKey={`source-${answered.id}`}
                title={answered.text || 'Photo'}
                detail={`${speakerOf(answered)} · ${formatStamp(answered.at)}`}
                onClick={() =>
                  onOpen({
                    screen: 'source',
                    messageId: answered.id,
                    opener: `source-${answered.id}`,
                  })
                }
              />
            </SampleSection>
          )}
        </>
      ) : (
        <p className="text-[0.9375rem] leading-relaxed text-[var(--color-ink-muted)]">
          This message is no longer in the sample.
        </p>
      )}
    </SampleScreen>
  );
}

/* ───────────── What they remember ───────────── */

export function SampleMemoriesView({
  state,
  query,
  onBack,
  onOpen,
  onOpenPrototype,
  onChangeQuery,
}: SampleViewProps & { query: string; onChangeQuery: (query: string) => void }) {
  const results = searchMemories(state.memories, query);
  return (
    <SampleScreen title="What they remember" onBack={onBack} onOpenPrototype={onOpenPrototype}>
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--color-ink-muted)]"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Search what Mina remembers"
          value={query}
          onChange={(event) => onChangeQuery(event.target.value)}
          placeholder="Search"
          className={`${SAMPLE_INPUT_CLASS} pl-10`}
        />
      </div>
      {results.length > 0 ? (
        <SampleSection title="About you">
          {results.map((memory) => (
            <SampleRow
              key={memory.id}
              focusKey={`memory-${memory.id}`}
              title={memory.text}
              detail={describeMemory(memory)}
              onClick={() =>
                onOpen({ screen: 'memory', memoryId: memory.id, opener: `memory-${memory.id}` })
              }
            />
          ))}
        </SampleSection>
      ) : (
        <div className="space-y-1">
          <p className="text-[0.9375rem] text-[var(--color-ink)]">Nothing matches “{query.trim()}”.</p>
          <button type="button" onClick={() => onChangeQuery('')} className={SAMPLE_LINK_CLASS}>
            Clear search
          </button>
        </div>
      )}
    </SampleScreen>
  );
}

export function SampleMemoryView({
  state,
  memoryId,
  onBack,
  onOpen,
}: SampleViewProps & { memoryId: string }) {
  const memory = state.memories.find((item) => item.id === memoryId);
  if (!memory) {
    return (
      <SampleScreen title="Memory" onBack={onBack}>
        <p className="text-[0.9375rem] text-[var(--color-ink-muted)]">
          This memory is no longer in the sample.
        </p>
      </SampleScreen>
    );
  }
  return (
    <SampleScreen title="Memory" onBack={onBack}>
      <section className="space-y-3">
        <p
          className="text-2xl leading-snug tracking-tight text-[var(--color-ink)]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {memory.text}
        </p>
        <p className="text-[0.8125rem] leading-relaxed text-[var(--color-ink-muted)]">
          {memory.kind === 'told'
            ? `You told Mina.${memory.pinned ? ' Pinned, so it comes to mind first and doesn’t fade.' : ''}`
            : 'Mina’s guess. She worked this out herself and only you can confirm it.'}
        </p>
      </section>
      <SampleSection title="Where it came from">
        {memory.sourceIds.map((id) => {
          const source = getMessage(state, id);
          if (!source) return null;
          return (
            <SampleRow
              key={id}
              focusKey={`source-${id}`}
              title={source.text}
              detail={`${speakerOf(source)} · ${formatStamp(source.at)}`}
              onClick={() => onOpen({ screen: 'source', messageId: id, opener: `source-${id}` })}
            />
          );
        })}
      </SampleSection>
    </SampleScreen>
  );
}

/* ───────────── The original in the conversation ───────────── */

export function SampleSourceView({
  state,
  messageId,
  onBack,
}: Pick<SampleViewProps, 'state' | 'onBack'> & { messageId: string }) {
  const scrollerRef = useRef<HTMLElement>(null);
  const source = getMessage(state, messageId);

  useEffect(() => {
    scrollerRef.current
      ?.querySelector(`[data-message-id="${messageId}"]`)
      ?.scrollIntoView({ block: 'center', behavior: 'auto' });
  }, [messageId]);

  return (
    <div className="pt-safe pb-safe mx-auto flex h-[100dvh] w-full max-w-[460px] flex-col">
      <SampleHeader title="Original message" onBack={onBack} />
      {source && (
        <p className="shrink-0 border-b border-[var(--color-hairline)] bg-[var(--color-surface-subtle)] px-4 py-2.5 text-center text-xs text-[var(--color-ink-muted)] tabular-nums">
          {speakerOf(source)} · {formatStamp(source.at)}
        </p>
      )}
      <main ref={scrollerRef} className="min-h-0 flex-1 overflow-y-auto">
        <SampleThread messages={state.messages} highlightId={messageId} />
      </main>
    </div>
  );
}

/* ───────────── Mina's page ───────────── */

export function SamplePageView({ state, onBack, onOpen, onOpenPrototype }: SampleViewProps) {
  return (
    <SampleScreen title="Mina" onBack={onBack} onOpenPrototype={onOpenPrototype}>
      <section className="flex items-center gap-4">
        <SampleAvatar pictureId="pine" name="Mina" size="lg" />
        <p
          className="text-2xl tracking-tight text-[var(--color-ink)]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Mina
        </p>
      </section>
      <SampleSection
        title="You two"
        intro="This sample covers memories and follow-ups. The rest of a companion’s page is in your own session."
      >
        <SampleRow
          focusKey="memories"
          title="What they remember"
          detail={`${state.memories.length} memories`}
          onClick={() => onOpen({ screen: 'memories', query: '', opener: 'memories' })}
        />
        <SampleRow
          focusKey="plans"
          title="Things to follow up"
          detail={`${state.plans.length} open`}
          onClick={() => onOpen({ screen: 'plans', opener: 'plans' })}
        />
      </SampleSection>
    </SampleScreen>
  );
}

/* ───────────── Things to follow up ───────────── */

export function SamplePlansView({ state, onBack, onOpen, onOpenPrototype }: SampleViewProps) {
  const plans = [...state.plans].sort((a, b) => planTime(a).localeCompare(planTime(b)));
  return (
    <SampleScreen title="Things to follow up" onBack={onBack} onOpenPrototype={onOpenPrototype}>
      <SampleSection title="Your things">
        {plans.map((plan) => (
          <SampleRow
            key={plan.id}
            focusKey={`plan-${plan.id}`}
            title={plan.title}
            detail={describePlan(state, plan)}
            onClick={() => onOpen({ screen: 'plan', planId: plan.id, opener: `plan-${plan.id}` })}
          />
        ))}
      </SampleSection>
    </SampleScreen>
  );
}

export function SamplePlanView({
  state,
  planId,
  notice,
  error,
  onBack,
  onOpen,
  onEditWhen,
  onSaveWhen,
  onCancelWhen,
  onToggleMuted,
  onToggleReminder,
}: SampleViewProps & {
  planId: SamplePlanId;
  notice: string | null;
  error: string | null;
  onEditWhen: (planId: SamplePlanId, when: { date: string; time: string }) => void;
  onSaveWhen: () => void;
  onCancelWhen: () => void;
  onToggleMuted: (planId: SamplePlanId) => void;
  onToggleReminder: (planId: SamplePlanId) => void;
}) {
  const plan = getPlan(state, planId);
  const source = getMessage(state, plan.sourceId);
  const edit = state.planDraft?.planId === planId ? state.planDraft : null;
  const when = edit ?? plan;
  const understood = isSampleDate(when.date) && isSampleClock(when.time);
  const reminder = planId === 'practice' ? getReminderStatus(state) : null;
  const clash = planId === 'practice' && hasQuietHoursClash(state);
  const timeRef = useRef<HTMLInputElement>(null);

  return (
    <SampleScreen title={plan.title} onBack={onBack}>
      <section className="space-y-3" aria-label="When">
        <p
          className="text-2xl leading-snug tracking-tight text-[var(--color-ink)] tabular-nums"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {formatFullDate(plan.date)},{' '}
          <span className="whitespace-nowrap">{formatTimeLabel(plan.time)}</span>
        </p>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3">
          <label className="block space-y-1.5 text-xs font-semibold text-[var(--color-ink)]">
            <span className="block">Date</span>
            <input
              type="date"
              value={when.date}
              onChange={(event) =>
                onEditWhen(planId, { date: event.target.value, time: when.time })
              }
              className={SAMPLE_INPUT_CLASS}
            />
          </label>
          <label className="block space-y-1.5 text-xs font-semibold text-[var(--color-ink)]">
            <span className="block">Time</span>
            <input
              ref={timeRef}
              type="time"
              value={when.time}
              onChange={(event) =>
                onEditWhen(planId, { date: when.date, time: event.target.value })
              }
              className={SAMPLE_INPUT_CLASS}
            />
          </label>
        </div>
        {error && (
          <p role="alert" className="text-[0.8125rem] font-medium text-[var(--color-danger)]">
            {error}
          </p>
        )}
        {edit && (
          <div className="space-y-3">
            <p className="text-[0.8125rem] leading-relaxed text-[var(--color-ink-muted)]">
              {understood
                ? `Saves as ${formatFullDate(when.date)}, ${formatTimeLabel(when.time)}. Until then ${formatPlanWhen(plan)} stands.`
                : `${formatPlanWhen(plan)} still stands.`}
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onCancelWhen}
                className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-4 text-sm font-medium text-[var(--color-ink)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onSaveWhen}
                className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-[var(--color-accent)] px-4 text-sm font-semibold text-white"
              >
                Save
              </button>
            </div>
          </div>
        )}
        {notice && (
          <p role="status" className="text-[0.8125rem] font-medium text-[var(--color-accent)]">
            {notice}
          </p>
        )}
      </section>

      {planId === 'interview' ? (
        <div className="border-y border-[var(--color-hairline)]">
          <SampleSwitch
            label="Mute check-ins"
            detail={
              plan.muted
                ? 'Mina remembers this and leaves it to you to bring up. Moving the date keeps it muted.'
                : 'Mina may ask how it went that evening.'
            }
            checked={plan.muted}
            onChange={() => onToggleMuted(planId)}
          />
        </div>
      ) : (
        <section className="space-y-3" aria-label="Reminder">
          <div className="border-y border-[var(--color-hairline)]">
            <SampleSwitch
              label="Remind me"
              detail={
                reminder?.kind === 'delivered'
                  ? 'Delivered once.'
                  : reminder?.kind === 'ready'
                    ? `Ready for ${formatTimeLabel(plan.time)}.`
                    : reminder?.kind === 'passed'
                      ? 'This time has passed.'
                      : reminder?.kind === 'waiting'
                        ? 'Allowed, but not prepared yet. Prepare it in Prototype.'
                        : reminder?.kind === 'blocked'
                          ? `Requested, but can’t be sent yet. ${reminder.reason}.`
                          : 'Keep the plan without a message.'
              }
              checked={plan.reminder}
              onChange={() => onToggleReminder(planId)}
            />
          </div>
          {clash && (
            <div className="space-y-2 rounded-2xl border border-[#E9D7B8] bg-[var(--color-caution-soft)] p-4">
              <p className="text-[0.8125rem] leading-relaxed text-[var(--color-caution)]">
                Quiet hours start at {formatTimeLabel(state.quietFrom)}, so this reminder would be
                held back.
              </p>
              <div className="flex flex-wrap gap-x-5">
                <button
                  type="button"
                  onClick={() => timeRef.current?.focus()}
                  className={SAMPLE_LINK_CLASS}
                >
                  Choose another time
                </button>
                <button
                  type="button"
                  onClick={() => onToggleReminder(planId)}
                  className={SAMPLE_LINK_CLASS}
                >
                  Keep plan without reminder
                </button>
                <button
                  type="button"
                  data-focus-key="fix-quiet"
                  onClick={() => onOpen({ screen: 'settings', opener: 'fix-quiet' })}
                  className={SAMPLE_LINK_CLASS}
                >
                  Change quiet hours
                </button>
              </div>
            </div>
          )}
          {reminder?.kind === 'blocked' && reminder.fix === 'connect' && (
            <button
              type="button"
              data-focus-key="fix-reminder"
              onClick={() => onOpen({ screen: 'connect', role: 'chat', opener: 'fix-reminder' })}
              className={SAMPLE_LINK_CLASS}
            >
              Connect Chat
            </button>
          )}
          {reminder?.kind === 'blocked' && reminder.fix === 'settings' && !clash && (
            <button
              type="button"
              data-focus-key="fix-reminder"
              onClick={() => onOpen({ screen: 'settings', opener: 'fix-reminder' })}
              className={SAMPLE_LINK_CLASS}
            >
              Open Settings
            </button>
          )}
        </section>
      )}

      {source && (
        <SampleSection title="Where it came from">
          <SampleRow
            focusKey={`source-${source.id}`}
            title={source.text}
            detail={`${speakerOf(source)} · ${formatStamp(source.at)}`}
            onClick={() =>
              onOpen({ screen: 'source', messageId: source.id, opener: `source-${source.id}` })
            }
          />
        </SampleSection>
      )}
    </SampleScreen>
  );
}

/* ───────────── Settings ───────────── */

export function SampleSettingsView({
  state,
  onBack,
  onOpen,
  onOpenPrototype,
  onChange,
}: SampleViewProps & {
  onChange: (
    patch: Partial<
      Pick<SampleState, 'textsFirst' | 'backgroundWork' | 'quietFrom' | 'quietUntil'>
    >
  ) => void;
}) {
  return (
    <SampleScreen title="Settings" onBack={onBack} onOpenPrototype={onOpenPrototype}>
      <SampleSection title="Models and spending">
        <SampleRow
          focusKey="keys"
          title="Keys"
          detail={getProviderSummaryText(state.providers)}
          onClick={() => onOpen({ screen: 'connect', role: null, opener: 'keys' })}
        />
      </SampleSection>

      <SampleSection title="Messages they start">
        <SampleSwitch
          label="Texting first"
          detail={
            state.textsFirst
              ? 'Mina may send check-ins and reminders you asked for.'
              : 'Mina never starts a conversation, including reminders.'
          }
          checked={state.textsFirst}
          onChange={(textsFirst) => onChange({ textsFirst })}
        />
        <fieldset className="space-y-2 py-4">
          <legend className="float-left mb-2 w-full text-[0.9375rem] font-medium text-[var(--color-ink)]">
            Quiet hours
          </legend>
          <div className="clear-both grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3">
            <label className="block space-y-1.5 text-xs font-semibold text-[var(--color-ink)]">
              <span className="block">From</span>
              <input
                type="time"
                value={state.quietFrom}
                onChange={(event) => onChange({ quietFrom: event.target.value })}
                className={SAMPLE_INPUT_CLASS}
              />
            </label>
            <label className="block space-y-1.5 text-xs font-semibold text-[var(--color-ink)]">
              <span className="block">Until</span>
              <input
                type="time"
                value={state.quietUntil}
                onChange={(event) => onChange({ quietUntil: event.target.value })}
                className={SAMPLE_INPUT_CLASS}
              />
            </label>
          </div>
          <p className="text-[0.8125rem] leading-relaxed text-[var(--color-ink-muted)]">
            {state.quietFrom && state.quietUntil
              ? `Mina won’t start a conversation between ${formatTimeLabel(state.quietFrom)} and ${formatTimeLabel(state.quietUntil)}. You still can.`
              : 'Set both times to use quiet hours.'}
          </p>
        </fieldset>
      </SampleSection>

      <SampleSection title="While the app is closed">
        <SampleSwitch
          label="Background work"
          detail="Lets Chat update memories and write reminders ahead. In the real app these calls may cost money. Here it’s simulated, and nothing runs on this phone."
          checked={state.backgroundWork}
          onChange={(backgroundWork) => onChange({ backgroundWork })}
        />
      </SampleSection>
    </SampleScreen>
  );
}
