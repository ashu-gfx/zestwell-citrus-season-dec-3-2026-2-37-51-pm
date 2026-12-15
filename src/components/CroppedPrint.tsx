import { useRef, type CSSProperties } from 'react';
import { useSheetCrop } from '../utils/crop';

interface CroppedPrintProps {
  printIndex: number;
  className?: string;
  style?: CSSProperties;
  activeKey?: unknown;
  ariaLabel?: string;
}

export function CroppedPrint({
  printIndex,
  className,
  style,
  activeKey,
  ariaLabel,
}: CroppedPrintProps) {
  const ref = useRef<HTMLDivElement>(null);
  const cropStyle = useSheetCrop(ref, printIndex, activeKey);

  return (
    <div
      ref={ref}
      className={className}
      style={{ ...cropStyle, ...style }}
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
    />
  );
}
