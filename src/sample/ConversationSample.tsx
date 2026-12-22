import { useCallback, useEffect, useRef, useState } from 'react';
import { ConnectKeysView } from '../components/ConnectKeysView';
import {
  getProviderName,
  type ProviderId,
  type ProviderRole,
} from '../constants/providers';
import { useHistorySync } from '../hooks/useHistorySync';
import { createSampleState } from './data';
import {
  advanceTo,
  getPlan,
  prepareAhead,
  replayNine,
  savePlanDraft,
  sendDraft,
  summariseRun,
  withdrawStale,
} from './logic';
import { SampleChat } from './SampleChat';
import { SamplePrototypeSheet } from './SamplePrototypeSheet';
import {
  SampleMemoriesView,
  SampleMemoryView,
  SamplePageView,
  SamplePlansView,
  SamplePlanView,
  SampleSettingsView,
  SampleSourceView,
  SampleWhyView,
} from './SampleViews';
import { clearSampleState, loadSampleState, saveSampleState } from './storage';
import type {
  SampleChatPosition,
  SampleFrame,
  SamplePlanId,
  SampleReplyDraft,
  SampleState,
} from './types';

interface ConversationSampleProps {
  onLeave: () => void;
}

/**
 * The separate Conversation sample. It holds its own state under its own storage key and
 * has no access to the owner's session. No timers, notifications or network calls.
 */
