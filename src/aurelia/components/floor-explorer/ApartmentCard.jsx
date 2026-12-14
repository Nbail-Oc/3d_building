import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  ArrowRight,
  Bath,
  BedDouble,
  Box,
  Compass,
  DoorOpen,
  Maximize2,
} from 'lucide-react';
import { formatAreaSqFt } from '../../constants/floorPlanConfig';
import { UNIT_STATUS_META } from '../../data/floorAvailability';
import { prefersReducedMotion } from '../../utils/motion';
import { ResidenceActions } from '../SalesAssist.jsx';
import { rupees } from '../../data/residenceTools.js';

/**
 * Reusable horizontal apartment residence card with stable measured-height
 * GSAP expansion (no CSS height:0 / clearProps conflict), full specification
 * details, and functional `View in 3D` preview trigger.
 */
export default function ApartmentCard({
  unit,
  isHovered,
  isSelected,
  isExpanded,
  previewBtnRef,
  onHover,
  onLeave,
  onToggleExpand,
  onOpenPreview,
  sales,
}) {
  const cardRef = useRef(null);
  const detailsWrapRef = useRef(null);
  const detailsInnerRef = useRef(null);
  const hasMountedRef = useRef(false);

  const statusMeta = UNIT_STATUS_META[unit.status];
  const accentColour = statusMeta?.colour || '#E6C17C';
  const detailsId = `${unit.id}-details`;

  useLayoutEffect(() => {
    const wrapEl = detailsWrapRef.current;
    const innerEl = detailsInnerRef.current;
    if (!wrapEl) return undefined;

    gsap.killTweensOf(wrapEl);

    // Sync initial state cleanly before paint on first mount without animating
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      gsap.set(wrapEl, {
        display: isExpanded ? 'block' : 'none',
        height: isExpanded ? 'auto' : 0,
        opacity: isExpanded ? 1 : 0,
        overflow: isExpanded ? 'visible' : 'hidden',
      });
      return undefined;
    }

    if (prefersReducedMotion()) {
      gsap.set(wrapEl, {
        display: isExpanded ? 'block' : 'none',
        height: isExpanded ? 'auto' : 0,
        opacity: isExpanded ? 1 : 0,
        overflow: isExpanded ? 'visible' : 'hidden',
      });
      return undefined;
    }

    if (isExpanded) {
      const startHeight = wrapEl.getBoundingClientRect().height;
      const startOpacity = Number.parseFloat(wrapEl.style.opacity || '0') || 0;

      wrapEl.style.display = 'block';
      wrapEl.style.overflow = 'hidden';
      const targetHeight = innerEl?.offsetHeight || wrapEl.scrollHeight;

      const tween = gsap.fromTo(
        wrapEl,
        { height: startHeight, opacity: startOpacity },
        {
          height: targetHeight,
          opacity: 1,
          duration: 0.26,
          ease: 'power2.out',
          onComplete: () => {
            wrapEl.style.height = 'auto';
            wrapEl.style.overflow = 'visible';
          },
        }
      );

      return () => tween.kill();
    }

    const currentHeight = wrapEl.getBoundingClientRect().height;
    wrapEl.style.overflow = 'hidden';

    const tween = gsap.fromTo(
      wrapEl,
      { height: currentHeight, opacity: Number.parseFloat(wrapEl.style.opacity || '1') || 1 },
      {
        height: 0,
        opacity: 0,
        duration: 0.22,
        ease: 'power2.inOut',
        onComplete: () => {
          wrapEl.style.display = 'none';
        },
      }
    );

    return () => tween.kill();
  }, [isExpanded]);

  // Smoothly keep newly expanded card visible within the scrollable sidebar
  useEffect(() => {
    if (!isExpanded || !cardRef.current) return undefined;
    const timer = setTimeout(() => {
      cardRef.current?.scrollIntoView({
        block: 'nearest',
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
    }, 120);
    return () => clearTimeout(timer);
  }, [isExpanded]);

  return (
    <article
      ref={cardRef}
      className={`fx-unit-card ${isHovered ? 'is-hovered' : ''} ${
        isSelected ? 'is-selected' : ''
      } ${isExpanded ? 'is-expanded' : ''}`}
      data-unit-id={unit.id}
      data-status={unit.status}
      style={{ '--unit-accent': accentColour }}
      onMouseEnter={() => onHover(unit.id)}
      onMouseLeave={() => onLeave(unit.id)}
    >
      <button
        type="button"
        className="fx-unit-card__trigger"
        aria-expanded={isExpanded}
        aria-controls={detailsId}
        onClick={() => onToggleExpand(unit.id)}
      >
        {/* Left Thumbnail (refined architectural placeholder when thumbnail missing) */}
        <div className="fx-unit-card__thumb" aria-hidden="true">
          {unit.thumbnailUrl ? (
            <img src={unit.thumbnailUrl} alt="" />
          ) : (
            <div className="fx-unit-card__thumb-placeholder">
              <svg viewBox="0 0 48 48" fill="none" className="fx-unit-card__thumb-svg">
                <rect
                  x="7"
                  y="9"
                  width="34"
                  height="30"
                  rx="2"
                  stroke="currentColor"
                  strokeWidth="1"
                  strokeOpacity="0.45"
                />
                <path
                  d="M7 22H26M26 9V39M26 28H41"
                  stroke="currentColor"
                  strokeWidth="1"
                  strokeOpacity="0.32"
                />
                <circle cx="16.5" cy="15.5" r="2" fill="#E6C17C" fillOpacity="0.7" />
              </svg>
              <span className="fx-unit-card__thumb-code">
                {`0${unit.unitIndex}`}
              </span>
            </div>
          )}
        </div>

        {/* Right Primary Summary */}
        <div className="fx-unit-card__summary">
          <div className="fx-unit-card__top-row">
            <h3 className="fx-unit-card__name">Unit {unit.displayUnitNumber}</h3>
            <span className="fx-unit-card__status">
              <span className="fx-unit-card__status-dot" aria-hidden="true" />
              <span>{statusMeta?.label}</span>
            </span>
          </div>

          <p className="fx-unit-card__meta">
            <span>{unit.configuration}</span>
            <span className="fx-unit-card__meta-sep" aria-hidden="true">
              |
            </span>
            <span>{formatAreaSqFt(unit.carpetAreaSqFt)}</span>
          </p>

          <span className="fx-unit-card__cta">
            <span>{rupees.format(unit.price)}</span>
            <span>{isExpanded ? 'Hide Details' : 'View Details'}</span>
            <ArrowRight
              size={12}
              strokeWidth={1.7}
              className={`fx-unit-card__cta-icon ${isExpanded ? 'is-rotated' : ''}`}
              aria-hidden="true"
            />
          </span>
        </div>
      </button>
      <ResidenceActions unit={unit} sales={sales} />

      {/* Expandable Residence Specifications + View in 3D CTA */}
      <div
        ref={detailsWrapRef}
        id={detailsId}
        className="fx-unit-card__details-wrap"
        aria-hidden={!isExpanded}
      >
        <div ref={detailsInnerRef} className="fx-unit-card__details">
          <dl className="fx-unit-card__specs">
            <div className="fx-unit-card__spec">
              <dt>
                <BedDouble size={12} strokeWidth={1.5} aria-hidden="true" />
                <span>Bedrooms</span>
              </dt>
              <dd>{unit.bedrooms}</dd>
            </div>

            <div className="fx-unit-card__spec">
              <dt>
                <Bath size={12} strokeWidth={1.5} aria-hidden="true" />
                <span>Bathrooms</span>
              </dt>
              <dd>{unit.bathrooms}</dd>
            </div>

            <div className="fx-unit-card__spec">
              <dt>
                <Maximize2 size={12} strokeWidth={1.5} aria-hidden="true" />
                <span>Carpet Area</span>
              </dt>
              <dd>{formatAreaSqFt(unit.carpetAreaSqFt)}</dd>
            </div>

            <div className="fx-unit-card__spec">
              <dt>
                <Compass size={12} strokeWidth={1.5} aria-hidden="true" />
                <span>View</span>
              </dt>
              <dd>{unit.viewType}</dd>
            </div>

            <div className="fx-unit-card__spec fx-unit-card__spec--full">
              <dt>
                <DoorOpen size={12} strokeWidth={1.5} aria-hidden="true" />
                <span>Balcony</span>
              </dt>
              <dd>{unit.balconyInfo}</dd>
            </div>
          </dl>

          <p className="fx-unit-card__desc">{unit.description}</p>
          <ResidenceActions unit={unit} sales={sales} details selection={false} />

          <button
            ref={isExpanded ? previewBtnRef : null}
            type="button"
            className="fx-view3d-btn"
            onClick={(event) => {
              event.stopPropagation();
              onOpenPreview?.(unit);
            }}
          >
            <Box size={14} strokeWidth={1.7} aria-hidden="true" />
            <span>View in 3D</span>
            <ArrowRight size={14} strokeWidth={1.7} className="fx-view3d-btn__arrow" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
