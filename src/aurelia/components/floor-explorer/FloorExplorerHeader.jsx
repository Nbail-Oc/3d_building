import { ArrowLeft, Box, X } from 'lucide-react';
import { formatOrdinalFloor } from '../../constants/floorPlanConfig';

/**
 * Minimal top bar for the fullscreen Floor Explorer overlay.
 */
export default function FloorExplorerHeader({
  towerName,
  floorNumber,
  explorerHref,
  closeButtonRef,
  onClose,
  sales,
}) {
  return (
    <header className="fx-header">
      <div className="fx-header__left">
        <div className="fx-brand">
          <span className="fx-brand__wordmark">AURELIA</span>
          <span className="fx-brand__subtitle">RESIDENCES</span>
        </div>

        <span className="fx-header__divider" aria-hidden="true" />

        <div className="fx-header__location">
          <span className="fx-header__tower">{towerName}</span>
          <span className="fx-header__sep" aria-hidden="true">
            ·
          </span>
          <span className="fx-header__floor">
            {formatOrdinalFloor(floorNumber)}
          </span>
        </div>
      </div>

      <div className="fx-header__actions">
        <button type="button" className="fx-back-btn fx-finder" onClick={() => sales.open('find')}>Find a home</button>
        {explorerHref && (
          <a className="fx-back-btn fx-3d-btn" href={explorerHref}>
            <Box size={14} strokeWidth={1.6} aria-hidden="true" />
            <span>3D Floor</span>
          </a>
        )}

        <button
          type="button"
          className="fx-back-btn"
          onClick={onClose}
        >
          <ArrowLeft size={14} strokeWidth={1.6} aria-hidden="true" />
          <span>Back to Residences</span>
        </button>

        <button
          ref={closeButtonRef}
          type="button"
          className="fx-close-btn"
          aria-label="Close floor explorer"
          onClick={onClose}
        >
          <X size={17} strokeWidth={1.6} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
