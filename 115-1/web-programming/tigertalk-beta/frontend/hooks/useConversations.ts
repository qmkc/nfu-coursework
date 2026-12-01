'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiDelete, apiGet, apiPost } from '@/lib/api';
import { errorMessage, useToast } from '@/lib/toast-context';
import type { Conversation } from '@/lib/types';

export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const { showError } = useToast();

  const refresh = useCallback(async () => {
    try {
      const data = await apiGet<{ conversations: Conversation[] }>(
        '/conversations/list.php',
      );
      setConversations(data.conversations);
    } catch (err) {
      showError(errorMessage(err, '無法載入對話列表，請重新整理頁面'));
      throw err;
    }
  }, [showError]);

  useEffect(() => {
    setLoading(true);
    refresh()
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [refresh]);

  const rename = useCallback(
    async (id: string, title: string) => {
      try {
        await apiPost('/conversations/rename.php', { id, title });
        setConversations((prev) =>
          prev.map((conversation) =>
            conversation.id === id ? { ...conversation, title } : conversation,
          ),
        );
      } catch (err) {
        showError(errorMessage(err, '重新命名失敗，請再試一次'));
        throw err;
      }
    },
    [showError],
  );

  const remove = useCallback(
    async (id: string) => {
      try {
        await apiDelete(`/conversations/delete.php?id=${id}`);
        setConversations((prev) =>
          prev.filter((conversation) => conversation.id !== id),
        );
      } catch (err) {
        showError(errorMessage(err, '刪除對話失敗，請再試一次'));
        throw err;
      }
    },
    [showError],
  );

  const enableShare = useCallback(
    async (id: string) => {
      try {
        const data = await apiPost<{ shareToken: string }>(
          '/conversations/share.php',
          { id },
        );
        setConversations((prev) =>
          prev.map((conversation) =>
            conversation.id === id
              ? { ...conversation, shareToken: data.shareToken }
              : conversation,
          ),
        );
        return data.shareToken;
      } catch (err) {
        showError(errorMessage(err, '建立分享連結失敗，請再試一次'));
        throw err;
      }
    },
    [showError],
  );

  const disableShare = useCallback(
    async (id: string) => {
      try {
        await apiDelete(`/conversations/share.php?id=${id}`);
        setConversations((prev) =>
          prev.map((conversation) =>
            conversation.id === id
              ? { ...conversation, shareToken: null }
              : conversation,
          ),
        );
      } catch (err) {
        showError(errorMessage(err, '取消分享失敗，請再試一次'));
        throw err;
      }
    },
    [showError],
  );

  return {
    conversations,
    loading,
    refresh,
    rename,
    remove,
    enableShare,
    disableShare,
  };
}
