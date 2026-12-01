'use client';

import { useEffect, useRef, useState } from 'react';

// 跟 useDeferredValue 不同：這裡是真的限制更新頻率（每 intervalMs 最多一次，
// 最後一次變化保證補上），不是只給 React 排程優先度的提示。
export function useThrottledValue<T>(value: T, intervalMs: number): T {
  const [throttled, setThrottled] = useState(value);
  const lastCommitRef = useRef(Date.now());

  useEffect(() => {
    const elapsed = Date.now() - lastCommitRef.current;
    if (elapsed >= intervalMs) {
      lastCommitRef.current = Date.now();
      setThrottled(value);
      return;
    }
    const timeout = setTimeout(() => {
      lastCommitRef.current = Date.now();
      setThrottled(value);
    }, intervalMs - elapsed);
    return () => clearTimeout(timeout);
  }, [value, intervalMs]);

  return throttled;
}
