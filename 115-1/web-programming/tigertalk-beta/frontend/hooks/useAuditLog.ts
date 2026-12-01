'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiGet } from '@/lib/api';
import { errorMessage, useToast } from '@/lib/toast-context';
import type { AuditLogEntry } from '@/lib/types';

// enabled 跟 useAdminUsers 同一套作法：避免非管理員畫面多打一次這支管理員專用 API。
export function useAuditLog(enabled: boolean = true) {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const { showError } = useToast();

  const refresh = useCallback(async () => {
    try {
      const data = await apiGet<{ logs: AuditLogEntry[]; hasMore: boolean }>(
        '/admin/audit-log/list.php',
      );
      setLogs(data.logs);
      setHasMore(data.hasMore);
    } catch (err) {
      showError(errorMessage(err, '無法載入操作紀錄'));
      throw err;
    }
  }, [showError]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    setLoading(true);
    refresh()
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [enabled, refresh]);

  const loadMore = useCallback(async () => {
    // disabled 擋不住按鈕更新前的空檔，這裡自己擋，避免用同個 beforeId 重複發請求。
    if (loadingMore || logs.length === 0 || !hasMore) return;
    const lastId = logs[logs.length - 1].id;
    setLoadingMore(true);
    try {
      const data = await apiGet<{ logs: AuditLogEntry[]; hasMore: boolean }>(
        `/admin/audit-log/list.php?beforeId=${lastId}`,
      );
      setLogs((prev) => [...prev, ...data.logs]);
      setHasMore(data.hasMore);
    } catch (err) {
      showError(errorMessage(err, '載入更早的紀錄失敗，請再試一次'));
    } finally {
      setLoadingMore(false);
    }
  }, [logs, hasMore, loadingMore, showError]);

  return { logs, loading, loadingMore, hasMore, loadMore, refresh };
}