export function ConversationSample({ onLeave }: ConversationSampleProps) {
  const [state, setState] = useState<SampleState>(() => loadSampleState());
  const stateRef = useRef(state);
  const [saveFailed, setSaveFailed] = useState(false);
  const [prototypeOpen, setPrototypeOpen] = useState(false);
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  const [planNotice, setPlanNotice] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  /** Control to focus after the next screen change. Null focuses the screen's heading. */
  const focusRef = useRef<{ key: string | null } | null>(null);
  const [returnedTo, setReturnedTo] = useState<string | null>(null);

  // Saved on every change, so closing the app at any moment loses nothing.
  const update = useCallback((change: (current: SampleState) => SampleState) => {
    const next = change(stateRef.current);
    if (next === stateRef.current) return;
    stateRef.current = next;
    setState(next);
    setSaveFailed(!saveSampleState(next));
  }, []);

  const depth = state.stack.length;
  const frame: SampleFrame | undefined = state.stack[depth - 1];

  const open = useCallback(
    (next: SampleFrame) => {
      focusRef.current = { key: null };
      setReturnedTo(null);
      setPlanNotice(null);
      setPlanError(null);
      update((current) => ({ ...current, stack: [...current.stack, next] }));
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [update]
  );

  const goBack = useCallback(() => {
    const leaving = stateRef.current.stack[stateRef.current.stack.length - 1];
    if (!leaving) return;
    focusRef.current = { key: leaving.opener ?? null };
    setReturnedTo(leaving.screen === 'why' ? leaving.messageId : null);
    setPlanNotice(null);
    setPlanError(null);
    update((current) => ({ ...current, stack: current.stack.slice(0, -1) }));
  }, [update]);

  useHistorySync(depth, goBack);

  // Move focus with the person: to the heading going in, to the control they used coming back.
  useEffect(() => {
    const target = focusRef.current;
    if (!target) return;
    focusRef.current = null;
    const element =
      (target.key &&
        document.querySelector<HTMLElement>(`[data-focus-key="${CSS.escape(target.key)}"]`)) ||
      document.getElementById('sample-heading');
    element?.focus({ preventScroll: true });
    if (target.key) element?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
  }, [depth]);

  const changeDraft = useCallback(
    (patch: Partial<SampleReplyDraft>) =>
      update((current) => ({ ...current, draft: { ...current.draft, ...patch } })),
    [update]
  );

  const rememberPosition = useCallback(
    (chatPosition: SampleChatPosition | null) =>
      update((current) =>
        JSON.stringify(current.chatPosition) === JSON.stringify(chatPosition)
          ? current
          : { ...current, chatPosition }
      ),
    [update]
  );

  const send = () => {
    const result = sendDraft(stateRef.current);
    if (result.status === 'needs-connection') {
      setChatNotice('Choose a sample Chat connection to send. Your reply is saved here.');
      open({ screen: 'connect', role: 'chat' });
    } else if (result.status === 'sent') {
      setChatNotice(null);
      setReturnedTo(null);
      update(() => result.state);
    }
  };

  const assignRole = (role: ProviderRole, providerId: ProviderId): boolean => {
    update((current) => ({
      ...current,
      providers: { ...current.providers, [role]: providerId },
    }));
    if (role === 'chat') {
      setChatNotice(
        `Chat connected with ${getProviderName(providerId)} (sample). Your reply wasn’t sent. Tap Send when you’re ready.`
      );
    }
    return true;
  };

  const clearRole = (role: ProviderRole): boolean => {
    update((current) => ({ ...current, providers: { ...current.providers, [role]: null } }));
    return true;
  };

  const editPlan = (id: SamplePlanId, patch: { muted?: boolean; reminder?: boolean }) =>
    update((current) =>
      withdrawStale({
        ...current,
        plans: current.plans.map((plan) => (plan.id === id ? { ...plan, ...patch } : plan)),
      })
    );

  /** Time away ends in Chat at the latest message, like reopening the app. */
  const runTimeAway = (change: (current: SampleState) => SampleState) => {
    setReturnedTo(null);
    update((current) => ({ ...change(current), stack: [], chatPosition: null }));
    const run = stateRef.current.lastRun;
    setChatNotice(run ? summariseRun(run) : null);
    setPrototypeOpen(false);
  };

  const reset = () => {
    clearSampleState();
    const fresh = createSampleState();
    stateRef.current = fresh;
    setState(fresh);
    setSaveFailed(false);
    setChatNotice(null);
    setPlanNotice(null);
    setPlanError(null);
    setReturnedTo(null);
    setPrototypeOpen(false);
  };

  const shared = {
    state,
    onBack: goBack,
    onOpen: open,
    onOpenPrototype: () => setPrototypeOpen(true),
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--color-canvas)] text-[var(--color-ink)]">
      {!frame && (
        <SampleChat
          state={state}
          notice={chatNotice}
          saveFailed={saveFailed}
          highlightId={returnedTo}
          onChangeDraft={changeDraft}
          onSend={send}
          onDismissNotice={() => setChatNotice(null)}
          onRememberPosition={rememberPosition}
          onOpenWhy={(messageId) =>
            open({ screen: 'why', messageId, opener: `message-${messageId}` })
          }
          onOpenSource={(messageId, opener) => open({ screen: 'source', messageId, opener })}
          onOpenPage={() => open({ screen: 'page', opener: 'page' })}
          onOpenSettings={() => open({ screen: 'settings', opener: 'settings' })}
          onOpenPrototype={() => setPrototypeOpen(true)}
        />
      )}
      {frame?.screen === 'why' && <SampleWhyView {...shared} messageId={frame.messageId} />}
      {frame?.screen === 'memory' && <SampleMemoryView {...shared} memoryId={frame.memoryId} />}
      {frame?.screen === 'source' && (
        <SampleSourceView state={state} onBack={goBack} messageId={frame.messageId} />
      )}
      {frame?.screen === 'page' && <SamplePageView {...shared} />}
      {frame?.screen === 'memories' && (
        <SampleMemoriesView
          {...shared}
          query={frame.query}
          onChangeQuery={(query) =>
            update((current) => ({
              ...current,
              stack: [...current.stack.slice(0, -1), { ...frame, query }],
            }))
          }
        />
      )}
      {frame?.screen === 'plans' && <SamplePlansView {...shared} />}
      {frame?.screen === 'plan' && (
        <SamplePlanView
          {...shared}
          key={frame.planId}
          planId={frame.planId}
          notice={planNotice}
          error={planError}
          onEditWhen={(planId, when) => {
            setPlanNotice(null);
            setPlanError(null);
            update((current) => {
              const plan = getPlan(current, planId);
              const unchanged = when.date === plan.date && when.time === plan.time;
              return { ...current, planDraft: unchanged ? null : { planId, ...when } };
            });
          }}
          onSaveWhen={() => {
            const result = savePlanDraft(stateRef.current);
            if (!result.ok) {
              setPlanError(result.message);
              return;
            }
            setPlanError(null);
            setPlanNotice(result.message);
            update(() => result.state);
          }}
          onCancelWhen={() => {
            setPlanError(null);
            update((current) => ({ ...current, planDraft: null }));
          }}
          onToggleMuted={(planId) => {
            setPlanNotice(null);
            editPlan(planId, { muted: !getPlan(stateRef.current, planId).muted });
          }}
          onToggleReminder={(planId) => {
            setPlanNotice(null);
            editPlan(planId, { reminder: !getPlan(stateRef.current, planId).reminder });
          }}
        />
      )}
      {frame?.screen === 'settings' && (
        <SampleSettingsView
          {...shared}
          onChange={(patch) => update((current) => withdrawStale({ ...current, ...patch }))}
        />
      )}
      {frame?.screen === 'connect' && (
        <ConnectKeysView
          assignments={state.providers}
          initialRole={frame.role}
          saveError={null}
          onAssignRole={assignRole}
          onClearRole={clearRole}
          onReturn={goBack}
          onOpenPrototype={() => setPrototypeOpen(true)}
        />
      )}

      <SamplePrototypeSheet
        open={prototypeOpen}
        state={state}
        onClose={() => setPrototypeOpen(false)}
        onPrepare={() => update(prepareAhead)}
        onAdvance={(to) => runTimeAway((current) => advanceTo(current, to))}
        onReplay={() => runTimeAway(replayNine)}
        onReset={reset}
        onLeave={onLeave}
      />
    </div>
  );
}
