export type TopicId =
  | 'relationship'
  | 'physical-features'
  | 'life-story'
  | 'residence'
  | 'behaviour'
  | 'friends'
  | 'family'
  | 'interests'
  | 'career'
  | 'how-they-text'
  | 'routines';

export type EditableTopicId = 'character' | TopicId;

export interface CollapsedDetailDef {
  key: 'd1' | 'd2' | 'd3';
  title: string;
  subtitle: string;
  placeholder: string;
  maxWords?: number;
}

export interface TopicDefinition {
  id: TopicId;
  title: string;
  group: 'guided' | 'optional';
  question: string;
  placeholder: string;
  primaryMaxWords?: number;
  quickLabels?: string[];
  details: CollapsedDetailDef[];
}

export const GUIDED_TOPIC_ORDER: TopicId[] = [
  'relationship',
  'physical-features',
  'life-story',
  'residence',
  'behaviour',
];

export const OPTIONAL_TOPIC_ORDER: TopicId[] = [
  'friends',
  'family',
  'interests',
  'career',
  'how-they-text',
  'routines',
];

export const ALL_TOPIC_IDS: TopicId[] = [
  ...GUIDED_TOPIC_ORDER,
  ...OPTIONAL_TOPIC_ORDER,
];

export const TOPIC_DEFINITIONS: Record<TopicId, TopicDefinition> = {
  relationship: {
    id: 'relationship',
    title: 'Relationship',
    group: 'guided',
    question: 'Who are they to you now?',
    placeholder: 'Describe it in your own words…',
    primaryMaxWords: 50,
    quickLabels: ['Partner', 'Friend', 'Flatmate', 'Family'],
    details: [
      {
        key: 'd1',
        title: 'How you met',
        subtitle: 'Up to 100 words, optional',
        placeholder: 'Where and how did you meet?',
        maxWords: 100,
      },
      {
        key: 'd2',
        title: 'How long you’ve known each other',
        subtitle: 'Rough durations or dates, optional',
        placeholder: 'e.g. Met six years ago, stayed in touch on and off…',
      },
      {
        key: 'd3',
        title: 'What they call you',
        subtitle: 'Name or nickname preferences',
        placeholder: 'e.g. Alex, or mate when we’re joking…',
      },
    ],
  },
  'physical-features': {
    id: 'physical-features',
    title: 'Physical Features',
    group: 'guided',
    question: 'How do they look?',
    placeholder: 'Describe them in your own words…',
    details: [
      {
        key: 'd1',
        title: 'Height, weight and build',
        subtitle: 'Numbers or plain descriptions',
        placeholder: 'e.g. 168 cm, about my height…',
      },
      {
        key: 'd2',
        title: 'Features and distinctive marks',
        subtitle: 'Hair, eyes, scars or birthmarks',
        placeholder: 'e.g. Short curls, small scar by the left eyebrow…',
      },
      {
        key: 'd3',
        title: 'Clothes and accessories',
        subtitle: 'Everyday style or favourite items',
        placeholder: 'e.g. Muted blue shirts, small silver hoops…',
      },
    ],
  },
  'life-story': {
    id: 'life-story',
    title: 'Life Story',
    group: 'guided',
    question: 'What happened?',
    placeholder: 'Write about a moment in their life…',
    details: [
      {
        key: 'd1',
        title: 'Growing up',
        subtitle: 'Neighbourhoods, moves and childhood',
        placeholder: 'Where did they grow up and what was it like?',
      },
      {
        key: 'd2',
        title: 'Who, where and when',
        subtitle: 'Rough timing and people involved',
        placeholder: 'e.g. The summer before college…',
      },
      {
        key: 'd3',
        title: 'What stayed with them',
        subtitle: 'How they see it now',
        placeholder: 'Optional note on whether it affects them today…',
      },
    ],
  },
  residence: {
    id: 'residence',
    title: 'Residence',
    group: 'guided',
    question: 'Where do they live now?',
    placeholder: 'A place or a few words about home…',
    details: [
      {
        key: 'd1',
        title: 'Who lives with them?',
        subtitle: 'Housemates, family, pets or solo',
        placeholder: 'e.g. Shares a flat with another student…',
      },
      {
        key: 'd2',
        title: 'What’s the place like?',
        subtitle: 'Neighbourhood, rooms or details',
        placeholder: 'e.g. Overlooks a noisy market, tiny balcony…',
      },
      {
        key: 'd3',
        title: 'Other homes and stays',
        subtitle: 'Temporary visits or second homes',
        placeholder: 'e.g. Visits family in Pune during holidays…',
      },
    ],
  },
  behaviour: {
    id: 'behaviour',
    title: 'Behaviour',
    group: 'guided',
    question: 'What are they like?',
    placeholder: 'Describe them or something they do…',
    details: [
      {
        key: 'd1',
        title: 'Habits, values and goals',
        subtitle: 'Small gestures and bigger patterns',
        placeholder: 'e.g. Folds the corner of receipts while thinking…',
      },
      {
        key: 'd2',
        title: 'Stress and showing care',
        subtitle: 'How they respond under pressure',
        placeholder: 'e.g. Takes charge for friends, goes quiet on their own…',
      },
    ],
  },
  friends: {
    id: 'friends',
    title: 'Friends',
    group: 'optional',
    question: 'What’s their social life like?',
    placeholder: 'Describe a friend, a group or a few moments…',
    details: [
      {
        key: 'd1',
        title: 'What do they do together?',
        subtitle: 'Outings, rituals or shared groups',
        placeholder: 'e.g. Still meets the film club group for bad sequels…',
      },
      {
        key: 'd2',
        title: 'What’s changed?',
        subtitle: 'How the friendship has shifted',
        placeholder: 'e.g. Goes months without speaking, still first call…',
      },
    ],
  },
  family: {
    id: 'family',
    title: 'Family',
    group: 'optional',
    question: 'Who do they consider family?',
    placeholder: 'Describe a person, a group or their own role…',
    details: [
      {
        key: 'd1',
        title: 'What do they call each other?',
        subtitle: 'Names or terms of affection',
        placeholder: 'e.g. Calls Asha “Maasi”…',
      },
      {
        key: 'd2',
        title: 'What do they count on each other for?',
        subtitle: 'Everyday care or expectations',
        placeholder: 'e.g. Friday dinner and the crossword together…',
      },
      {
        key: 'd3',
        title: 'What’s changed?',
        subtitle: 'Moves, distance or shifting roles',
        placeholder: 'Optional note on what changed over time…',
      },
    ],
  },
  interests: {
    id: 'interests',
    title: 'Interests',
    group: 'optional',
    question: 'What draws them in?',
    placeholder: 'Something they enjoy or are curious about…',
    details: [
      {
        key: 'd1',
        title: 'What do they enjoy about it?',
        subtitle: 'How they take part',
        placeholder: 'e.g. Watches pastry chefs, hunts for obscure words…',
      },
      {
        key: 'd2',
        title: 'How often?',
        subtitle: 'Time it fills or rough rhythm',
        placeholder: 'e.g. Whenever the sky clears…',
      },
    ],
  },
  career: {
    id: 'career',
    title: 'Career / Student Life',
    group: 'optional',
    question: 'What fills their week?',
    placeholder: 'Study, work, caring for someone…',
    details: [
      {
        key: 'd1',
        title: 'What’s it like?',
        subtitle: 'Parts they enjoy or dread',
        placeholder: 'e.g. Loves finding a book from a vague cover clue…',
      },
      {
        key: 'd2',
        title: 'Hours',
        subtitle: 'Shifts, classes or rough schedule',
        placeholder: 'e.g. Fridays, 5–9 pm…',
      },
      {
        key: 'd3',
        title: 'What might come next?',
        subtitle: 'Plans or ideas without committing today',
        placeholder: 'e.g. Would love to run a bookshop one day…',
      },
    ],
  },
  'how-they-text': {
    id: 'how-they-text',
    title: 'How they text',
    group: 'optional',
    question: 'What do their texts sound like?',
    placeholder: 'Describe their style…',
    details: [
      {
        key: 'd1',
        title: 'Writing style',
        subtitle: 'Length, lowercase, emoji or bursts',
        placeholder: 'e.g. Short texts, usually two in a row…',
      },
      {
        key: 'd2',
        title: 'Words and limits',
        subtitle: 'Phrases they use or avoid',
        placeholder: 'e.g. Never uses pet names…',
      },
      {
        key: 'd3',
        title: 'Reply pace and texting first',
        subtitle: 'Usual habits when free',
        placeholder: 'e.g. Replies quickly when free, rarely texts first…',
      },
    ],
  },
  routines: {
    id: 'routines',
    title: 'Routines',
    group: 'optional',
    question: 'What’s an ordinary week like?',
    placeholder: 'Describe any pattern…',
    details: [
      {
        key: 'd1',
        title: 'When?',
        subtitle: 'Usual days, times or patterns',
        placeholder: 'e.g. Up late, straight to the shop after class…',
      },
      {
        key: 'd2',
        title: 'Where and with whom?',
        subtitle: 'Places or people involved',
        placeholder: 'e.g. Bookshop, or dinner at Asha’s…',
      },
      {
        key: 'd3',
        title: 'Can they check their phone?',
        subtitle: 'Breaks or phone-away times',
        placeholder: 'e.g. Phone in pocket, checks only on breaks…',
      },
    ],
  },
};
