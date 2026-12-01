"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Spinner } from "@/components/ui/Spinner";
import { AppShell } from "@/components/layout/AppShell";
import { Sidebar } from "@/components/chat/Sidebar";
import { ModelSelector } from "@/components/chat/ModelSelector";
import { MessageList } from "@/components/chat/MessageList";
import { MessageInput } from "@/components/chat/MessageInput";
import { useConversations } from "@/hooks/useConversations";
import { useChatStream } from "@/hooks/useChatStream";
import { useProviders } from "@/hooks/useProviders";

const MODEL_STORAGE_KEY = "tigertalk-model";

type ModelValue = { provider: string; model: string };

function ChatPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const conversationId = searchParams.get("id");
  const pendingHighlightId = searchParams.get("highlight");
  const highlightTermParam = searchParams.get("q") ?? undefined;

  const { providers } = useProviders();
  const [selectedModel, setSelectedModel] = useState<ModelValue | null>(null);

  useEffect(() => {
    if (selectedModel || providers.length === 0) return;
    const stored = window.localStorage.getItem(MODEL_STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as ModelValue;
        const stillValid = providers.some(
          (p) => p.id === parsed.provider && p.models.some((m) => m.id === parsed.model),
        );
        if (stillValid) {
          setSelectedModel(parsed);
          return;
        }
      } catch {
        // 儲存的值損毀就忽略，往下用預設模型
      }
    }
    // 沒有任何供應商有模型時先不選，避免直接存取 models[0] 炸掉整頁。
    const firstWithModel = providers.find((p) => p.models.length > 0);
    if (firstWithModel) {
      setSelectedModel({ provider: firstWithModel.id, model: firstWithModel.models[0].id });
    }
  }, [providers, selectedModel]);

  function handleModelChange(value: ModelValue) {
    setSelectedModel(value);
    window.localStorage.setItem(MODEL_STORAGE_KEY, JSON.stringify(value));
  }

  const {
    conversations,
    loading: conversationsLoading,
    refresh,
    rename,
    remove,
    enableShare,
    disableShare,
  } = useConversations();

  const onConversationCreated = useCallback(
    (id: string) => {
      router.replace(`/c/?id=${id}`);
      refresh();
    },
    [router, refresh],
  );

  const {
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
  } = useChatStream(conversationId, onConversationCreated);

  async function handleDelete(id: string) {
    await remove(id);
    if (id === conversationId) router.push("/c/");
  }

  // 搜尋結果可能在其他分支，或只是還沒載入的舊訊息；先試 loadUntilMessageFound
  // （成本低），找不到才 switchBranch。兩個 ref 各自防止同一個目標被重複觸發。
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [highlightTerm, setHighlightTerm] = useState<string | undefined>(undefined);
  const switchedForRef = useRef<string | null>(null);
  const searchingRef = useRef<string | null>(null);

  useEffect(() => {
    if (pendingHighlightId == null || loadingHistory || conversationId == null) {
      return;
    }

    if (messages.some((m) => m.id === pendingHighlightId)) {
      setHighlightedId(pendingHighlightId);
      setHighlightTerm(highlightTermParam);
      router.replace(`/c/?id=${conversationId}`);
      const timer = setTimeout(() => setHighlightedId(null), 2500);
      return () => clearTimeout(timer);
    }

    if (searchingRef.current === pendingHighlightId) return;

    if (hasMoreOlder) {
      searchingRef.current = pendingHighlightId;
      loadUntilMessageFound(pendingHighlightId).finally(() => {
        searchingRef.current = null;
      });
      return;
    }

    if (switchedForRef.current !== pendingHighlightId) {
      switchedForRef.current = pendingHighlightId;
      switchBranch(pendingHighlightId);
    }
  }, [
    pendingHighlightId,
    messages,
    hasMoreOlder,
    loadingHistory,
    conversationId,
    router,
    switchBranch,
    loadUntilMessageFound,
    highlightTermParam,
  ]);

  const inputDisabled = !selectedModel || loadingHistory;

  return (
    <AppShell
      conversations={conversations}
      onDisableShare={disableShare}
      sidebar={
        <Sidebar
          conversations={conversations}
          loading={conversationsLoading}
          activeId={conversationId}
          onNewChat={() => router.push("/c/")}
          onSelect={(id, highlightMessageId, searchTerm) =>
            router.push(
              highlightMessageId
                ? `/c/?id=${id}&highlight=${highlightMessageId}&q=${encodeURIComponent(searchTerm ?? "")}`
                : `/c/?id=${id}`,
            )
          }
          onRename={rename}
          onDelete={handleDelete}
          onEnableShare={enableShare}
          onDisableShare={disableShare}
        />
      }
      modelSelector={
        <ModelSelector
          providers={providers}
          value={selectedModel}
          onChange={handleModelChange}
        />
      }
    >
      <MessageList
        messages={messages}
        isStreaming={isStreaming}
        onEditMessage={(id, newContent) =>
          selectedModel && editAndResend(id, newContent, selectedModel)
        }
        onRegenerate={() => selectedModel && regenerate(selectedModel)}
        onExamplePrompt={(content) => selectedModel && sendMessage(content, selectedModel)}
        onSwitchBranch={switchBranch}
        highlightedMessageId={highlightedId}
        highlightTerm={highlightTerm}
        hasMoreOlder={hasMoreOlder}
        loadingOlder={loadingOlder}
        onLoadOlder={loadOlderMessages}
      />
      <MessageInput
        conversationId={conversationId}
        messages={messages}
        isStreaming={isStreaming}
        disabled={inputDisabled}
        onSend={(content, attachmentIds, previewAttachments) =>
          selectedModel &&
          sendMessage(content, selectedModel, attachmentIds, previewAttachments)
        }
        onStop={stop}
      />
    </AppShell>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center">
          <Spinner size={32} />
        </div>
      }
    >
      <ChatPageInner />
    </Suspense>
  );
}
