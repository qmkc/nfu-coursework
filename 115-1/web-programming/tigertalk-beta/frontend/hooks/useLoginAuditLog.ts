'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiGet } from '@/lib/api';
import { errorMessage, useToast } from '@/lib/toast-context';
import type { LoginAuditLogEntry } from '@/lib/types';

// 跟 useAuditLog 同一套作法：enabled 避免非管理員的畫面多打一次這支管理員專用的 API。
export function useLoginAuditLog(enabled: boolean = true) {
  const [logs, setLogs] = useState<LoginAuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const { showError } = useToast();

  const refresh = useCallback(async () => {
    try {
      const data = await apiGet<{ logs: LoginAuditLogEntry[]; hasMore: boolean }>(
        '/admin/login-log/list.php',
      );
      setLogs(data.logs);
      setHasMore(data.hasMore);
    } catch (err) {
      showError(errorMessage(err, '無法載入登入紀錄'));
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
    // 同樣道理：disabled 按鈕擋不住 UI 更新前的那個空檔，這裡要自己擋重複呼叫。
    if (loadingMore || logs.length === 0 || !hasMore) return;
    const lastId = logs[logs.length - 1].id;
    setLoadingMore(true);
    try {
      const data = await apiGet<{ logs: LoginAuditLogEntry[]; hasMore: boolean }>(
        `/admin/login-log/list.php?beforeId=${lastId}`,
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
