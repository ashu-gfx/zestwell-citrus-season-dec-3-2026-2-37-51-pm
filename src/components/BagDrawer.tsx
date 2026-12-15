import { useState, type CSSProperties } from 'react';
import { Trash2 } from 'lucide-react';
import { prefersReducedMotion, type PrintItem } from '../data/prints';
import { CroppedPrint } from './CroppedPrint';
import { formatPrice, type CurrencyCode } from './Nav';

export interface BagLine {
  key: string;
  print: PrintItem;
  paper: string;
  size: string;
  signature: string;
  frame: string;
  quantity: number;
  addedAt: number;
}

interface BagDrawerProps {
  open: boolean;
  items: BagLine[];
  lastAddedKey: string | null;
  currency: CurrencyCode;
  onClose: () => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
}

export function BagDrawer({
  open,
  items,
  lastAddedKey,
  currency,
  onClose,
  onUpdateQty,
  onRemoveItem,
}: BagDrawerProps) {
  const [checkedOut, setCheckedOut] = useState(false);

  const subtotal = items.reduce(
    (sum, item) => sum + item.print.price * item.quantity,
    0,
  );

  const bagDelay = prefersReducedMotion() ? '0ms' : '750ms';

  return (
    <>
      <div
        className={`drawer-backdrop ${open ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`drawer ${open ? 'open' : ''}`}
        role="dialog"
        aria-label="Shopping bag"
        aria-hidden={!open}
      >
        <div className="drawer-header">
          <h2 className="drawer-title">YOUR BAG</h2>
          <button
            type="button"
            className="drawer-close"
            onClick={onClose}
            aria-label="Close bag"
          >
            ×
          </button>
        </div>

        <div className="drawer-body">
          {items.length === 0 ? (
            <div className="drawer-empty">YOUR BAG IS EMPTY</div>
          ) : (
            items.map((item) => {
              const isEntering = item.key === lastAddedKey;
              return (
                <div
                  key={item.key}
                  className={`bag-item ${isEntering ? 'entering' : ''}`}
                  style={{ '--bag-delay': bagDelay } as CSSProperties}
                >
                  <CroppedPrint
                    printIndex={item.print.index}
                    activeKey={`${open}-${item.key}`}
                    className="bag-thumb"
                    ariaLabel={item.print.title}
                  />
                  <div className="bag-info">
                    <div className="bag-item-title">{item.print.title}</div>
                    <div className="bag-item-artist">{item.print.artist}</div>
                    <div className="bag-item-meta">
                      {item.size} · {item.frame}
                    </div>
                    <div className="bag-item-controls">
                      <div className="bag-stepper">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, -1)}
                          aria-label="Decrease quantity"
                        >
                          −
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, 1)}
                          aria-label="Increase quantity"
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        className="bag-remove"
                        onClick={() => onRemoveItem(item.key)}
                        aria-label={`Remove ${item.print.title}`}
                      >
                        <Trash2 size={15} strokeWidth={1.6} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="drawer-footer">
          <div className="drawer-subtotal-row">
            <span>Subtotal</span>
            <span className="drawer-subtotal-val">{formatPrice(subtotal, currency)}</span>
          </div>
          <button
            type="button"
            className="checkout-btn"
            disabled={items.length === 0}
            style={{ opacity: items.length === 0 ? 0.5 : 1 }}
            onClick={() => {
              if (items.length > 0) {
                setCheckedOut(true);
                window.setTimeout(() => setCheckedOut(false), 3500);
              }
            }}
          >
            CHECKOUT →
          </button>
          {checkedOut && (
            <div className="checkout-note">
              Order summary prepared for {items.reduce((a, b) => a + b.quantity, 0)} print(s).
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
