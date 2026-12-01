'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Check,
  X,
  Share2,
  Download,
  Copy,
} from 'lucide-react';
import { apiGet } from '@/lib/api';
import { exportConversationAsMarkdown } from '@/lib/conversation-export';
import { errorMessage, useToast } from '@/lib/toast-context';
import type { Conversation } from '@/lib/types';
import { groupConversationsByDate } from '@/lib/date-groups';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { IconButton } from '@/components/ui/IconButton';
import { Avatar } from '@/components/ui/Avatar';
import { Spinner } from '@/components/ui/Spinner';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from '@/components/ui/Dialog';
import {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
} from '@/components/ui/ContextMenu';

type SidebarProps = {
  conversations: Conversation[];
  loading: boolean;
  activeId: string | null;
  onNewChat: () => void;
  onSelect: (
    id: string,
    highlightMessageId?: string,
    highlightTerm?: string,
  ) => void;
  onRename: (id: string, title: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onEnableShare: (id: string) => Promise<string>;
  onDisableShare: (id: string) => Promise<void>;
};

type ConversationRowProps = {
  conversation: Conversation;
  isActive: boolean;
  isEditing: boolean;
  editingValue: string;
  onEditingValueChange: (value: string) => void;
  onCommitEdit: () => void;
  onCancelEdit: () => void;
  onSelect: () => void;
  onStartEdit: () => void;
  onDeleteRequest: () => void;
  onShareRequest: () => void;
  onExportRequest: () => void;
};

// 一般瀏覽（依日期分組）跟搜尋結果（扁平列表）共用這個 row，行為完全一樣
function ConversationRow({
  conversation,
  isActive,
  isEditing,
  editingValue,
  onEditingValueChange,
  onCommitEdit,
  onCancelEdit,
  onSelect,
  onStartEdit,
  onDeleteRequest,
  onShareRequest,
  onExportRequest,
}: ConversationRowProps) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          onClick={onSelect}
          className={`group mx-2 mb-0.5 flex cursor-pointer items-center gap-1 rounded-lg px-3 py-2 text-sm ${
            isActive
              ? 'bg-accent text-accent-contrast'
              : 'text-ink hover:bg-ink/5'
          }`}
        >
          {isEditing ? (
            <div
              className="flex w-full items-center gap-1"
              onClick={(event) => event.stopPropagation()}
            >
              <input
                autoFocus
                value={editingValue}
                onChange={(event) => onEditingValueChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') onCommitEdit();
                  if (event.key === 'Escape') onCancelEdit();
                }}
                className="w-full rounded border border-line bg-surface px-2 py-1 text-sm text-ink outline-none focus:border-accent"
              />
              <IconButton size="sm" onClick={onCommitEdit}>
                <Check size={14} />
              </IconButton>
              <IconButton size="sm" onClick={onCancelEdit}>
                <X size={14} />
              </IconButton>
            </div>
          ) : (
            <>
              <span className="flex-1 truncate" title={conversation.title}>
                {conversation.title}
              </span>
              <div className="hidden items-center gap-0.5 group-hover:flex">
                <IconButton
                  size="sm"
                  variant={isActive ? 'onAccent' : 'default'}
                  onClick={(event) => {
                    event.stopPropagation();
                    onStartEdit();
                  }}
                >
                  <Pencil size={14} />
                </IconButton>
                <IconButton
                  size="sm"
                  variant={isActive ? 'onAccent' : 'default'}
                  onClick={(event) => {
                    event.stopPropagation();
                    onDeleteRequest();
                  }}
                >
                  <Trash2 size={14} />
                </IconButton>
              </div>
            </>
          )}
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={onStartEdit}>
          <Pencil size={14} />
          重新命名
        </ContextMenuItem>
        <ContextMenuItem onSelect={onShareRequest}>
          <Share2 size={14} />
          分享
        </ContextMenuItem>
        <ContextMenuItem onSelect={onExportRequest}>
          <Download size={14} />
          匯出為 Markdown
        </ContextMenuItem>
        <ContextMenuItem danger onSelect={onDeleteRequest}>
          <Trash2 size={14} />
          刪除
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

