import { useEffect } from 'react';

export function useQuizTimer(
  isRunning: boolean,
  onTick: () => void
): void {
  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      onTick();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunning, onTick]);
}

export function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
