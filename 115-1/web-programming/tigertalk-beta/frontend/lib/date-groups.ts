import type { Conversation } from './types';

const GROUP_LABELS = [
  '今天',
  '昨天',
  '過去 7 天',
  '過去 30 天',
  '更早',
] as const;
export type GroupLabel = (typeof GROUP_LABELS)[number];

function startOfDay(date: Date): number {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
}

export function groupConversationsByDate(
  conversations: Conversation[],
): Array<{ label: GroupLabel; items: Conversation[] }> {
  const today = startOfDay(new Date());
  const dayMs = 24 * 60 * 60 * 1000;
  const buckets: Record<GroupLabel, Conversation[]> = {
    今天: [],
    昨天: [],
    '過去 7 天': [],
    '過去 30 天': [],
    更早: [],
  };

  for (const conversation of conversations) {
    const updated = startOfDay(new Date(conversation.updatedAt));
    const diffDays = Math.round((today - updated) / dayMs);

    if (diffDays <= 0) buckets['今天'].push(conversation);
    else if (diffDays === 1) buckets['昨天'].push(conversation);
    else if (diffDays <= 7) buckets['過去 7 天'].push(conversation);
    else if (diffDays <= 30) buckets['過去 30 天'].push(conversation);
    else buckets['更早'].push(conversation);
  }

  return GROUP_LABELS.map((label) => ({ label, items: buckets[label] })).filter(
    (group) => group.items.length > 0,
  );
}
