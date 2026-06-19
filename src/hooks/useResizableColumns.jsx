import { useCallback, useEffect, useMemo, useState } from 'react';

export default function useResizableColumns(storageKey, defaultWidths, minWidth = 50) {
  const [widths, setWidths] = useState(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(storageKey) : null;
    if (!saved) return defaultWidths;

    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) && parsed.length === defaultWidths.length ? parsed : defaultWidths;
  });

  useEffect(() => {
    window.localStorage.setItem(storageKey, JSON.stringify(widths));
  }, [storageKey, widths]);

  const startResize = useCallback((index, event) => {
    event.preventDefault();
    event.stopPropagation();

    const startX = event.touches?.[0]?.clientX ?? event.clientX;
    const startWidth = widths[index];

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMove = (moveEvent) => {
      const currentX = moveEvent.touches?.[0]?.clientX ?? moveEvent.clientX;
      const nextWidth = Math.max(minWidth, startWidth + currentX - startX);
      setWidths(current => current.map((width, i) => (i === index ? nextWidth : width)));
    };

    const onEnd = () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onEnd);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onEnd);
    window.addEventListener('touchmove', onMove);
    window.addEventListener('touchend', onEnd);
  }, [minWidth, widths]);

  const resetWidths = useCallback(() => setWidths(defaultWidths), [defaultWidths]);
  const totalWidth = useMemo(() => widths.reduce((sum, width) => sum + width, 0), [widths]);

  return { widths, startResize, resetWidths, totalWidth };
}