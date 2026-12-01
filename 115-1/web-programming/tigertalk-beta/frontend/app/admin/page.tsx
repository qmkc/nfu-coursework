'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  ShieldOff,
  Trash2,
  ArrowLeft,
  UserPlus,
  Pencil,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { useAdminUsers } from '@/hooks/useAdminUsers';
import { useAuditLog } from '@/hooks/useAuditLog';
import { useLoginAuditLog } from '@/hooks/useLoginAuditLog';
import { ApiRequestError } from '@/lib/api';
import { useToast } from '@/lib/toast-context';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { Spinner } from '@/components/ui/Spinner';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Tooltip } from '@/components/ui/Tooltip';
import { Avatar } from '@/components/ui/Avatar';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from '@/components/ui/Dialog';
import type { AdminUser, AuditLogEntry, LoginAuditLogEntry } from '@/lib/types';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('zh-TW', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('zh-TW', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

const AUDIT_ACTION_LABELS: Record<string, string> = {
  'user.create': '建立使用者',
  'user.delete': '刪除使用者',
  'user.update': '更新使用者資料',
  'user.set_admin': '變更管理員權限',
};

function auditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action;
}

function formatAuditDetails(details: AuditLogEntry['details']): string {
  if (!details) return '—';
  return Object.entries(details)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join('、');
}

function AuditLogSection({ enabled }: { enabled: boolean }) {
  const { logs, loading, loadingMore, hasMore, loadMore } = useAuditLog(enabled);

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner size={28} />
      </div>
    );
  }

  if (logs.length === 0) {
    return <p className="py-8 text-center text-sm text-muted">目前還沒有任何管理操作紀錄。</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-line text-xs font-medium text-muted">
            <th className="pb-2 pr-3">時間</th>
            <th className="pb-2 pr-3">管理員</th>
            <th className="pb-2 pr-3">動作</th>
            <th className="pb-2 pr-3">對象</th>
            <th className="pb-2 pr-3">IP 位址</th>
            <th className="pb-2">詳情</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((log) => (
            <tr key={log.id} className="border-b border-line align-top last:border-b-0">
              <td className="whitespace-nowrap py-3 pr-3 text-xs text-muted">
                {formatDateTime(log.createdAt)}
              </td>
              <td className="py-3 pr-3 text-sm text-ink">{log.adminEmail}</td>
              <td className="py-3 pr-3 text-sm text-ink">{auditActionLabel(log.action)}</td>
              <td className="py-3 pr-3 text-sm text-ink">{log.targetEmail ?? '—'}</td>
              <td className="whitespace-nowrap py-3 pr-3 text-xs text-muted">{log.ipAddress}</td>
              <td className="py-3 text-xs text-muted">{formatAuditDetails(log.details)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {hasMore && (
        <div className="flex justify-center py-4">
          <Button variant="outline" size="sm" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? '載入中…' : '載入更多'}
          </Button>
        </div>
      )}
    </div>
  );
}

const LOGIN_EVENT_LABELS: Record<string, string> = {
  login_success: '登入成功',
  login_failed: '登入失敗',
  logout: '登出',
};

function loginEventLabel(event: string): string {
  return LOGIN_EVENT_LABELS[event] ?? event;
}

function loginEventTone(event: string): string {
  if (event === 'login_failed') return 'text-danger';
  if (event === 'login_success') return 'text-ink';
  return 'text-muted';
}

function LoginLogSection({ enabled }: { enabled: boolean }) {
  const { logs, loading, loadingMore, hasMore, loadMore } = useLoginAuditLog(enabled);

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner size={28} />
      </div>
    );
  }

  if (logs.length === 0) {
    return <p className="py-8 text-center text-sm text-muted">目前還沒有任何登入紀錄。</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-line text-xs font-medium text-muted">
            <th className="pb-2 pr-3">時間</th>
            <th className="pb-2 pr-3">Email</th>
            <th className="pb-2 pr-3">事件</th>
            <th className="pb-2 pr-3">IP 位址</th>
            <th className="pb-2">User-Agent</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((log: LoginAuditLogEntry) => (
            <tr key={log.id} className="border-b border-line align-top last:border-b-0">
              <td className="whitespace-nowrap py-3 pr-3 text-xs text-muted">
                {formatDateTime(log.createdAt)}
              </td>
              <td className="py-3 pr-3 text-sm text-ink">{log.email}</td>
              <td className={`py-3 pr-3 text-sm font-medium ${loginEventTone(log.event)}`}>
                {loginEventLabel(log.event)}
              </td>
              <td className="whitespace-nowrap py-3 pr-3 text-xs text-muted">{log.ipAddress}</td>
              <td className="max-w-80 truncate py-3 text-xs text-muted" title={log.userAgent ?? ''}>
                {log.userAgent ?? '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {hasMore && (
        <div className="flex justify-center py-4">
          <Button variant="outline" size="sm" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? '載入中…' : '載入更多'}
          </Button>
        </div>
      )}
    </div>
  );
}

