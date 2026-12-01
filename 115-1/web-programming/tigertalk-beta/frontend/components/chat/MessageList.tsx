'use client';

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { ChevronDown } from 'lucide-react';
import type { Message } from '@/lib/types';
import { MessageBubble } from './MessageBubble';
import { Spinner } from '@/components/ui/Spinner';

const NEAR_BOTTOM_PX = 80;
const LOAD_OLDER_THRESHOLD_PX = 80;
const SCROLL_UP_KEYS = new Set(['ArrowUp', 'PageUp', 'Home']);

const EXAMPLE_PROMPTS = [
  '給我一個 .svg animation',
  '幫我總結這篇文章的重點',
  '寫一段 Python 函式來反轉字串',
  '幫我草擬一封請假信',
  '解釋什麼是遞迴（recursion）',
];

type MessageListProps = {
  messages: Message[];
  isStreaming: boolean;
  onEditMessage: (id: string, newContent: string) => void;
  onRegenerate: () => void;
  onExamplePrompt: (content: string) => void;
  onSwitchBranch: (messageId: string) => void;
  highlightedMessageId: string | null;
  highlightTerm?: string;
  hasMoreOlder: boolean;
  loadingOlder: boolean;
  onLoadOlder: () => void;
};

function distanceFromBottom(container: HTMLElement) {
  return container.scrollHeight - container.scrollTop - container.clientHeight;
}

// 回傳穩定的函式參照（但執行最新版本的 fn），避免子元件因 callback 變動而重 render
function useStableCallback<A extends unknown[], R>(
  fn: (...args: A) => R,
): (...args: A) => R {
  const fnRef = useRef(fn);
  useLayoutEffect(() => {
    fnRef.current = fn;
  });
  return useCallback((...args: A) => fnRef.current(...args), []);
}

function useLatestRef<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

type MessageRowProps = {
  message: Message;
  showRegenerate: boolean;
  highlighted: boolean;
  highlightTerm?: string;
  isGenerating: boolean;
  onEditMessage: (id: string, newContent: string) => void;
  onRegenerate: () => void;
  onSwitchBranch: (messageId: string) => void;
};

const MessageRow = memo(function MessageRow({
  message,
  showRegenerate,
  highlighted,
  highlightTerm,
  isGenerating,
  onEditMessage,
  onRegenerate,
  onSwitchBranch,
}: MessageRowProps) {
  const handleEditSave = useCallback(
    (newContent: string) => onEditMessage(message.id, newContent),
    [onEditMessage, message.id],
  );

  return (
    <MessageBubble
      message={message}
      showRegenerate={showRegenerate}
      onEditSave={handleEditSave}
      onRegenerate={onRegenerate}
      onSwitchBranch={onSwitchBranch}
      highlighted={highlighted}
      highlightTerm={highlightTerm}
      isGenerating={isGenerating}
    />
  );
});

