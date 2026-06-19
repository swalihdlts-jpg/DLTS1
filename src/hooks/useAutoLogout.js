import { useEffect, useRef, useCallback } from 'react';

const TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes

export function useAutoLogout({ enabled, onLogout }) {
  const timerRef = useRef(null);

  const resetTimer = useCallback(() => {
    if (!enabled) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      onLogout();
    }, TIMEOUT_MS);
  }, [enabled, onLogout]);

  useEffect(() => {
    if (!enabled) return;

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    events.forEach(e => window.addEventListener(e, resetTimer, { passive: true }));
    resetTimer(); // start timer immediately

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      events.forEach(e => window.removeEventListener(e, resetTimer));
    };
  }, [enabled, resetTimer]);
}