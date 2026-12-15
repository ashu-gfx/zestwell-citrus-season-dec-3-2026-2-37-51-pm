import { useRef, useState, type RefObject } from 'react';
import { Bookmark, Box } from 'lucide-react';
import {
  ACCORDIONS,
  FRAME_OPTIONS,
  PAPER_OPTIONS,
  PRINTS,
  SIGNATURE_OPTIONS,
  SIZE_OPTIONS,
  type PrintItem,
} from '../data/prints';
import { CroppedPrint } from './CroppedPrint';
import { formatPrice, type CurrencyCode } from './Nav';
import type { ScreenRect } from '../three/GalleryController';

export interface AddToBagPayload {
  print: PrintItem;
  paper: string;
  size: string;
  signature: string;
  frame: string;
  quantity: number;
}

interface PrintPageProps {
  open: boolean;
  print: PrintItem;
  imageVisible: boolean;
  detailsRevealed: boolean;
  currency: CurrencyCode;
  savedIndices: number[];
  artBoxRef: RefObject<HTMLDivElement | null>;
  pageScrollRef: RefObject<HTMLElement | null>;
  onToggleSave: (printIndex: number) => void;
  onViewInRoom: (printIndex: number) => void;
  onAddToBag: (payload: AddToBagPayload) => void;
  onOpenCollectionPrint: (printIndex: number, fromRect: ScreenRect) => void;
}