export function MessageList({
  messages,
  isStreaming,
  onEditMessage,
  onRegenerate,
  onExamplePrompt,
  onSwitchBranch,
  highlightedMessageId,
  highlightTerm,
  hasMoreOlder,
  loadingOlder,
  onLoadOlder,
}: MessageListProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  // true = 自動跟隨到底部；使用者往上捲動後設為 false
  const stickToBottomRef = useRef(true);
  const [showJumpButton, setShowJumpButton] = useState(false);

  const lastScrollTopRef = useRef(0);
  const lastScrollHeightRef = useRef(0);
  const lastClientHeightRef = useRef(0);

  const prevScrollHeightRef = useRef<number | null>(null);
  const loadOlderPendingRef = useRef(false);

  const hasMoreOlderRef = useLatestRef(hasMoreOlder);
  const loadingOlderRef = useLatestRef(loadingOlder);
  const onLoadOlderRef = useLatestRef(onLoadOlder);
  const highlightedIdRef = useLatestRef(highlightedMessageId);

  const stableEditMessage = useStableCallback(onEditMessage);
  const stableRegenerate = useStableCallback(onRegenerate);
  const stableSwitchBranch = useStableCallback(onSwitchBranch);

  const hasMessages = messages.length > 0;

  const setStick = useCallback((value: boolean) => {
    if (stickToBottomRef.current === value) return;
    stickToBottomRef.current = value;
    setShowJumpButton(!value);
  }, []);

  function snapshotMetrics(container: HTMLDivElement) {
    lastScrollTopRef.current = container.scrollTop;
    lastScrollHeightRef.current = container.scrollHeight;
    lastClientHeightRef.current = container.clientHeight;
  }

  useEffect(() => {
    if (hasMessages) setStick(true);
  }, [hasMessages, setStick]);

  useEffect(() => {
    if (!loadingOlder) loadOlderPendingRef.current = false;
  }, [loadingOlder]);

  // 只綁一次監聽器，props 一律透過 ref 讀最新值，避免捲動時反覆重綁
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    function handleScroll() {
      const c = container!;
      const { scrollTop, scrollHeight, clientHeight } = c;

      // 內容變短或容器變高會讓瀏覽器自動夾回 scrollTop，這不算使用者往上捲
      const layoutStable =
        scrollHeight >= lastScrollHeightRef.current &&
        clientHeight === lastClientHeightRef.current;
      const movedUp = layoutStable && scrollTop < lastScrollTopRef.current - 1;

      if (movedUp) {
        setStick(false);
      } else if (scrollHeight - scrollTop - clientHeight < NEAR_BOTTOM_PX) {
        setStick(true);
      }

      lastScrollTopRef.current = scrollTop;
      lastScrollHeightRef.current = scrollHeight;
      lastClientHeightRef.current = clientHeight;

      if (
        scrollTop < LOAD_OLDER_THRESHOLD_PX &&
        hasMoreOlderRef.current &&
        !loadingOlderRef.current &&
        !loadOlderPendingRef.current
      ) {
        loadOlderPendingRef.current = true;
        prevScrollHeightRef.current = scrollHeight;
        onLoadOlderRef.current();
      }
    }

    // wheel 比 scroll 早觸發，能在 ResizeObserver 拉回底部前先停止跟隨
    function handleWheel(e: WheelEvent) {
      if (e.deltaY < 0) setStick(false);
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (SCROLL_UP_KEYS.has(e.key)) setStick(false);
    }

    snapshotMetrics(container);
    container.addEventListener('scroll', handleScroll, { passive: true });
    container.addEventListener('wheel', handleWheel, { passive: true });
    container.addEventListener('keydown', handleKeyDown);
    return () => {
      container.removeEventListener('scroll', handleScroll);
      container.removeEventListener('wheel', handleWheel);
      container.removeEventListener('keydown', handleKeyDown);
    };
  }, [hasMessages, setStick, hasMoreOlderRef, loadingOlderRef, onLoadOlderRef]);

  // 載入舊訊息後把捲動位置往下補償，維持使用者原本看到的畫面不跳動
  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || prevScrollHeightRef.current == null) return;
    const delta = container.scrollHeight - prevScrollHeightRef.current;
    if (delta === 0) return; // 舊訊息還沒進來，等下一次 commit
    container.scrollTop += delta;
    prevScrollHeightRef.current = null;
    snapshotMetrics(container);
  }, [messages]);

  // 用 ResizeObserver（而非監聽 scroll）捲到底：它在 layout 後、paint 前觸發，
  // 讀 scrollHeight 不會強制多一次 reflow，且同一 frame 只跑一次
  useEffect(() => {
    const container = scrollContainerRef.current;
    const content = contentRef.current;
    if (!container || !content) return;

    const observer = new ResizeObserver(() => {
      if (highlightedIdRef.current == null && stickToBottomRef.current) {
        container.scrollTop = container.scrollHeight;
      }
      snapshotMetrics(container);
    });
    observer.observe(content);
    observer.observe(container);
    return () => observer.disconnect();
  }, [hasMessages, highlightedIdRef]);

  function scrollToBottom() {
    const container = scrollContainerRef.current;
    if (!container) return;
    setStick(true);
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center px-4">
        <div className="flex w-full max-w-130 flex-col items-center">
          <p className="text-center font-display text-[26px] italic text-ink sm:text-[32px]">
            今天想聊什麼？
          </p>

          <div className="mt-6 w-full">
            {EXAMPLE_PROMPTS.map((prompt, index) => (
              <div
                key={prompt}
                onClick={() => onExamplePrompt(prompt)}
                className="group flex cursor-pointer items-baseline gap-3 border-b border-line py-3 last:border-b-0"
              >
                <span className="min-w-6 font-display italic text-muted">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="text-sm text-ink underline-offset-4 group-hover:underline">
                  {prompt}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const lastMessageId = messages[messages.length - 1].id;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollContainerRef}
        tabIndex={-1}
        className="flex-1 overflow-y-auto outline-none [overflow-anchor:none]"
      >
        <div ref={contentRef} className="flex flex-col py-1">
          {loadingOlder && (
            <div className="flex justify-center py-3">
              <Spinner size={18} />
            </div>
          )}
          {messages.map((message) => {
            const isLast = message.id === lastMessageId;
            const highlighted = message.id === highlightedMessageId;
            return (
              <MessageRow
                key={message.id}
                message={message}
                showRegenerate={
                  !isStreaming && message.role === 'assistant' && isLast
                }
                highlighted={highlighted}
                highlightTerm={highlighted ? highlightTerm : undefined}
                isGenerating={isStreaming && isLast}
                onEditMessage={stableEditMessage}
                onRegenerate={stableRegenerate}
                onSwitchBranch={stableSwitchBranch}
              />
            );
          })}
        </div>
      </div>

      {showJumpButton && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
          <button
            type="button"
            onClick={scrollToBottom}
            aria-label="捲動到最新訊息"
            className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink shadow-md transition-colors hover:bg-ink/5"
          >
            <ChevronDown size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
