import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ChevronDown, Heart, Search, ShoppingBag, User } from 'lucide-react';
import { PRINTS, type PrintItem } from '../data/prints';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP';

export function formatPrice(usdAmount: number, currency: CurrencyCode): string {
  if (currency === 'EUR') {
    return `€ ${(usdAmount * 0.92).toFixed(2)}`;
  }
  if (currency === 'GBP') {
    return `£ ${(usdAmount * 0.79).toFixed(2)}`;
  }
  return `$ ${usdAmount.toFixed(2)}`;
}

interface NavProps {
  solid: boolean;
  introState: 'pending' | 'ready';
  bagCount: number;
  currency: CurrencyCode;
  onToggleCurrency: () => void;
  onGoGallery: () => void;
  onGoList: () => void;
  onOpenBag: () => void;
  onSelectSearchPrint: (print: PrintItem) => void;
  savedCount: number;
  onOpenInfoPanel: (topic: 'Info' | 'Auctions' | 'Help' | 'Account' | 'Saved') => void;
}

function delayStyle(index: number): CSSProperties {
  return {
    '--intro-delay': `${250 + index * 60}ms`,
  } as CSSProperties;
}

export function Nav({
  solid,
  introState,
  bagCount,
  currency,
  onToggleCurrency,
  onGoGallery,
  onGoList,
  onOpenBag,
  onSelectSearchPrint,
  savedCount,
  onOpenInfoPanel,
}: NavProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape' && searchOpen) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [searchOpen]);

  const filtered = PRINTS.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.artist.toLowerCase().includes(q) ||
      String(p.year).includes(q)
    );
  });

  const introCls = introState === 'ready' ? 'intro-ready' : 'intro-pending';

  return (
    <header className={`nav ${solid ? 'solid' : ''} ${introCls}`}>
      <a
        href="#gallery"
        className="nav-logo intro-fade"
        style={delayStyle(5)}
        onClick={(e) => {
          e.preventDefault();
          onGoGallery();
        }}
      >
        Zestwell
      </a>

      <nav className="nav-links" aria-label="Primary">
        <a
          href="#index"
          className="nav-link intro-fade"
          style={delayStyle(6)}
          onClick={(e) => {
            e.preventDefault();
            onGoGallery();
          }}
        >
          Index
        </a>
        <a
          href="#shop"
          className="nav-link intro-fade"
          style={delayStyle(7)}
          onClick={(e) => {
            e.preventDefault();
            onGoList();
          }}
        >
          Shop
        </a>
        <a
          href="#info"
          className="nav-link intro-fade"
          style={delayStyle(8)}
          onClick={(e) => {
            e.preventDefault();
            onOpenInfoPanel('Info');
          }}
        >
          Info
        </a>
        <a
          href="#auctions"
          className="nav-link intro-fade"
          style={delayStyle(9)}
          onClick={(e) => {
            e.preventDefault();
            onOpenInfoPanel('Auctions');
          }}
        >
          Auctions
        </a>
        <a
          href="#help"
          className="nav-link intro-fade"
          style={delayStyle(10)}
          onClick={(e) => {
            e.preventDefault();
            onOpenInfoPanel('Help');
          }}
        >
          Help
        </a>
      </nav>

      <div className="nav-right" ref={searchWrapRef}>
        <button
          type="button"
          className="search-pill intro-fade"
          style={delayStyle(11)}
          onClick={() => setSearchOpen((v) => !v)}
          aria-expanded={searchOpen}
          aria-label="Search prints"
        >
          <Search className="search-pill-icon" />
          <span className="search-pill-text">Search…</span>
          <kbd className="search-pill-kbd">⌘K</kbd>
        </button>

        {searchOpen && (
          <div className="search-dropdown" role="dialog" aria-label="Search collection">
            <input
              ref={inputRef}
              type="text"
              className="search-input"
              placeholder="Filter by title or artist…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="search-results">
              {filtered.map((print) => (
                <button
                  key={print.index}
                  type="button"
                  className="search-result-btn"
                  onClick={() => {
                    setSearchOpen(false);
                    onSelectSearchPrint(print);
                  }}
                >
                  <span>{print.title}</span>
                  <span className="search-result-artist">{print.artist}</span>
                </button>
              ))}
              {filtered.length === 0 && (
                <div style={{ padding: '8px', fontSize: '12px', color: 'var(--ink-60)' }}>
                  No matching prints.
                </div>
              )}
            </div>
          </div>
        )}

        <button
          type="button"
          className="currency-pill intro-fade"
          style={delayStyle(12)}
          onClick={onToggleCurrency}
          aria-label={`Currency ${currency}`}
        >
          <span>{currency}</span>
          <ChevronDown style={{ width: '8px', height: '8px' }} />
        </button>

        <button
          type="button"
          className="nav-icon-btn nav-icon-account intro-fade"
          style={delayStyle(13)}
          onClick={() => onOpenInfoPanel('Account')}
          aria-label="Account"
        >
          <User />
        </button>

        <button
          type="button"
          className="nav-icon-btn nav-icon-heart intro-fade"
          style={delayStyle(14)}
          onClick={() => onOpenInfoPanel('Saved')}
          aria-label={`Saved prints (${savedCount})`}
        >
          <Heart />
        </button>

        <button
          type="button"
          className="nav-icon-btn nav-icon-bag intro-fade"
          style={delayStyle(15)}
          onClick={onOpenBag}
          aria-label={`Shopping bag (${bagCount} items)`}
        >
          <ShoppingBag />
          {bagCount > 0 && <span className="bag-badge">{bagCount}</span>}
        </button>
      </div>
    </header>
  );
}
