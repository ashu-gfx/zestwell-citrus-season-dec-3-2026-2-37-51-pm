import { type CSSProperties } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

interface GalleryHudProps {
  hidden: boolean;
  focused: boolean;
  activeView: 'gallery' | 'list';
  introState: 'pending' | 'ready';
  onPrev: () => void;
  onNext: () => void;
  onSelectGallery: () => void;
  onSelectList: () => void;
}

function maskDelay(index: number): CSSProperties {
  return {
    '--intro-delay': `${250 + index * 60}ms`,
  } as CSSProperties;
}

export function GalleryHud({
  hidden,
  focused,
  activeView,
  introState,
  onPrev,
  onNext,
  onSelectGallery,
  onSelectList,
}: GalleryHudProps) {
  const introCls = introState === 'ready' ? 'intro-ready' : 'intro-pending';

  return (
    <div className={`gui ${hidden ? 'off' : ''} ${introCls}`} aria-hidden={hidden}>
      <div className="gui-arrows">
        <button
          type="button"
          className="arrow-btn"
          onClick={onPrev}
          aria-label="Previous print"
        >
          <ArrowLeft strokeWidth={1.6} />
        </button>
        <button
          type="button"
          className="arrow-btn"
          onClick={onNext}
          aria-label="Next print"
        >
          <ArrowRight strokeWidth={1.6} />
        </button>
      </div>

      <div className="gui-hint">
        <span className="mask">
          <span className="mask-line intro-rise" style={maskDelay(0)}>
            {focused ? 'Click the painting to open it' : 'Scroll or drag to walk round'}
          </span>
        </span>
        <span className="mask">
          <span className="mask-line intro-rise" style={maskDelay(1)}>
            {focused ? 'Esc or click away to step back' : 'Click a painting to look closer'}
          </span>
        </span>
      </div>

      <div className="gui-toggle" role="tablist" aria-label="View mode">
        <button
          type="button"
          role="tab"
          aria-selected={activeView === 'gallery'}
          className={`toggle-btn ${activeView === 'gallery' ? 'active' : ''}`}
          onClick={onSelectGallery}
        >
          GALLERY
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeView === 'list'}
          className={`toggle-btn ${activeView === 'list' ? 'active' : ''}`}
          onClick={onSelectList}
        >
          LIST
        </button>
      </div>

      <div className="gui-caption">
        <p className="caption-kicker">
          <span className="mask">
            <span className="mask-line intro-rise" style={maskDelay(2)}>
              YOU ARE WALKING PAST
            </span>
          </span>
        </p>
        <div className="caption-headline-row">
          <h1 className="headline">
            <span className="mask">
              <span className="mask-line intro-rise" style={maskDelay(3)}>
                CITRUS SEASON
              </span>
            </span>
          </h1>
          <button
            type="button"
            className="caption-link"
            onClick={onSelectList}
          >
            <span className="mask-inline">
              <span className="mask-line intro-rise" style={maskDelay(4)}>
                ENTER THE COLLECTION →
              </span>
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
