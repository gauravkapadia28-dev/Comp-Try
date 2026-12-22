import { GUIDED_TOPIC_ORDER, type EditableTopicId, type TopicId } from '../constants/topics';
import type { NavStackFrame, ScreenId } from '../types/companion';

export interface BackDepthInput {
  screen: ScreenId;
  isActive: boolean;
  topicId: TopicId;
  topicMode: 'creation-guided' | 'creation-direct' | 'active-edit';
  topicCaller: ScreenId;
  characterCaller: ScreenId;
  connectKeysCaller: ScreenId;
  missingNameReturnTopic: TopicId | null;
  navStack: NavStackFrame[];
}

function guidedDepth(topicId: EditableTopicId | undefined): number {
  const index = topicId ? GUIDED_TOPIC_ORDER.indexOf(topicId as TopicId) : -1;
  // First visit → Character → Relationship → …
  return index === -1 ? 3 : index + 2;
}

/** How many Backs separate a side trip's starting screen from home. */
function frameDepth(frame: NavStackFrame, isActive: boolean): number {
  if (frame.screen === 'character') return isActive ? 3 : 1;
  if (frame.screen === 'edit-details') return 2;
  if (frame.screen === 'topic') {
    return !isActive && frame.routeMode === 'creation-guided' ? guidedDepth(frame.topicId) : 3;
  }
  return 1;
}

/**
 * Number of Backs between the current screen and home (First visit or Chat).
 * Mirrors the routes in App so system Back never meets a dead or missing step.
 */
export function getBackDepth(input: BackDepthInput): number {
  const { screen, isActive, navStack } = input;

  const topicDepth = (
    topicId: TopicId,
    mode: BackDepthInput['topicMode'],
    caller: ScreenId
  ): number => {
    if (navStack.length > 0 && (mode === 'creation-direct' || caller === 'topic')) {
      return navStack.length + frameDepth(navStack[0], isActive);
    }
    if (mode === 'creation-guided') return guidedDepth(topicId);
    if (mode === 'active-edit' && caller === 'companion-page') return 2;
    return 3;
  };

  switch (screen) {
    case 'first-visit':
    case 'chat':
      return 0;
    case 'companion-page':
    case 'settings':
      return 1;
    case 'today':
    case 'edit-details':
      return 2;
    case 'character':
      if (isActive) return input.characterCaller === 'companion-page' ? 2 : 3;
      if (input.missingNameReturnTopic) {
        const back = input.missingNameReturnTopic;
        const mode =
          navStack.length > 0 || GUIDED_TOPIC_ORDER.indexOf(back) === -1
            ? 'creation-direct'
            : 'creation-guided';
        return topicDepth(back, mode, 'topic') + 1;
      }
      return input.characterCaller === 'edit-details' ? 3 : 1;
    case 'topic':
      return topicDepth(input.topicId, input.topicMode, input.topicCaller);
    case 'connect-keys':
      return input.connectKeysCaller === 'character'
        ? getBackDepth({ ...input, screen: 'character' }) + 1
        : input.connectKeysCaller === 'settings'
          ? 2
          : 1;
    default:
      return 1;
  }
}
