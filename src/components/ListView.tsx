import { useRef } from 'react';
import { PRINTS } from '../data/prints';
import { CroppedPrint } from './CroppedPrint';
import { formatPrice, type CurrencyCode } from './Nav';
import type { ScreenRect } from '../three/GalleryController';

interface ListViewProps {
  open: boolean;
  currency: CurrencyCode;
  onSelectPrint: (printIndex: number, fromRect: ScreenRect) => void;
  onBackToGallery: () => void;
}

export function ListView({
  open,
  currency,
  onSelectPrint,
  onBackToGallery,
}: ListViewProps) {
  const cardImgRefs = useRef<Array<HTMLDivElement | null>>([]);

  return (
    <section id="list" className={open ? 'open' : ''} aria-hidden={!open}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          flexWrap: 'wrap',
          marginBottom: 'calc(36 * var(--w))',
        }}
      >
        <h2 className="list-heading" style={{ margin: 0 }}>
          CITRUS SEASON — ALL PRINTS
        </h2>
        <div className="gui-toggle" style={{ position: 'static' }} role="tablist" aria-label="View mode">
          <button
            type="button"
            role="tab"
            aria-selected={false}
            className="toggle-btn"
            onClick={onBackToGallery}
          >
            GALLERY
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={true}
            className="toggle-btn active"
          >
            LIST
          </button>
        </div>
      </div>

      <div className="list-grid">
        {PRINTS.map((item, idx) => (
          <button
            key={item.index}
            type="button"
            className="print-card"
            onClick={() => {
              const el = cardImgRefs.current[idx];
              const rect = el
                ? el.getBoundingClientRect()
                : { left: 0, top: 0, width: 168, height: 224 };
              onSelectPrint(item.index, {
                left: rect.left,
                top: rect.top,
                width: rect.width,
                height: rect.height,
              });
            }}
          >
            <div
              ref={(el) => {
                cardImgRefs.current[idx] = el;
              }}
              className="print-card-img"
            >
              <CroppedPrint
                printIndex={item.index}
                activeKey={open}
                style={{ width: '100%', height: '100%' }}
              />
            </div>
            <div className="print-card-title">{item.title}</div>
            <div className="print-card-artist">{item.artist}</div>
            <div className="print-card-price">{formatPrice(item.price, currency)}</div>
          </button>
        ))}
      </div>
    </section>
  );
}
