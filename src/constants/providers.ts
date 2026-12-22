export type ProviderId = 'openrouter' | 'deepseek' | 'refuseless';
export type ProviderRole = 'chat' | 'help';

export interface SampleProviderDef {
  id: ProviderId;
  name: string;
  sampleLastFour: string;
  retentionNote: string;
  costNote: string;
}

export const SAMPLE_PROVIDERS: SampleProviderDef[] = [
  {
    id: 'openrouter',
    name: 'OpenRouter',
    sampleLastFour: '4182',
    retentionNote: 'Fixed sample credential only — no real traffic leaves this phone.',
    costNote: 'Simulated locally at zero cost.',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    sampleLastFour: '7934',
    retentionNote: 'Fixed sample credential only — no real traffic leaves this phone.',
    costNote: 'Simulated locally at zero cost.',
  },
  {
    id: 'refuseless',
    name: 'Refuseless',
    sampleLastFour: '2605',
    retentionNote: 'Fixed sample credential only — no real traffic leaves this phone.',
    costNote: 'Simulated locally at zero cost.',
  },
];

export const ROLE_SCOPE_COPY: Record<
  ProviderRole,
  {
    title: string;
    subtitle: string;
    sharingNote: string;
  }
> = {
  chat: {
    title: 'Chat',
    subtitle: 'Replies, memories and planning their day',
    sharingNote:
      'In the real app, Chat receives only the messages, memories and profile details needed for a reply. Assigning Chat never turns on In-app help, background work, texting first or web search.',
  },
  help: {
    title: 'In-app help',
    subtitle: 'Writing and organising profile details',
    sharingNote:
      'In the real app, In-app help receives only the request and relevant profile text you ask it to work on. Conversations, summaries and memories are never attached automatically, even when the same provider handles Chat.',
  },
};

export function getProviderName(id: ProviderId | null | undefined): string | null {
  if (!id) return null;
  return SAMPLE_PROVIDERS.find((p) => p.id === id)?.name ?? null;
}
