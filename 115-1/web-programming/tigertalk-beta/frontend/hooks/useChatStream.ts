'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { API_BASE, apiGet, apiPost } from '@/lib/api';
import { streamSSE } from '@/lib/sse';
import { errorMessage, useToast } from '@/lib/toast-context';
import type { Attachment, Message } from '@/lib/types';

// "temp-" 開頭的 id 不會跟真的 UUID 撞到，等伺服器回傳正式 id 前先暫用。
let idCount = { lastTime: 0, counter: 0 };
function nextTempId(): string {
  const now = Date.now();
  if (now === idCount.lastTime) {
    idCount.counter++;
  } else {
    idCount.lastTime = now;
    idCount.counter = 0;
  }
  return `temp-${now}-${idCount.counter}`;
}

type SendOptions = {
  provider: string;
  model: string;
};

type DonePayload = {
  conversationId: string;
  userMessageId?: string;
  assistantMessageId: string;
};

export function useChatStream(
  conversationId: string | null,
  onConversationCreated: (id: string) => void,
) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [hasMoreOlder, setHasMoreOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const { showError } = useToast();

  const refreshMessages = useCallback(async () => {
    if (conversationId == null) return;
    const data = await apiGet<{ messages: Message[]; hasMore: boolean }>(
      `/messages/list.php?conversationId=${conversationId}`,
    );
    setMessages(data.messages);
    setHasMoreOlder(data.hasMore);
  }, [conversationId]);

  useEffect(() => {
    if (conversationId == null) {
      setMessages([]);
      setHasMoreOlder(false);
      return;
    }
    let cancelled = false;
    setLoadingHistory(true);
    apiGet<{ messages: Message[]; hasMore: boolean }>(
      `/messages/list.php?conversationId=${conversationId}`,
    )
      .then((data) => {
        if (!cancelled) {
          setMessages(data.messages);
          setHasMoreOlder(data.hasMore);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          showError(errorMessage(err, '載入對話內容失敗，請重新整理頁面'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, [conversationId, showError]);

  const loadOlderMessages = useCallback(async () => {
    if (conversationId == null || messages.length === 0 || !hasMoreOlder) {
      return;
    }
    const oldestId = messages[0].id;
    setLoadingOlder(true);
    try {
      const data = await apiGet<{ messages: Message[]; hasMore: boolean }>(
        `/messages/list.php?conversationId=${conversationId}&beforeId=${oldestId}&limit=30`,
      );
      setMessages((prev) => [...data.messages, ...prev]);
      setHasMoreOlder(data.hasMore);
    } catch (err) {
      showError(errorMessage(err, '載入更早的訊息失敗，請再試一次'));
    } finally {
      setLoadingOlder(false);
    }
  }, [conversationId, messages, hasMoreOlder, showError]);

  // 一頁一頁往回抓，直到找到目標訊息或抓到底；用區域變數累積，
  // 不是每頁都 setState，避免抓很多頁時重複 render。找不到就讓外部改走 switchBranch。
  const loadUntilMessageFound = useCallback(
    async (targetId: string): Promise<boolean> => {
      if (conversationId == null) return false;

      let current = messages;
      if (current.some((m) => m.id === targetId)) return true;

      let more = hasMoreOlder;
      try {
        while (more) {
          const oldestId = current[0]?.id;
          if (oldestId == null) break;
          const data = await apiGet<{ messages: Message[]; hasMore: boolean }>(
            `/messages/list.php?conversationId=${conversationId}&beforeId=${oldestId}&limit=50`,
          );
          if (data.messages.length === 0) {
            more = false;
            break;
          }
          current = [...data.messages, ...current];
          more = data.hasMore;
          if (data.messages.some((m) => m.id === targetId)) break;
        }
      } catch (err) {
        showError(errorMessage(err, '搜尋訊息時載入失敗，請再試一次'));
      }

      setMessages(current);
      setHasMoreOlder(more);
      return current.some((m) => m.id === targetId);
    },
    [conversationId, messages, hasMoreOlder, showError],
  );

  const runStream = useCallback(
    async (
      url: string,
      body: Record<string, unknown>,
      assistantTempId: string,
      userTempId?: string,
    ) => {
      // 上一個串流還沒結束就又送出新訊息時，先中止舊的，不然它會繼續在背景解析沒人要看的 SSE。
      abortRef.current?.abort();

      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);

      try {
        for await (const evt of streamSSE(url, {
          body,
          signal: controller.signal,
        })) {
          if (evt.event === 'message') {
            const { delta } = evt.data as { delta: string };
            // 每個 token 都要更新最後一則訊息；prev.map() 等於每次都重配置整個陣列，改成只動最後一格。
            setMessages((prev) => {
              const lastIndex = prev.length - 1;
              if (lastIndex < 0 || prev[lastIndex].id !== assistantTempId) {
                return prev;
              }
              const next = prev.slice();
              next[lastIndex] = {
                ...next[lastIndex],
                content: next[lastIndex].content + delta,
              };
              return next;
            });
          } else if (evt.event === 'done') {
            const done = evt.data as DonePayload;
            setMessages((prev) =>
              prev.map((m) => {
                if (m.id === assistantTempId) {
                  return { ...m, id: done.assistantMessageId };
                }
                if (
                  userTempId != null &&
                  done.userMessageId != null &&
                  m.id === userTempId
                ) {
                  return { ...m, id: done.userMessageId };
                }
                return m;
              }),
            );
            if (conversationId == null && done.conversationId) {
              onConversationCreated(done.conversationId);
            }
          } else if (evt.event === 'error') {
            const errData = evt.data as { error: string };
            throw new Error(errData.error);
          }
        }
      } catch (err) {
        const aborted =
          err instanceof DOMException && err.name === 'AbortError';
        if (!aborted) {
          const message = err instanceof Error ? err.message : '發生未知錯誤';
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantTempId && m.content === ''
                ? { ...m, content: `[錯誤] ${message}` }
                : m,
            ),
          );
        }
      } finally {
        setIsStreaming(false);
        abortRef.current = null;
      }
    },
    [conversationId, onConversationCreated],
  );

  const sendMessage = useCallback(
    async (
      content: string,
      options: SendOptions,
      attachmentIds: string[] = [],
      previewAttachments: Attachment[] = [],
    ) => {
      const userTempId = nextTempId();
      const assistantTempId = nextTempId();

      setMessages((prev) => [
        ...prev,
        {
          id: userTempId,
          conversationId: conversationId ?? '',
          role: 'user',
          content,
          provider: null,
          model: null,
          createdAt: new Date().toISOString(),
          attachments: previewAttachments,
        },
        {
          id: assistantTempId,
          conversationId: conversationId ?? '',
          role: 'assistant',
          content: '',
          provider: options.provider,
          model: options.model,
          createdAt: new Date().toISOString(),
        },
      ]);

      await runStream(
        `${API_BASE}/messages/send.php`,
        {
          conversationId,
          content,
          provider: options.provider,
          model: options.model,
          attachmentIds,
        },
        assistantTempId,
        userTempId,
      );
    },
    [conversationId, runStream],
  );

  const regenerate = useCallback(
    async (options: SendOptions) => {
      if (conversationId == null) return;
      const assistantTempId = nextTempId();

      setMessages((prev) => {
        const next = [...prev];
        if (next.length > 0 && next[next.length - 1].role === 'assistant') {
          next.pop();
        }
        next.push({
          id: assistantTempId,
          conversationId,
          role: 'assistant',
          content: '',
          provider: options.provider,
          model: options.model,
          createdAt: new Date().toISOString(),
        });
        return next;
      });

      await runStream(
        `${API_BASE}/messages/regenerate.php`,
        { conversationId, provider: options.provider, model: options.model },
        assistantTempId,
      );
    },
    [conversationId, runStream],
  );

  const editAndResend = useCallback(
    async (messageId: string, newContent: string, options: SendOptions) => {
      if (conversationId == null) return;
      const userTempId = nextTempId();
      const assistantTempId = nextTempId();

      // 編輯不會刪除伺服器端資料，這裡只是本地樂觀畫面——原訊息仍留著，切分支時還能看到。
      setMessages((prev) => {
        const index = prev.findIndex((m) => m.id === messageId);
        const base = index === -1 ? prev : prev.slice(0, index);
        return [
          ...base,
          {
            id: userTempId,
            conversationId,
            role: 'user',
            content: newContent,
            provider: null,
            model: null,
            createdAt: new Date().toISOString(),
          },
          {
            id: assistantTempId,
            conversationId,
            role: 'assistant',
            content: '',
            provider: options.provider,
            model: options.model,
            createdAt: new Date().toISOString(),
          },
        ];
      });

      await runStream(
        `${API_BASE}/messages/edit.php`,
        {
          conversationId,
          messageId,
          content: newContent,
          provider: options.provider,
          model: options.model,
        },
        assistantTempId,
        userTempId,
      );
    },
    [conversationId, runStream],
  );

  const switchBranch = useCallback(
    async (messageId: string) => {
      if (conversationId == null) return;
      try {
        await apiPost('/messages/switch-branch.php', {
          conversationId,
          messageId,
        });
        await refreshMessages();
      } catch (err) {
        showError(errorMessage(err, '切換分支失敗，請再試一次'));
      }
    },
    [conversationId, refreshMessages, showError],
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  return {
    messages,
    isStreaming,
    loadingHistory,
    hasMoreOlder,
    loadingOlder,
    loadOlderMessages,
    loadUntilMessageFound,
    sendMessage,
    regenerate,
    editAndResend,
    switchBranch,
    stop,
  };
}
