import { useCallback, useEffect, useRef, useState } from 'react';
import { BagDrawer, type BagLine } from './components/BagDrawer';
import { GalleryHud } from './components/GalleryHud';
import { ListView } from './components/ListView';
import { Nav, type CurrencyCode } from './components/Nav';
import { PrintPage, type AddToBagPayload } from './components/PrintPage';
import { isSmallScreen, prefersReducedMotion, PRINTS, type PrintItem } from './data/prints';
import { GalleryController, type ScreenRect } from './three/GalleryController';
import { computeCropStyle } from './utils/crop';

type ActiveView = 'gallery' | 'page' | 'list';
type InfoTopic = 'Info' | 'Auctions' | 'Help' | 'Account' | 'Saved' | null;

export default function App() {
  const galleryRef = useRef<HTMLElement | null>(null);
  const controllerRef = useRef<GalleryController | null>(null);
  const artBoxRef = useRef<HTMLDivElement | null>(null);
  const pageScrollRef = useRef<HTMLElement | null>(null);
  const flyerElRef = useRef<HTMLDivElement | null>(null);
  const detailsTimerRef = useRef<number>(0);

  const [introState, setIntroState] = useState<'pending' | 'ready'>('pending');
  const [veilHidden, setVeilHidden] = useState(false);

  const [activeView, setActiveView] = useState<ActiveView>('gallery');
  const [toggleView, setToggleView] = useState<'gallery' | 'list'>('gallery');
  const [focused, setFocused] = useState(false);
  const [activePrintIndex, setActivePrintIndex] = useState(0);

  const [dragging, setDragging] = useState(false);
  const [hoveringAny, setHoveringAny] = useState(false);
  const [pillState, setPillState] = useState<{ visible: boolean; x: number; y: number }>({
    visible: false,
    x: 0,
    y: 0,
  });

  const [imageVisible, setImageVisible] = useState(true);
  const [detailsRevealed, setDetailsRevealed] = useState(true);

  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [bagItems, setBagItems] = useState<BagLine[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lastAddedKey, setLastAddedKey] = useState<string | null>(null);
  const [savedIndices, setSavedIndices] = useState<number[]>([]);
  const [infoTopic, setInfoTopic] = useState<InfoTopic>(null);

  const clearFlyerAndTimers = useCallback(() => {
    window.clearTimeout(detailsTimerRef.current);
    if (flyerElRef.current) {
      flyerElRef.current.remove();
      flyerElRef.current = null;
    }
  }, []);

  const openPrintWithFlyer = useCallback(
    (printIndex: number, fromRect: ScreenRect) => {
      clearFlyerAndTimers();
      const reduced = prefersReducedMotion();

      setActivePrintIndex(printIndex);
      setActiveView('page');
      setToggleView('gallery');
      setPillState((prev) => ({ ...prev, visible: false }));
      setImageVisible(reduced);
      setDetailsRevealed(reduced);

      const scrollTopBefore = pageScrollRef.current?.scrollTop ?? 0;
      if (pageScrollRef.current) {
        pageScrollRef.current.scrollTo({
          top: 0,
          behavior: reduced ? 'auto' : 'smooth',
        });
      }

      if (!reduced) {
        detailsTimerRef.current = window.setTimeout(() => {
          setDetailsRevealed(true);
        }, 1000);

        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const targetEl = artBoxRef.current;
            if (!targetEl || fromRect.width <= 0 || fromRect.height <= 0) {
              setImageVisible(true);
              return;
            }
            const rawToRect = targetEl.getBoundingClientRect();
            const restTop = isSmallScreen()
              ? rawToRect.top + scrollTopBefore
              : 96 * (window.innerWidth / 1440);
            const toRect = {
              left: rawToRect.left,
              top: scrollTopBefore > 0 ? restTop : rawToRect.top,
              width: rawToRect.width,
              height: rawToRect.height,
            };
            const flyer = document.createElement('div');
            flyer.className = 'flyer';
            flyer.style.left = `${fromRect.left}px`;
            flyer.style.top = `${fromRect.top}px`;
            flyer.style.width = `${fromRect.width}px`;
            flyer.style.height = `${fromRect.height}px`;
            flyer.style.transformOrigin = 'top left';

            const crop = computeCropStyle(printIndex, fromRect.width, fromRect.height);
            flyer.style.backgroundImage = String(crop.backgroundImage ?? '');
            flyer.style.backgroundRepeat = 'no-repeat';
            flyer.style.backgroundSize = String(crop.backgroundSize ?? '');
            flyer.style.backgroundPosition = String(crop.backgroundPosition ?? '');

            document.body.appendChild(flyer);
            flyerElRef.current = flyer;

            const dx = toRect.left - fromRect.left;
            const dy = toRect.top - fromRect.top;
            const sx = toRect.width / fromRect.width;
            const sy = toRect.height / fromRect.height;

            const anim = flyer.animate(
              [
                { transform: 'translate(0px, 0px) scale(1, 1)' },
                { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
              ],
              {
                duration: 300,
                easing: 'cubic-bezier(.25,.75,.25,1)',
                fill: 'forwards',
              },
            );

            anim.onfinish = () => {
              setImageVisible(true);
              flyer.remove();
              if (flyerElRef.current === flyer) {
                flyerElRef.current = null;
              }
            };
          });
        });
      }
    },
    [clearFlyerAndTimers],
  );

  useEffect(() => {
    const container = galleryRef.current;
    if (!container) return;

    const controller = new GalleryController(container, {
      onIntroStart: () => {
        setIntroState('ready');
        setVeilHidden(true);
      },
      onFocusChange: (isFocused, printIdx) => {
        setFocused(isFocused);
        if (printIdx !== null) {
          setActivePrintIndex(printIdx);
        }
      },
      onOpenPrint: (printIdx, rect) => {
        openPrintWithFlyer(printIdx, rect);
      },
      onHoverState: (anyHover, focusedHover, x, y) => {
        setHoveringAny(anyHover);
        if (!isSmallScreen()) {
          setPillState({ visible: focusedHover, x, y });
        }
      },
      onDragState: (isDragging) => {
        setDragging(isDragging);
      },
      onSmallPillPosition: (visible, x, y) => {
        if (isSmallScreen()) {
          setPillState({ visible, x, y });
        }
      },
    });

    controllerRef.current = controller;

    return () => {
      clearFlyerAndTimers();
      controller.dispose();
      controllerRef.current = null;
    };
  }, [clearFlyerAndTimers, openPrintWithFlyer]);

  useEffect(() => {
    controllerRef.current?.setPaused(activeView !== 'gallery' || drawerOpen);
  }, [activeView, drawerOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (infoTopic) {
          setInfoTopic(null);
          return;
        }
        if (drawerOpen) {
          setDrawerOpen(false);
          return;
        }
        if (activeView === 'gallery' && controllerRef.current?.getIsFocused()) {
          controllerRef.current.stepBack();
        }
        return;
      }

      if (activeView === 'gallery' && !drawerOpen && !infoTopic) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          controllerRef.current?.stepArrow(1);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          controllerRef.current?.stepArrow(-1);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeView, drawerOpen, infoTopic]);

  const handleGoGallery = useCallback(
    (targetPrintIndex?: number) => {
      clearFlyerAndTimers();
      const idx =
        targetPrintIndex !== undefined
          ? targetPrintIndex
          : activeView === 'page'
            ? activePrintIndex
            : controllerRef.current?.getLastPrintIndex() ?? activePrintIndex;
      const wasOverlay = activeView !== 'gallery';
      setActiveView('gallery');
      setToggleView('gallery');
      setInfoTopic(null);
      if (wasOverlay || targetPrintIndex !== undefined) {
        controllerRef.current?.focusPrintIndexOuter(idx);
      }
    },
    [activePrintIndex, activeView, clearFlyerAndTimers],
  );

  const handleGoList = useCallback(() => {
    clearFlyerAndTimers();
    setToggleView('list');
    setActiveView('list');
    setPillState((prev) => ({ ...prev, visible: false }));
    setInfoTopic(null);
  }, [clearFlyerAndTimers]);

  const handleSelectSearchPrint = useCallback(
    (print: PrintItem) => {
      clearFlyerAndTimers();
      setActiveView('gallery');
      setToggleView('gallery');
      setActivePrintIndex(print.index);
      controllerRef.current?.focusPrintIndexOuter(print.index);
    },
    [clearFlyerAndTimers],
  );

  const handleToggleCurrency = useCallback(() => {
    setCurrency((prev) => (prev === 'USD' ? 'EUR' : prev === 'EUR' ? 'GBP' : 'USD'));
  }, []);

  const handleAddToBag = useCallback((payload: AddToBagPayload) => {
    const key = `${payload.print.index}|${payload.paper}|${payload.size}|${payload.signature}|${payload.frame}`;
    setBagItems((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key
            ? { ...item, quantity: Math.min(99, item.quantity + payload.quantity) }
            : item,
        );
      }
      return [
        ...prev,
        {
          key,
          print: payload.print,
          paper: payload.paper,
          size: payload.size,
          signature: payload.signature,
          frame: payload.frame,
          quantity: payload.quantity,
          addedAt: Date.now(),
        },
      ];
    });
    setLastAddedKey(key);
    setDrawerOpen(true);
  }, []);

  const handleUpdateBagQty = useCallback((key: string, delta: number) => {
    setBagItems((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + delta } : item,
        )
        .filter((item) => item.quantity > 0),
    );
  }, []);

  const handleRemoveBagItem = useCallback((key: string) => {
    setBagItems((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const handleToggleSave = useCallback((printIndex: number) => {
    setSavedIndices((prev) =>
      prev.includes(printIndex)
        ? prev.filter((i) => i !== printIndex)
        : [...prev, printIndex],
    );
  }, []);

  const bagCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);
  const currentPrint = PRINTS[activePrintIndex] ?? PRINTS[0];
  const galleryCls = [dragging ? 'dragging' : '', hoveringAny ? 'hovering' : '']
    .filter(Boolean)
    .join(' ');

  return (
    <>
      <Nav
        solid={activeView !== 'gallery'}
        introState={introState}
        bagCount={bagCount}
        currency={currency}
        onToggleCurrency={handleToggleCurrency}
        onGoGallery={() => handleGoGallery()}
        onGoList={handleGoList}
        onOpenBag={() => setDrawerOpen(true)}
        onSelectSearchPrint={handleSelectSearchPrint}
        savedCount={savedIndices.length}
        onOpenInfoPanel={(topic) =>
          setInfoTopic((prev) => (prev === topic ? null : topic))
        }
      />

      <main id="gallery" ref={galleryRef} className={galleryCls}>
        <div
          id="veil"
          className={veilHidden ? 'hidden' : ''}
          aria-hidden="true"
        />
      </main>

      <GalleryHud
        hidden={activeView !== 'gallery'}
        focused={focused}
        activeView={toggleView}
        introState={introState}
        onPrev={() => controllerRef.current?.stepArrow(-1)}
        onNext={() => controllerRef.current?.stepArrow(1)}
        onSelectGallery={() => handleGoGallery()}
        onSelectList={handleGoList}
      />

      <div
        id="pill"
        className={pillState.visible && activeView === 'gallery' ? 'visible' : ''}
        style={{
          left: `${pillState.x}px`,
          top: `${pillState.y}px`,
        }}
        aria-hidden="true"
      >
        OPEN THE PRINT
      </div>

      <PrintPage
        open={activeView === 'page'}
        print={currentPrint}
        imageVisible={imageVisible}
        detailsRevealed={detailsRevealed}
        currency={currency}
        savedIndices={savedIndices}
        artBoxRef={artBoxRef}
        pageScrollRef={pageScrollRef}
        onToggleSave={handleToggleSave}
        onViewInRoom={(idx) => handleGoGallery(idx)}
        onAddToBag={handleAddToBag}
        onOpenCollectionPrint={openPrintWithFlyer}
      />

      <ListView
        open={activeView === 'list'}
        currency={currency}
        onSelectPrint={openPrintWithFlyer}
        onBackToGallery={() => handleGoGallery()}
      />

      <BagDrawer
        open={drawerOpen}
        items={bagItems}
        lastAddedKey={lastAddedKey}
        currency={currency}
        onClose={() => setDrawerOpen(false)}
        onUpdateQty={handleUpdateBagQty}
        onRemoveItem={handleRemoveBagItem}
      />

      {infoTopic && (
        <div className="info-popover" role="dialog" aria-label={infoTopic}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '10px',
            }}
          >
            <h3
              style={{
                fontFamily: 'var(--cond)',
                fontWeight: 600,
                fontSize: '20px',
                textTransform: 'uppercase',
                margin: 0,
              }}
            >
              {infoTopic === 'Saved'
                ? `Saved Prints (${savedIndices.length})`
                : infoTopic === 'Account'
                  ? 'Collector Account'
                  : infoTopic}
            </h3>
            <button
              type="button"
              onClick={() => setInfoTopic(null)}
              style={{ fontFamily: 'var(--mono)', fontSize: '18px' }}
              aria-label="Close panel"
            >
              ×
            </button>
          </div>

          {infoTopic === 'Info' && (
            <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.55, color: 'var(--ink-60)' }}>
              Zestwell — Citrus Season presents nine archival gouache editions hung inside a
              curved gallery ring. Scroll or drag to walk the corridor, click any print to
              inspect it up close, and open a work to select paper, sizing, and framing.
            </p>
          )}
          {infoTopic === 'Auctions' && (
            <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.55, color: 'var(--ink-60)' }}>
              Signed and numbered studio proofs from Citrus Season open for seasonal reserve
              each quarter. All nine open-edition works are currently available in the gallery
              and shop list.
            </p>
          )}
          {infoTopic === 'Help' && (
            <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.55, color: 'var(--ink-60)' }}>
              Unframed editions dispatch in protective tubes within 3–5 working days; framed
              pieces ship flat within 7–10 working days. Use arrow keys, scroll wheel, or drag
              gestures to move through the room, and Esc to step back.
            </p>
          )}
          {infoTopic === 'Account' && (
            <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.55, color: 'var(--ink-60)' }}>
              Browsing as guest collector. Items added to your bag and bookmarked prints remain
              available throughout your session.
            </p>
          )}
          {infoTopic === 'Saved' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {savedIndices.length === 0 ? (
                <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--ink-60)' }}>
                  No bookmarked prints yet. Open any print and tap the bookmark icon to save it.
                </p>
              ) : (
                savedIndices.map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="search-result-btn"
                    onClick={() => handleSelectSearchPrint(PRINTS[idx])}
                  >
                    <span>{PRINTS[idx].title}</span>
                    <span className="search-result-artist">{PRINTS[idx].artist}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
