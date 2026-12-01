'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiDelete, apiGet, apiPost } from '@/lib/api';
import { errorMessage, useToast } from '@/lib/toast-context';
import type { AdminUser } from '@/lib/types';

export function useAdminUsers(enabled: boolean = true) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const { showError } = useToast();

  const refresh = useCallback(async () => {
    try {
      const data = await apiGet<{ users: AdminUser[] }>('/admin/users/list.php');
      setUsers(data.users);
    } catch (err) {
      showError(errorMessage(err, '無法載入使用者列表'));
      throw err;
    }
  }, [showError]);

  useEffect(() => {
    // 後端本身會擋權限，這裡的 enabled 只是避免非管理員畫面多打一次這支 API。
    if (!enabled) {
      setLoading(false);
      return;
    }
    setLoading(true);
    refresh()
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [enabled, refresh]);

  const setAdmin = useCallback(
    async (id: string, isAdmin: boolean) => {
      try {
        await apiPost('/admin/users/set-admin.php', { id, isAdmin });
        setUsers((prev) =>
          prev.map((u) => (u.id === id ? { ...u, isAdmin } : u)),
        );
      } catch (err) {
        showError(errorMessage(err, '更新管理員狀態失敗，請再試一次'));
        throw err;
      }
    },
    [showError],
  );

  const remove = useCallback(
    async (id: string) => {
      try {
        await apiDelete(`/admin/users/delete.php?id=${id}`);
        setUsers((prev) => prev.filter((u) => u.id !== id));
      } catch (err) {
        showError(errorMessage(err, '刪除帳號失敗，請再試一次'));
        throw err;
      }
    },
    [showError],
  );

  const createUser = useCallback(
    async (
      email: string,
      password: string,
      displayName: string,
      isAdmin: boolean,
    ) => {
      try {
        const data = await apiPost<{ user: AdminUser }>(
          '/admin/users/create.php',
          { email, password, displayName, isAdmin },
        );
        setUsers((prev) => [...prev, data.user]);
        return data.user;
      } catch (err) {
        showError(errorMessage(err, '建立使用者失敗，請再試一次'));
        throw err;
      }
    },
    [showError],
  );

  const updateUser = useCallback(
    async (
      id: string,
      updates: { displayName?: string; newPassword?: string },
    ) => {
      try {
        const data = await apiPost<{ user: AdminUser }>(
          '/admin/users/update.php',
          { id, ...updates },
        );
        setUsers((prev) => prev.map((u) => (u.id === id ? data.user : u)));
        return data.user;
      } catch (err) {
        showError(errorMessage(err, '更新使用者失敗，請再試一次'));
        throw err;
      }
    },
    [showError],
  );

  return { users, loading, refresh, setAdmin, remove, createUser, updateUser };
}