type UserRowProps = {
  targetUser: AdminUser;
  disabledReason: string | null;
  onToggleAdmin: () => void;
  onDeleteRequest: () => void;
  onEditRequest: () => void;
};

function UserRow({
  targetUser,
  disabledReason,
  onToggleAdmin,
  onDeleteRequest,
  onEditRequest,
}: UserRowProps) {
  const disabled = disabledReason != null;

  const editButton = (
    <IconButton size="sm" disabled={disabled} onClick={onEditRequest}>
      <Pencil size={16} />
    </IconButton>
  );
  const toggleButton = (
    <IconButton size="sm" disabled={disabled} onClick={onToggleAdmin}>
      {targetUser.isAdmin ? <ShieldOff size={16} /> : <ShieldCheck size={16} />}
    </IconButton>
  );
  const deleteButton = (
    <IconButton size="sm" tone="danger" disabled={disabled} onClick={onDeleteRequest}>
      <Trash2 size={16} />
    </IconButton>
  );

  return (
    <tr className="border-b border-line last:border-b-0">
      <td className="py-3 pr-3">
        <p className="text-sm font-medium text-ink">{targetUser.displayName}</p>
        <p className="text-xs text-muted">{targetUser.email}</p>
      </td>
      <td className="py-3 pr-3">
        {targetUser.isAdmin ? (
          <span className="rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">
            管理員
          </span>
        ) : (
          <span className="text-xs text-muted">一般使用者</span>
        )}
      </td>
      <td className="py-3 pr-3 text-xs text-muted">
        {formatDate(targetUser.createdAt)}
      </td>
      <td className="py-3">
        <div className="flex items-center gap-1">
          {disabled ? (
            <Tooltip label={disabledReason}>{editButton}</Tooltip>
          ) : (
            <Tooltip label="編輯">{editButton}</Tooltip>
          )}
          {disabled ? (
            <Tooltip label={disabledReason}>{toggleButton}</Tooltip>
          ) : (
            <Tooltip label={targetUser.isAdmin ? '取消管理員' : '設為管理員'}>
              {toggleButton}
            </Tooltip>
          )}
          {disabled ? (
            <Tooltip label={disabledReason}>{deleteButton}</Tooltip>
          ) : (
            <Tooltip label="刪除帳號">{deleteButton}</Tooltip>
          )}
        </div>
      </td>
    </tr>
  );
}

type CreateUserDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (
    email: string,
    password: string,
    displayName: string,
    isAdmin: boolean,
  ) => Promise<AdminUser>;
};

