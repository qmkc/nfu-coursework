'use client';

import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import { Paperclip, Send, Square, X } from 'lucide-react';
import { apiUpload, ApiRequestError } from '@/lib/api';
import type { Attachment, Message } from '@/lib/types';
import { Textarea } from '@/components/ui/Textarea';
import { IconButton } from '@/components/ui/IconButton';
import { Tooltip } from '@/components/ui/Tooltip';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';

type PendingAttachment = {
  localId: string;
  previewUrl: string;
  uploading: boolean;
  attachment: Attachment | null;
};

type MessageInputProps = {
  conversationId: string | null;
  messages: Message[];
  isStreaming: boolean;
  disabled?: boolean;
  onSend: (
    content: string,
    attachmentIds: string[],
    previewAttachments: Attachment[],
  ) => void;
  onStop: () => void;
};

export function MessageInput({
  conversationId,
  messages,
  isStreaming,
  disabled,
  onSend,
  onStop,
}: MessageInputProps) {
  const [value, setValue] = useState('');
  const [pending, setPending] = useState<PendingAttachment[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 類似終端機的歷史訊息回顧：上下鍵切換；null 代表正在編輯草稿、不在瀏覽歷史
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);
  const draftStashRef = useRef('');
  const historyConversationRef = useRef(conversationId);
  const userHistory = useMemo(
    () => messages.filter((m) => m.role === 'user').map((m) => m.content),
    [messages],
  );

  // 切換對話後要清掉舊的 historyIndex，避免叫出另一個對話的訊息
  if (historyConversationRef.current !== conversationId) {
    historyConversationRef.current = conversationId;
    if (historyIndex !== null) setHistoryIndex(null);
  }

  const isUploading = pending.some((p) => p.uploading);

  function submit() {
    const trimmed = value.trim();
    const uploaded = pending.filter(
      (p): p is PendingAttachment & { attachment: Attachment } =>
        p.attachment != null,
    );

    if ((!trimmed && uploaded.length === 0) || isStreaming || isUploading) {
      return;
    }

    const attachmentIds = uploaded.map((p) => p.attachment.id);
    const previewAttachments = uploaded.map((p) => ({
      ...p.attachment,
      url: p.previewUrl,
    }));

    onSend(trimmed, attachmentIds, previewAttachments);
    setValue('');
    setPending([]);
    setHistoryIndex(null);
  }

  function handleChange(event: ChangeEvent<HTMLTextAreaElement>) {
    setValue(event.target.value);
    if (historyIndex !== null) setHistoryIndex(null);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submit();
      return;
    }

    if (event.key === 'ArrowUp') {
      if (userHistory.length === 0) return;

      if (historyIndex === null) {
        // 只在光標位於第一行時才攔截 Up，否則多行草稿內的游標上移會失效
        const el = event.currentTarget;
        const onFirstLine =
          el.selectionStart === el.selectionEnd &&
          value.slice(0, el.selectionStart).indexOf('\n') === -1;
        if (!onFirstLine) return;

        event.preventDefault();
        draftStashRef.current = value;
        const nextIndex = userHistory.length - 1;
        setHistoryIndex(nextIndex);
        setValue(userHistory[nextIndex]);
      } else if (historyIndex > 0) {
        event.preventDefault();
        setHistoryIndex(historyIndex - 1);
        setValue(userHistory[historyIndex - 1]);
      } else {
        event.preventDefault();
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      if (historyIndex === null) return;

      event.preventDefault();
      if (historyIndex < userHistory.length - 1) {
        setHistoryIndex(historyIndex + 1);
        setValue(userHistory[historyIndex + 1]);
      } else {
        setHistoryIndex(null);
        setValue(draftStashRef.current);
      }
    }
  }

  async function handleFilesSelected(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';

    for (const file of files) {
      const localId = `${file.name}-${Date.now()}-${Math.random()}`;
      const previewUrl = URL.createObjectURL(file);
      setPending((prev) => [
        ...prev,
        { localId, previewUrl, uploading: true, attachment: null },
      ]);

      try {
        const attachment = await apiUpload<Attachment>(
          '/uploads/create.php',
          file,
        );
        setPending((prev) =>
          prev.map((p) =>
            p.localId === localId ? { ...p, uploading: false, attachment } : p,
          ),
        );
      } catch (err) {
        setPending((prev) => prev.filter((p) => p.localId !== localId));
        setUploadError(
          err instanceof ApiRequestError ? err.message : '圖片上傳失敗，請再試一次',
        );
        setTimeout(() => setUploadError(null), 4000);
      }
    }
  }

  function removePending(localId: string) {
    setPending((prev) => prev.filter((p) => p.localId !== localId));
  }

  return (
    <div className="w-full p-2 sm:p-4">
      {uploadError && (
        <div className="mb-2">
          <Alert>{uploadError}</Alert>
        </div>
      )}

      {pending.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {pending.map((p) => (
            <div
              key={p.localId}
              className="relative h-14 w-14 overflow-hidden rounded-lg border border-line"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.previewUrl}
                alt=""
                className="h-full w-full object-cover"
              />
              {p.uploading && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                  <Spinner size={18} className="text-white" />
                </div>
              )}
              <button
                type="button"
                onClick={() => removePending(p.localId)}
                className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-surface shadow"
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-end gap-1 rounded-2xl border border-line p-1">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          multiple
          hidden
          onChange={handleFilesSelected}
        />
        <Tooltip label="附加圖片">
          <IconButton
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
          >
            <Paperclip size={18} />
          </IconButton>
        </Tooltip>

        <Textarea
          maxRows={8}
          placeholder="輸入訊息…（Enter 送出，Shift+Enter 換行）"
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          className="px-2 py-1.5"
        />

        {isStreaming ? (
          <Tooltip label="停止產生">
            <IconButton onClick={onStop} tone="danger">
              <Square size={18} />
            </IconButton>
          </Tooltip>
        ) : (
          <Tooltip label="送出">
            <IconButton
              onClick={submit}
              disabled={
                disabled ||
                isUploading ||
                (!value.trim() && pending.length === 0)
              }
              tone="accent"
            >
              <Send size={18} />
            </IconButton>
          </Tooltip>
        )}
      </div>
    </div>
  );
}