export function Sidebar({
  conversations,
  loading,
  activeId,
  onNewChat,
  onSelect,
  onRename,
  onDelete,
  onEnableShare,
  onDisableShare,
}: SidebarProps) {
  const { showError } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<Conversation[] | null>(
    null,
  );
  const [searching, setSearching] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Conversation | null>(null);
  const [shareTarget, setShareTarget] = useState<Conversation | null>(null);
  const [sharePending, setSharePending] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  const isSearchMode = searchTerm.trim() !== '';

  // 側邊欄沒有載入訊息內容，搜尋訊息內容必須查後端，所以一律走 API 而非本地過濾
  useEffect(() => {
    const term = searchTerm.trim();
    if (!term) {
      setSearchResults(null);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(() => {
      apiGet<{ conversations: Conversation[] }>(
        `/conversations/search.php?q=${encodeURIComponent(term)}`,
      )
        .then((data) => {
          if (!cancelled) setSearchResults(data.conversations);
        })
        .catch((err) => {
          if (!cancelled) {
            showError(errorMessage(err, '搜尋失敗，請再試一次'));
            setSearchResults([]);
          }
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchTerm, showError]);

  const groups = useMemo(
    () => groupConversationsByDate(conversations),
    [conversations],
  );

  function startEditing(conversation: Conversation) {
    setEditingId(conversation.id);
    setEditingValue(conversation.title);
  }

  async function commitEditing() {
    if (editingId == null) return;
    const title = editingValue.trim();
    if (!title) {
      setEditingId(null);
      return;
    }
    try {
      await onRename(editingId, title);
      setEditingId(null);
    } catch {
      // onRename 已經跳過 toast 顯示錯誤了，這裡保留編輯框讓使用者可以重試或取消
    }
  }

  async function handleExport(conversation: Conversation) {
    try {
      await exportConversationAsMarkdown(conversation.id, conversation.title);
    } catch (err) {
      showError(errorMessage(err, '匯出對話失敗，請再試一次'));
    }
  }

  function rowProps(conversation: Conversation): ConversationRowProps {
    return {
      conversation,
      isActive: conversation.id === activeId,
      isEditing: editingId === conversation.id,
      editingValue,
      onEditingValueChange: setEditingValue,
      onCommitEdit: commitEditing,
      onCancelEdit: () => setEditingId(null),
      // matchedMessageId 只有搜尋結果才會有值，一般瀏覽模式下維持原本行為即可
      onSelect: () =>
        onSelect(
          conversation.id,
          conversation.matchedMessageId ?? undefined,
          searchTerm.trim() || undefined,
        ),
      onStartEdit: () => startEditing(conversation),
      onDeleteRequest: () => setDeleteTarget(conversation),
      onShareRequest: () => {
        setShareCopied(false);
        setShareTarget(conversation);
      },
      onExportRequest: () => handleExport(conversation),
    };
  }

  const shareUrl =
    shareTarget?.shareToken != null && typeof window !== 'undefined'
      ? `${window.location.origin}/share/?token=${shareTarget.shareToken}`
      : null;

  async function handleEnableShare() {
    if (!shareTarget) return;
    setSharePending(true);
    try {
      const token = await onEnableShare(shareTarget.id);
      setShareTarget({ ...shareTarget, shareToken: token });
    } catch {
      // onEnableShare 已經跳過 toast，維持對話框開著讓使用者可以重試
    } finally {
      setSharePending(false);
    }
  }

  async function handleDisableShare() {
    if (!shareTarget) return;
    setSharePending(true);
    try {
      await onDisableShare(shareTarget.id);
      setShareTarget(null);
    } catch {
      // 同上，保留對話框
    } finally {
      setSharePending(false);
    }
  }

  async function handleCopyShareLink() {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 1500);
  }

  return (
    <div className="flex h-full flex-col">
      <div className="p-3">
        <Button
          variant="outline"
          fullWidth
          className="justify-start"
          onClick={onNewChat}
        >
          <Plus size={16} />
          新對話
        </Button>
      </div>

      <div className="px-3 pb-2">
        <Input
          placeholder="搜尋對話或訊息內容"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          leadingIcon={<Search size={16} />}
        />
      </div>

      <div className="flex-1 overflow-y-auto">
        {isSearchMode ? (
          <div className="mb-2">
            <p className="px-4 py-1.5 text-xs font-medium text-muted">
              搜尋結果
            </p>
            {searching && (
              <p className="px-4 py-1.5 text-sm text-muted">搜尋中…</p>
            )}
            {!searching && (searchResults ?? []).length === 0 && (
              <p className="px-4 py-1.5 text-sm text-muted">找不到符合的對話</p>
            )}
            {!searching &&
              (searchResults ?? []).map((conversation) => (
                <ConversationRow
                  key={conversation.id}
                  {...rowProps(conversation)}
                />
              ))}
          </div>
        ) : (
          <>
            {loading && <p className="p-4 text-sm text-muted">載入中…</p>}
            {!loading && conversations.length === 0 && (
              <p className="p-4 text-sm text-muted">尚無對話紀錄</p>
            )}
            {groups.map((group) => (
              <div key={group.label} className="mb-2">
                <p className="px-4 py-1.5 text-xs font-medium text-muted">
                  {group.label}
                </p>
                {group.items.map((conversation) => (
                  <ConversationRow
                    key={conversation.id}
                    {...rowProps(conversation)}
                  />
                ))}
              </div>
            ))}
          </>
        )}
      </div>

      <Dialog
        open={deleteTarget != null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          <div className="flex flex-col items-center gap-3 text-center">
            <Avatar color="var(--color-danger)" size={48}>
              <Trash2 size={22} />
            </Avatar>
            <div>
              <DialogTitle className="text-lg font-semibold text-ink">
                刪除對話
              </DialogTitle>
              <DialogDescription className="mt-1 text-sm text-muted">
                確定要刪除「{deleteTarget?.title}」嗎？此操作無法復原。
              </DialogDescription>
            </div>
          </div>
          <div className="mt-5 flex gap-2">
            <DialogClose asChild>
              <Button variant="outline" fullWidth>
                取消
              </Button>
            </DialogClose>
            <Button
              fullWidth
              tone="danger"
              onClick={async () => {
                if (!deleteTarget) return;
                try {
                  await onDelete(deleteTarget.id);
                  setDeleteTarget(null);
                } catch {
                  // onDelete 已經跳過 toast，保留對話框讓使用者可以重試或取消
                }
              }}
            >
              刪除
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={shareTarget != null}
        onOpenChange={(open) => !open && setShareTarget(null)}
      >
        <DialogContent>
          <div className="flex flex-col items-center gap-3 text-center">
            <Avatar size={48}>
              <Share2 size={22} />
            </Avatar>
            <div>
              <DialogTitle className="text-lg font-semibold text-ink">
                分享對話
              </DialogTitle>
              <DialogDescription className="mt-1 text-sm text-muted">
                {shareUrl
                  ? '任何拿到這個連結的人都能檢視目前的對話內容（不需要登入）。'
                  : `建立公開連結來分享「${shareTarget?.title ?? ''}」，任何人拿到連結都能檢視（不需要登入）。`}
              </DialogDescription>
            </div>
          </div>

          {shareUrl && (
            <div className="mt-4 flex items-center gap-2">
              <Input
                readOnly
                value={shareUrl}
                onFocus={(e) => e.target.select()}
              />
              <IconButton onClick={handleCopyShareLink} aria-label="複製連結">
                {shareCopied ? <Check size={16} /> : <Copy size={16} />}
              </IconButton>
            </div>
          )}

          <div className="mt-5 flex gap-2">
            <DialogClose asChild>
              <Button variant="outline" fullWidth>
                關閉
              </Button>
            </DialogClose>
            {shareUrl ? (
              <Button
                fullWidth
                tone="danger"
                disabled={sharePending}
                onClick={handleDisableShare}
              >
                {sharePending ? <Spinner size={16} /> : '停止分享'}
              </Button>
            ) : (
              <Button
                fullWidth
                disabled={sharePending}
                onClick={handleEnableShare}
              >
                {sharePending ? <Spinner size={16} /> : '建立分享連結'}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
