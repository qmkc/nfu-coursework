'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { apiGet, ApiRequestError } from '@/lib/api';
import { MessageBubble } from '@/components/chat/MessageBubble';
import { Spinner } from '@/components/ui/Spinner';
import type { Message, Role } from '@/lib/types';

type SharedMessage = {
  id: string;
  role: Role;
  content: string;
  provider: string | null;
  model: string | null;
  createdAt: string;
  attachments?: Message['attachments'];
};

type SharedConversation = {
  title: string;
  messages: SharedMessage[];
};

// 分享頁是唯讀的，MessageBubble 的編輯/重新產生/切分支都要給個空函式接住。
function noop() {}

// 跟 /c/ 一樣不用動態路由段，純靠查詢字串帶 token，維持跟其他頁面一致的
// 靜態匯出路由（trailingSlash: true → /share/?token=...）。
export default function SharePage() {
  const [state, setState] = useState<
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'loaded'; data: SharedConversation }
  >({ status: 'loading' });

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('token');
    if (!token) {
      setState({ status: 'error', message: '缺少分享連結的 token。' });
      return;
    }

    let cancelled = false;
    apiGet<SharedConversation>(`/share/view.php?token=${encodeURIComponent(token)}`)
      .then((data) => {
        if (!cancelled) setState({ status: 'loaded', data });
      })
      .catch((err) => {
        if (cancelled) return;
        const message =
          err instanceof ApiRequestError
            ? err.message
            : '載入分享內容失敗，請再試一次。';
        setState({ status: 'error', message });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center gap-2 border-b border-line px-4 py-3">
        <Link href="/" className="font-display text-lg italic text-ink">
          TigerTalk
        </Link>
        <span className="text-sm text-muted">· 分享的對話</span>
      </header>

      {state.status === 'loading' && (
        <div className="flex flex-1 items-center justify-center">
          <Spinner size={32} />
        </div>
      )}

      {state.status === 'error' && (
        <div className="flex flex-1 items-center justify-center px-4">
          <div className="flex max-w-sm flex-col items-center gap-2 text-center">
            <AlertCircle size={28} className="text-danger" />
            <p className="text-sm text-muted">{state.message}</p>
            <Link href="/" className="mt-2 text-sm font-medium text-accent">
              回到 TigerTalk
            </Link>
          </div>
        </div>
      )}

      {state.status === 'loaded' && (
        <div className="flex-1 overflow-y-auto">
          <h1 className="px-4 pt-6 text-center font-display text-2xl italic text-ink sm:text-3xl">
            {state.data.title}
          </h1>
          <div className="mx-auto flex max-w-3xl flex-col py-6">
            {state.data.messages.map((message) => (
              <MessageBubble
                key={message.id}
                message={{ ...message, conversationId: '' }}
                readOnly
                showRegenerate={false}
                onEditSave={noop}
                onRegenerate={noop}
                onSwitchBranch={noop}
                highlighted={false}
                isGenerating={false}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
