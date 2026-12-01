'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiDelete, apiGet, apiPost } from '@/lib/api';
import type { Conversation } from '@/lib/types';

export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const data = await apiGet<{ conversations: Conversation[] }>(
      '/conversations/list.php',
    );
    setConversations(data.conversations);
  }, []);

  useEffect(() => {
    setLoading(true);
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const rename = useCallback(async (id: string, title: string) => {
    await apiPost('/conversations/rename.php', { id, title });
    setConversations((prev) =>
      prev.map((conversation) =>
        conversation.id === id ? { ...conversation, title } : conversation,
      ),
    );
  }, []);

  const remove = useCallback(async (id: string) => {
    await apiDelete(`/conversations/delete.php?id=${id}`);
    setConversations((prev) =>
      prev.filter((conversation) => conversation.id !== id),
    );
  }, []);

  return { conversations, loading, refresh, rename, remove };
}