export function PrintPage({
  open,
  print,
  imageVisible,
  detailsRevealed,
  currency,
  savedIndices,
  artBoxRef,
  pageScrollRef,
  onToggleSave,
  onViewInRoom,
  onAddToBag,
  onOpenCollectionPrint,
}: PrintPageProps) {
  const [paper, setPaper] = useState<string>(PAPER_OPTIONS[0]);
  const [size, setSize] = useState<string>(SIZE_OPTIONS[0]);
  const [signature, setSignature] = useState<string>(SIGNATURE_OPTIONS[0]);
  const [frame, setFrame] = useState<string>(FRAME_OPTIONS[0]);
  const [quantity, setQuantity] = useState<number>(1);
  const [openAccordions, setOpenAccordions] = useState<Record<string, boolean>>({});
  const cardImgRefs = useRef<Array<HTMLDivElement | null>>([]);

  const isSaved = savedIndices.includes(print.index);
  const detailsCls = detailsRevealed ? 'details-shown' : 'details-hidden';

  const collectionPrints = [0, 1, 2, 3].map(
    (offset) => PRINTS[(print.index + offset) % PRINTS.length],
  );

  const toggleAccordion = (id: string) => {
    setOpenAccordions((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <section
      id="page"
      ref={pageScrollRef}
      className={open ? 'open' : ''}
      aria-hidden={!open}
    >
      <div className="page-grid">
        <div className="page-left">
          <div
            ref={artBoxRef}
            className="page-art-box"
            style={{ opacity: imageVisible ? 1 : 0 }}
          >
            <CroppedPrint
              printIndex={print.index}
              activeKey={`${open}-${print.index}`}
              ariaLabel={`${print.title} by ${print.artist}`}
              style={{ width: '100%', height: '100%' }}
            />
          </div>

          <div className={`page-meta-row ${detailsCls}`}>
            <span>1/1</span>
            <button
              type="button"
              className="meta-view-room"
              onClick={() => onViewInRoom(print.index)}
            >
              <Box strokeWidth={1.6} />
              <span>View in room</span>
            </button>
            <button
              type="button"
              className="meta-bookmark"
              onClick={() => onToggleSave(print.index)}
              aria-label={isSaved ? 'Remove bookmark' : 'Bookmark print'}
              aria-pressed={isSaved}
            >
              <Bookmark
                strokeWidth={1.6}
                fill={isSaved ? 'currentColor' : 'none'}
              />
            </button>
          </div>
        </div>

        <div className={`page-right ${detailsCls}`}>
          <h2 className="page-title">{print.title}</h2>
          <p className="page-artist">{print.artist}</p>
          <p className="page-desc">{print.description}</p>
          <p className="page-price">{formatPrice(print.price, currency)}</p>
          <p className="page-tax">Prices include VAT. Shipping calculated at checkout.</p>

          <div className="option-groups">
            <div>
              <div className="option-label">
                <span>Paper</span>
                <span className="option-label-value">{paper}</span>
              </div>
              <div className="chip-row">
                {PAPER_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    className={`chip ${paper === opt ? 'selected' : ''}`}
                    onClick={() => setPaper(opt)}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="option-label">
                <span>Size</span>
                <span className="option-label-value">{size}</span>
              </div>
              <div className="chip-row">
                {SIZE_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    className={`chip ${size === opt ? 'selected' : ''}`}
                    onClick={() => setSize(opt)}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="option-label">
                <span>Signature</span>
                <span className="option-label-value">{signature}</span>
              </div>
              <div className="chip-row">
                {SIGNATURE_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    className={`chip ${signature === opt ? 'selected' : ''}`}
                    onClick={() => setSignature(opt)}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="option-label">
                <span>Frame</span>
                <span className="option-label-value">{frame}</span>
              </div>
              <div className="chip-row">
                {FRAME_OPTIONS.map((opt) => {
                  const thumbCls =
                    opt === 'Classic Frame'
                      ? 'frame-thumb classic'
                      : opt === 'Framed Canvas'
                        ? 'frame-thumb canvas'
                        : 'frame-thumb';
                  return (
                    <button
                      key={opt}
                      type="button"
                      className={`frame-chip ${frame === opt ? 'selected' : ''}`}
                      onClick={() => setFrame(opt)}
                    >
                      <CroppedPrint
                        printIndex={print.index}
                        activeKey={`${open}-${print.index}-${opt}`}
                        className={thumbCls}
                      />
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="buy-row">
            <div className="qty-stepper" aria-label="Quantity">
              <button
                type="button"
                className="qty-btn"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
              >
                −
              </button>
              <span>{quantity}</span>
              <button
                type="button"
                className="qty-btn"
                onClick={() => setQuantity((q) => Math.min(9, q + 1))}
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>

            <button
              type="button"
              className="add-to-bag-btn"
              onClick={() =>
                onAddToBag({
                  print,
                  paper,
                  size,
                  signature,
                  frame,
                  quantity,
                })
              }
            >
              ADD TO BAG
            </button>
          </div>

          <div className="accordions">
            {ACCORDIONS.map((item) => {
              const isOpen = !!openAccordions[item.id];
              return (
                <div key={item.id} className={`accordion-item ${isOpen ? 'open' : ''}`}>
                  <button
                    type="button"
                    className="accordion-trigger"
                    aria-expanded={isOpen}
                    onClick={() => toggleAccordion(item.id)}
                  >
                    <span>{item.title}</span>
                    <span className="accordion-plus" aria-hidden="true">
                      +
                    </span>
                  </button>
                  <div className="accordion-body-wrap">
                    <div className="accordion-body-inner">
                      <div className="accordion-body">{item.body}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className={`collection-band ${detailsCls}`}>
        <h3 className="collection-heading">GET THE COLLECTION</h3>
        <div className="collection-row">
          {collectionPrints.map((item, idx) => (
            <button
              key={`${item.index}-${idx}`}
              type="button"
              className="print-card"
              onClick={() => {
                const el = cardImgRefs.current[idx];
                const rect = el
                  ? el.getBoundingClientRect()
                  : { left: 0, top: 0, width: 168, height: 224 };
                onOpenCollectionPrint(item.index, {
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
                  activeKey={`${open}-${print.index}-${idx}`}
                  style={{ width: '100%', height: '100%' }}
                />
              </div>
              <div className="print-card-title">{item.title}</div>
              <div className="print-card-artist">{item.artist}</div>
              <div className="print-card-price">{formatPrice(item.price, currency)}</div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
