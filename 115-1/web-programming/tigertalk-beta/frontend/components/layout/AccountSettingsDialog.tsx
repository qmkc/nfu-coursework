'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/lib/auth-context';
import { ApiRequestError } from '@/lib/api';
import { useToast } from '@/lib/toast-context';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';

type AccountSettingsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function AccountSettingsDialog({
  open,
  onOpenChange,
}: AccountSettingsDialogProps) {
  const { user, updateProfile, changePassword } = useAuth();
  const { showSuccess } = useToast();

  const [displayName, setDisplayName] = useState('');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSubmitting, setProfileSubmitting] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);

  // 每次開啟都要重新同步成目前的使用者資料，不然關掉再打開會看到上次沒存檔的殘留草稿
  useEffect(() => {
    if (!open) return;
    setDisplayName(user?.displayName ?? '');
    setProfileError(null);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError(null);
  }, [open, user]);

  async function handleProfileSubmit(event: FormEvent) {
    event.preventDefault();
    setProfileError(null);
    const trimmed = displayName.trim();
    if (!trimmed) {
      setProfileError('顯示名稱不可為空');
      return;
    }

    setProfileSubmitting(true);
    try {
      await updateProfile(trimmed);
      showSuccess('顯示名稱已更新');
    } catch (err) {
      setProfileError(
        err instanceof ApiRequestError ? err.message : '更新失敗，請再試一次',
      );
    } finally {
      setProfileSubmitting(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent) {
    event.preventDefault();
    setPasswordError(null);

    if (newPassword.length < 8) {
      setPasswordError('新密碼至少需要 8 個字元');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('兩次輸入的新密碼不一致');
      return;
    }

    setPasswordSubmitting(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showSuccess('密碼已更新');
    } catch (err) {
      setPasswordError(
        err instanceof ApiRequestError ? err.message : '更新失敗，請再試一次',
      );
    } finally {
      setPasswordSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent style={{ width: '80%', minWidth: 320, maxWidth: 480 }}>
        <DialogTitle className="text-lg font-semibold text-ink">
          帳號設定
        </DialogTitle>
        <DialogDescription className="mt-1 text-sm text-muted">
          {user?.email}
        </DialogDescription>

        <form
          onSubmit={handleProfileSubmit}
          className="mt-5 flex flex-col gap-3 border-b border-line pb-5"
        >
          <p className="text-sm font-semibold text-ink">基本資料</p>
          {profileError && <Alert>{profileError}</Alert>}
          <Input
            label="顯示名稱"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            required
          />
          <Button
            type="submit"
            size="sm"
            disabled={profileSubmitting}
            className="self-start"
          >
            {profileSubmitting ? '儲存中…' : '儲存'}
          </Button>
        </form>

        <form
          onSubmit={handlePasswordSubmit}
          className="mt-5 flex flex-col gap-3"
        >
          <p className="text-sm font-semibold text-ink">變更密碼</p>
          {passwordError && <Alert>{passwordError}</Alert>}
          <Input
            label="目前密碼"
            type="password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            required
            autoComplete="current-password"
          />
          <Input
            label="新密碼"
            type="password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            required
            autoComplete="new-password"
          />
          <Input
            label="確認新密碼"
            type="password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
            autoComplete="new-password"
          />
          <Button
            type="submit"
            size="sm"
            disabled={passwordSubmitting}
            className="self-start"
          >
            {passwordSubmitting ? '更新中…' : '更新密碼'}
          </Button>
        </form>

        <DialogClose asChild>
          <Button variant="outline" fullWidth className="mt-5">
            關閉
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
