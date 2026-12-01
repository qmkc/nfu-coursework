'use client';

import { useEffect, useRef, useState } from 'react';

type LongTask = {
  duration: number;
  time: number;
};

// 僅限開發環境使用的效能監測小工具：FPS 計數＋瀏覽器 Long Tasks API
// （主執行緒被卡住超過 50ms 即算一次），用來客觀判斷畫面卡頓，而非憑感覺猜測
export function PerfMonitor() {
  const [fps, setFps] = useState(60);
  const [longTasks, setLongTasks] = useState<LongTask[]>([]);
  const frameTimesRef = useRef<number[]>([]);

  useEffect(() => {
    let rafId: number;
    function tick(now: number) {
      const frames = frameTimesRef.current;
      frames.push(now);
      const cutoff = now - 1000;
      while (frames.length > 0 && frames[0] < cutoff) frames.shift();
      setFps(frames.length);
      rafId = requestAnimationFrame(tick);
    }
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    if (typeof PerformanceObserver === 'undefined') return;
    const observer = new PerformanceObserver((list) => {
      const entries = list.getEntries().map((entry) => ({
        duration: Math.round(entry.duration),
        time: Math.round(entry.startTime),
      }));
      setLongTasks((prev) => [...entries, ...prev].slice(0, 25));
    });
    try {
      observer.observe({ entryTypes: ['longtask'] });
    } catch {
      // 此瀏覽器不支援 Long Tasks API，仍會顯示 FPS
    }
    return () => observer.disconnect();
  }, []);

  const fpsColor =
    fps >= 50
      ? 'text-emerald-400'
      : fps >= 30
        ? 'text-amber-400'
        : 'text-red-400';

  return (
    <div className="fixed bottom-2 right-2 z-9999 w-56 rounded-lg bg-black/85 p-2 font-mono text-[11px] text-white shadow-lg">
      <div className="flex items-center justify-between">
        <span className={fpsColor}>{fps} FPS</span>
        <span className="text-white/50">long tasks (&gt;50ms)</span>
      </div>
      {longTasks.length > 0 && (
        <div className="mt-1 max-h-40 space-y-0.5 overflow-y-auto">
          {longTasks.map((task, i) => (
            <div key={i} className="text-amber-300">
              {task.duration}ms @ {(task.time / 1000).toFixed(1)}s
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
