import type { ProviderId } from '../constants/providers';
import type { SampleTime } from './clock';

export type SamplePlanId = 'interview' | 'practice';

/** What Mina drew on for one message. Shown by "Why they said this". */
export interface SampleWhy {
  note: string;
  memoryIds: string[];
  planId?: SamplePlanId;
  answersId?: string;
}

export interface SampleMessage {
  id: string;
  role: 'user' | 'companion';
  text: string;
  at: SampleTime;
  quotedId?: string;
  photo?: boolean;
  why?: SampleWhy;
  /** Absent for the opening conversation. */
  origin?: 'sent' | 'reply' | 'outreach';
  providerLabel?: string;
}

export interface SampleMemory {
  id: string;
  text: string;
  kind: 'told' | 'guess';
  pinned: boolean;
  topics: string[];
  sourceIds: string[];
}

export interface SamplePlan {
  id: SamplePlanId;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM */
  time: string;
  /** Stops check-ins Mina would start about this plan. */
  muted: boolean;
  /** A reminder the user asked for. Independent of any other plan. */
  reminder: boolean;
  sourceId: string;
}

export interface SampleReplyDraft {
  text: string;
  quotedId: string | null;
  photo: boolean;
}

export type SampleOutreachKind = 'reminder' | 'check-in';

/** A message written ahead. Nothing here is ever scheduled on the phone. */
export interface SamplePrepared {
  key: string;
  planId: SamplePlanId;
  kind: SampleOutreachKind;
  dueAt: SampleTime;
  text: string;
}

export type SampleFix = 'connect' | 'settings' | 'plan';

export interface SampleRunRow {
  planId: SamplePlanId;
  label: string;
  outcome: string;
  fix?: SampleFix;
}

export interface SampleRun {
  title: string;
  summary: string;
  rows: SampleRunRow[];
}

export interface SamplePlanDraft {
  planId: SamplePlanId;
  date: string;
  time: string;
}

/** One step away from Chat. `opener` names the control to return focus to on Back. */
export type SampleFrame = { opener?: string } & (
  | { screen: 'why'; messageId: string }
  | { screen: 'memory'; memoryId: string }
  | { screen: 'source'; messageId: string }
  | { screen: 'page' }
  | { screen: 'memories'; query: string }
  | { screen: 'plans' }
  | { screen: 'plan'; planId: SamplePlanId }
  | { screen: 'settings' }
  | { screen: 'connect'; role: 'chat' | null }
);

export interface SampleChatPosition {
  messageId: string;
  offset: number;
}

export interface SampleState {
  schemaVersion: 1;
  buildId: string;
  now: SampleTime;
  messages: SampleMessage[];
  memories: SampleMemory[];
  plans: SamplePlan[];
  draft: SampleReplyDraft;
  providers: { chat: ProviderId | null; help: ProviderId | null };
  textsFirst: boolean;
  backgroundWork: boolean;
  /** HH:MM, or empty for no quiet hours. */
  quietFrom: string;
  quietUntil: string;
  prepared: SamplePrepared[];
  lastRun: SampleRun | null;
  planDraft: SamplePlanDraft | null;
  stack: SampleFrame[];
  chatPosition: SampleChatPosition | null;
}
