import { useEffect, useState, type CSSProperties, type RefObject } from 'react';
import { getSheetCell, SHEET_HEIGHT, SHEET_URL, SHEET_WIDTH } from '../data/prints';

export function computeCropStyle(printIndex: number, width: number, height: number): CSSProperties {
  if (width <= 0 || height <= 0) {
    return {
      backgroundImage: `url("${SHEET_URL}")`,
      backgroundRepeat: 'no-repeat',
    };
  }
  const { x, y, w, h } = getSheetCell(printIndex);
  const sx = width / w;
  const sy = height / h;
  return {
    backgroundImage: `url("${SHEET_URL}")`,
    backgroundRepeat: 'no-repeat',
    backgroundSize: `${SHEET_WIDTH * sx}px ${SHEET_HEIGHT * sy}px`,
    backgroundPosition: `${-x * sx}px ${-y * sy}px`,
  };
}

export function useSheetCrop(
  ref: RefObject<HTMLElement | null>,
  printIndex: number,
  activeKey?: unknown,
): CSSProperties {
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };

    measure();

    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    window.addEventListener('resize', measure);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [ref, printIndex, activeKey]);

  return computeCropStyle(printIndex, size.w, size.h);
}