function CreateUserDialog({ open, onOpenChange, onCreate }: CreateUserDialogProps) {
  const { showSuccess } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // 每次打開都重置成空白表單，不然關掉再開會看到上次沒送出的殘留內容
  useEffect(() => {
    if (!open) return;
    setEmail('');
    setPassword('');
    setDisplayName('');
    setIsAdmin(false);
    setError(null);
  }, [open]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onCreate(email.trim(), password, displayName.trim(), isAdmin);
      showSuccess('已建立帳號');
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : '建立失敗，請再試一次',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle className="text-lg font-semibold text-ink">
          新增使用者
        </DialogTitle>
        <DialogDescription className="mt-1 text-sm text-muted">
          由管理員直接建立帳號，不受「允許自行註冊」設定限制。
        </DialogDescription>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
          {error && <Alert>{error}</Alert>}
          <Input
            label="電子郵件"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            autoFocus
          />
          <Input
            label="顯示名稱"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            required
          />
          <Input
            label="密碼"
            type="password"
            helperText="至少 8 個字元"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={isAdmin}
              onChange={(event) => setIsAdmin(event.target.checked)}
              className="h-4 w-4 rounded border-line accent-accent"
            />
            設為管理員
          </label>

          <div className="mt-2 flex gap-2">
            <DialogClose asChild>
              <Button type="button" variant="outline" fullWidth>
                取消
              </Button>
            </DialogClose>
            <Button type="submit" fullWidth disabled={submitting}>
              {submitting ? '建立中…' : '建立帳號'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type EditUserDialogProps = {
  targetUser: AdminUser | null;
  onOpenChange: (open: boolean) => void;
  onUpdate: (
    id: string,
    updates: { displayName?: string; newPassword?: string },
  ) => Promise<AdminUser>;
};

function EditUserDialog({ targetUser, onOpenChange, onUpdate }: EditUserDialogProps) {
  const { showSuccess } = useToast();
  const [displayName, setDisplayName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // targetUser 換人（或對話框重新打開）時，表單要跟著重設成那個人目前的資料
  useEffect(() => {
    if (!targetUser) return;
    setDisplayName(targetUser.displayName);
    setNewPassword('');
    setError(null);
  }, [targetUser]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!targetUser) return;
    setError(null);
    setSubmitting(true);
    try {
      await onUpdate(targetUser.id, {
        displayName: displayName.trim(),
        ...(newPassword ? { newPassword } : {}),
      });
      showSuccess('已更新使用者資料');
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : '更新失敗，請再試一次',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={targetUser != null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle className="text-lg font-semibold text-ink">
          編輯使用者
        </DialogTitle>
        <DialogDescription className="mt-1 text-sm text-muted">
          {targetUser?.email}
        </DialogDescription>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
          {error && <Alert>{error}</Alert>}
          <Input
            label="顯示名稱"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            required
            autoFocus
          />
          <Input
            label="重設密碼"
            type="password"
            helperText="留空代表不變更；要改的話至少 8 個字元"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />

          <div className="mt-2 flex gap-2">
            <DialogClose asChild>
              <Button type="button" variant="outline" fullWidth>
                取消
              </Button>
            </DialogClose>
            <Button type="submit" fullWidth disabled={submitting}>
              {submitting ? '儲存中…' : '儲存'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminPage() {
  const router = useRouter();
  const { user, status, logout } = useAuth();
  const isConfirmedAdmin = status === 'authenticated' && user?.isAdmin === true;
  const { users, loading, setAdmin, remove, createUser, updateUser } =
    useAdminUsers(isConfirmedAdmin);
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminUser | null>(null);
  const [tab, setTab] = useState<'users' | 'audit' | 'login'>('users');

  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/login/');
  }, [status, router]);

  async function handleLogout() {
    await logout();
    router.push('/login/');
  }

  if (status !== 'authenticated') {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner size={32} />
      </div>
    );
  }

  if (!user?.isAdmin) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-muted">這個頁面需要管理員權限。</p>
        <Link href="/c/" className="text-sm font-medium text-accent">
          回到對話
        </Link>
      </div>
    );
  }

  const currentUserId = user.id;
  const adminCount = users.filter((u) => u.isAdmin).length;

  function disabledReasonFor(targetUser: AdminUser): string | null {
    if (targetUser.id === currentUserId) return '不能對自己的帳號操作';
    if (targetUser.isAdmin && adminCount <= 1) return '必須保留至少一位管理員';
    return null;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center gap-2 border-b border-line px-4 py-3">
        <Tooltip label="回到對話">
          <IconButton onClick={() => router.push('/c/')} aria-label="回到對話">
            <ArrowLeft size={18} />
          </IconButton>
        </Tooltip>
        <Link href="/" className="font-display text-lg italic text-ink">
          TigerTalk
        </Link>
        <span className="text-sm text-muted">· 使用者管理</span>
        <div className="flex-1" />
        <ThemeToggle />
        <Button variant="outline" size="sm" onClick={handleLogout}>
          登出
        </Button>
      </header>

      <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex gap-1 rounded-lg border border-line p-1">
            <button
              type="button"
              onClick={() => setTab('users')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                tab === 'users' ? 'bg-accent/10 text-accent' : 'text-muted hover:text-ink'
              }`}
            >
              使用者
            </button>
            <button
              type="button"
              onClick={() => setTab('audit')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                tab === 'audit' ? 'bg-accent/10 text-accent' : 'text-muted hover:text-ink'
              }`}
            >
              操作紀錄
            </button>
            <button
              type="button"
              onClick={() => setTab('login')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                tab === 'login' ? 'bg-accent/10 text-accent' : 'text-muted hover:text-ink'
              }`}
            >
              登入紀錄
            </button>
          </div>
          {tab === 'users' && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <UserPlus size={16} />
              新增使用者
            </Button>
          )}
        </div>

        {tab === 'users' &&
          (loading ? (
            <div className="flex justify-center py-12">
              <Spinner size={28} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-line text-xs font-medium text-muted">
                    <th className="pb-2 pr-3">使用者</th>
                    <th className="pb-2 pr-3">角色</th>
                    <th className="pb-2 pr-3">建立時間</th>
                    <th className="pb-2">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((targetUser) => (
                    <UserRow
                      key={targetUser.id}
                      targetUser={targetUser}
                      disabledReason={disabledReasonFor(targetUser)}
                      onToggleAdmin={() => setAdmin(targetUser.id, !targetUser.isAdmin)}
                      onDeleteRequest={() => setDeleteTarget(targetUser)}
                      onEditRequest={() => setEditTarget(targetUser)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          ))}

        {tab === 'audit' && <AuditLogSection enabled={isConfirmedAdmin} />}
        {tab === 'login' && <LoginLogSection enabled={isConfirmedAdmin} />}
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
                刪除帳號
              </DialogTitle>
              <DialogDescription className="mt-1 text-sm text-muted">
                確定要刪除「{deleteTarget?.displayName}」（{deleteTarget?.email}
                ）嗎？這個人的所有對話紀錄也會一併刪除，此操作無法復原。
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
                  await remove(deleteTarget.id);
                  setDeleteTarget(null);
                } catch {
                  // remove() 已經跳過 toast，保留對話框讓使用者可以重試或取消
                }
              }}
            >
              刪除
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <CreateUserDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreate={createUser}
      />

      <EditUserDialog
        targetUser={editTarget}
        onOpenChange={(open) => !open && setEditTarget(null)}
        onUpdate={updateUser}
      />
    </div>
  );
}
