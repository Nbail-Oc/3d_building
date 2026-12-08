import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import {
  ArrowLeft,
  Bath,
  BedDouble,
  Box,
  Compass,
  DoorOpen,
  Maximize2,
  X,
} from 'lucide-react';
import {
  formatAreaSqFt,
  formatOrdinalFloor,
  getUnitPlanPreviewInfo,
} from '../../constants/floorPlanConfig';
import { UNIT_STATUS_META } from '../../data/floorAvailability';
import { prefersReducedMotion } from '../../utils/motion';

/**
 * Fullscreen Static 3D Apartment Architectural Preview Overlay.
 * Opens from `View in 3D` and returns cleanly to the preserved FloorExplorer
 * on `Back to Floor`, Close button, or `Escape`.
 */
export default function ApartmentPreview({ unit, onClose }) {
  const [imageError, setImageError] = useState(false);

  const overlayRef = useRef(null);
  const stageRef = useRef(null);
  const infoRef = useRef(null);
  const backBtnRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const isClosingRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const statusMeta = UNIT_STATUS_META[unit.status];
  const accentColour = statusMeta?.colour || '#E6C17C';
  const previewAsset = getUnitPlanPreviewInfo(unit.configuration);
  const showImage = Boolean(previewAsset.isAvailable && previewAsset.url && !imageError);

  const handleClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;

    const overlay = overlayRef.current;
    if (!overlay || prefersReducedMotion()) {
      onCloseRef.current?.();
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        onCloseRef.current?.();
      },
    });

    tl.to(
      [stageRef.current, infoRef.current].filter(Boolean),
      {
        autoAlpha: 0,
        y: 8,
        duration: 0.22,
        ease: 'power2.in',
      },
      0
    ).to(
      overlay,
      {
        autoAlpha: 0,
        duration: 0.26,
        ease: 'power2.inOut',
      },
      0.06
    );
  }, []);

  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return undefined;

    backBtnRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        handleClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);

    if (prefersReducedMotion()) {
      gsap.set(overlay, { autoAlpha: 1 });
      return () => window.removeEventListener('keydown', handleKeyDown, true);
    }

    const ctx = gsap.context(() => {
      const items = infoRef.current?.querySelectorAll('.fx-preview-stagger') || [];

      const tl = gsap.timeline();
      tl.fromTo(
        overlay,
        { autoAlpha: 0 },
        { autoAlpha: 1, duration: 0.32, ease: 'power2.out' }
      )
        .fromTo(
          stageRef.current,
          { autoAlpha: 0, scale: 0.97, y: 12 },
          { autoAlpha: 1, scale: 1, y: 0, duration: 0.42, ease: 'power3.out' },
          0.08
        )
        .fromTo(
          items,
          { autoAlpha: 0, y: 12 },
          { autoAlpha: 1, y: 0, duration: 0.34, stagger: 0.05, ease: 'power2.out' },
          0.16
        );
    }, overlayRef);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      ctx.revert();
    };
  }, [handleClose]);

  const content = (
    <div
      ref={overlayRef}
      className="fx-preview-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="apartment-preview-heading"
    >
      {/* Top Preview Header */}
      <header className="fx-header">
        <div className="fx-header__left">
          <div className="fx-brand">
            <span className="fx-brand__wordmark">AURELIA</span>
            <span className="fx-brand__subtitle">RESIDENCES</span>
          </div>

          <span className="fx-header__divider" aria-hidden="true" />

          <div className="fx-header__location">
            <span className="fx-header__tower">{unit.tower}</span>
            <span className="fx-header__sep" aria-hidden="true">
              ·
            </span>
            <span>{formatOrdinalFloor(unit.floorNumber)}</span>
            <span className="fx-header__sep" aria-hidden="true">
              ·
            </span>
            <span className="fx-header__floor">
              Unit {unit.displayUnitNumber}
            </span>
          </div>
        </div>

        <div className="fx-header__actions">
          <button
            ref={backBtnRef}
            type="button"
            className="fx-back-btn"
            onClick={handleClose}
          >
            <ArrowLeft size={14} strokeWidth={1.6} aria-hidden="true" />
            <span>Back to Floor</span>
          </button>

          <button
            type="button"
            className="fx-close-btn"
            aria-label="Close apartment preview"
            onClick={handleClose}
          >
            <X size={17} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Split Preview Layout */}
      <div className="fx-preview-body">
        <section
          ref={stageRef}
          className="fx-preview-stage"
          aria-label="Apartment architectural layout preview"
        >
          <div className="fx-preview-stage__badge">
            <Box size={13} strokeWidth={1.6} aria-hidden="true" />
            <span>Static 3D Architectural Preview</span>
          </div>

          <div className="fx-preview-stage__frame">
            {showImage ? (
              <img
                className="fx-preview-stage__img"
                src={previewAsset.url}
                alt={`Unit ${unit.displayUnitNumber} (${unit.configuration}) static 3D architectural plan`}
                draggable={false}
                onError={() => setImageError(true)}
              />
            ) : (
              <div className="fx-preview-placeholder" role="status">
                <div className="fx-preview-placeholder__frame" aria-hidden="true">
                  <Box size={34} strokeWidth={1.15} />
                </div>
                <span className="fx-preview-placeholder__eyebrow">
                  {unit.configuration.toUpperCase()} ARCHITECTURAL RENDER
                </span>
                <h2 className="fx-preview-placeholder__title">
                  Architectural Preview Coming Soon
                </h2>
                <p className="fx-preview-placeholder__copy">
                  A dedicated high-resolution 3D architectural render for{' '}
                  <strong>{unit.configuration}</strong> residences (Unit{' '}
                  {unit.displayUnitNumber}) will be displayed here once added to{' '}
                  <code>{previewAsset.url}</code>.
                </p>
              </div>
            )}
          </div>

          <p className="fx-preview-stage__caption">
            Illustrative static 3D residence preview · Typical floor wing orientation
          </p>
        </section>

        <aside
          ref={infoRef}
          className="fx-preview-info"
          style={{ '--unit-accent': accentColour }}
          aria-label={`Unit ${unit.displayUnitNumber} specifications`}
        >
          <div className="fx-preview-info__header fx-preview-stagger">
            <div className="fx-preview-info__eyebrow">
              {unit.tower} · {formatOrdinalFloor(unit.floorNumber)}
            </div>

            <div className="fx-preview-info__title-row">
              <h1 id="apartment-preview-heading" className="fx-preview-info__title">
                Unit {unit.displayUnitNumber}
              </h1>

              <span className="fx-unit-card__status">
                <span className="fx-unit-card__status-dot" aria-hidden="true" />
                <span>{statusMeta?.label}</span>
              </span>
            </div>

            <p className="fx-preview-info__config">
              {unit.configuration} · {formatAreaSqFt(unit.carpetAreaSqFt)}
            </p>
          </div>

          <dl className="fx-preview-specs fx-preview-stagger">
            <div className="fx-unit-card__spec">
              <dt>
                <BedDouble size={13} strokeWidth={1.5} aria-hidden="true" />
                <span>Bedrooms</span>
              </dt>
              <dd>{unit.bedrooms}</dd>
            </div>

            <div className="fx-unit-card__spec">
              <dt>
                <Bath size={13} strokeWidth={1.5} aria-hidden="true" />
                <span>Bathrooms</span>
              </dt>
              <dd>{unit.bathrooms}</dd>
            </div>

            <div className="fx-unit-card__spec">
              <dt>
                <Maximize2 size={13} strokeWidth={1.5} aria-hidden="true" />
                <span>Carpet Area</span>
              </dt>
              <dd>{formatAreaSqFt(unit.carpetAreaSqFt)}</dd>
            </div>

            <div className="fx-unit-card__spec">
              <dt>
                <Compass size={13} strokeWidth={1.5} aria-hidden="true" />
                <span>View</span>
              </dt>
              <dd>{unit.viewType}</dd>
            </div>

            <div className="fx-unit-card__spec fx-unit-card__spec--full">
              <dt>
                <DoorOpen size={13} strokeWidth={1.5} aria-hidden="true" />
                <span>Balcony</span>
              </dt>
              <dd>{unit.balconyInfo}</dd>
            </div>
          </dl>

          <p className="fx-preview-info__desc fx-preview-stagger">
            {unit.description}
          </p>

          <p className="fx-sidebar__note fx-preview-stagger">
            All residence dimensions, layouts, and availability figures are fictional
            demonstration data.
          </p>
        </aside>
      </div>
    </div>
  );

  if (typeof document === 'undefined') {
    return content;
  }

  return createPortal(content, document.body);
}
