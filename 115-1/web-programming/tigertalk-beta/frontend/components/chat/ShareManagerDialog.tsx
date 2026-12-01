'use client';

import { useState } from 'react';
import { Check, Copy, Share2, X } from 'lucide-react';
import { errorMessage, useToast } from '@/lib/toast-context';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from '@/components/ui/Dialog';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import type { Conversation } from '@/lib/types';

type ShareManagerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversations: Conversation[];
  onDisableShare: (id: string) => Promise<void>;
};

function shareUrlFor(token: string): string {
  return `${window.location.origin}/share/?token=${token}`;
}

function ShareRow({
  conversation,
  onDisableShare,
}: {
  conversation: Conversation;
  onDisableShare: (id: string) => Promise<void>;
}) {
  const { showError } = useToast();
  const [copied, setCopied] = useState(false);
  const [revoking, setRevoking] = useState(false);

  async function handleCopy() {
    if (!conversation.shareToken) return;
    await navigator.clipboard.writeText(shareUrlFor(conversation.shareToken));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function handleRevoke() {
    setRevoking(true);
    try {
      await onDisableShare(conversation.id);
    } catch (err) {
      showError(errorMessage(err, '取消分享失敗，請再試一次'));
    } finally {
      setRevoking(false);
    }
  }

  return (
    <div className="flex items-center gap-2 border-b border-line py-2 last:border-b-0">
      <span
        className="flex-1 truncate text-sm text-ink"
        title={conversation.title}
      >
        {conversation.title}
      </span>
      <IconButton size="sm" onClick={handleCopy} aria-label="複製連結">
        {copied ? <Check size={14} /> : <Copy size={14} />}
      </IconButton>
      <IconButton
        size="sm"
        tone="danger"
        disabled={revoking}
        onClick={handleRevoke}
        aria-label="停止分享"
      >
        <X size={14} />
      </IconButton>
    </div>
  );
}

export function ShareManagerDialog({
  open,
  onOpenChange,
  conversations,
  onDisableShare,
}: ShareManagerDialogProps) {
  const shared = conversations.filter((c) => c.shareToken != null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <div className="flex flex-col items-center gap-3 text-center">
          <Avatar size={48}>
            <Share2 size={22} />
          </Avatar>
          <div>
            <DialogTitle className="text-lg font-semibold text-ink">
              管理分享連結
            </DialogTitle>
            <DialogDescription className="mt-1 text-sm text-muted">
              目前公開分享中的對話，可以複製連結或立刻停止分享。
            </DialogDescription>
          </div>
        </div>

        <div className="mt-4 max-h-80 overflow-y-auto">
          {shared.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">
              目前沒有已分享的對話。
            </p>
          ) : (
            shared.map((conversation) => (
              <ShareRow
                key={conversation.id}
                conversation={conversation}
                onDisableShare={onDisableShare}
              />
            ))
          )}
        </div>

        <DialogClose asChild>
          <Button variant="outline" fullWidth className="mt-5">
            關閉
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
