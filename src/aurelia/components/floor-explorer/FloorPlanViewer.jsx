import { useEffect, useState } from 'react';
import {
  FLOOR_PLAN_ASSET,
  formatOrdinalFloor,
  UNIT_LAYOUT_CONFIG,
} from '../../constants/floorPlanConfig';
import { UNIT_STATUS_META } from '../../data/floorAvailability';
import ApartmentLabel from './ApartmentLabel';
import AvailabilityLegend from './AvailabilityLegend';

let cachedUnitMasksPromise = null;

function loadUnitFloorMasks() {
  if (typeof __HAS_UNIT_FLOOR_MASKS__ === 'undefined' || !__HAS_UNIT_FLOOR_MASKS__) {
    return Promise.resolve(null);
  }
  if (cachedUnitMasksPromise) {
    return cachedUnitMasksPromise;
  }

  cachedUnitMasksPromise = fetch(FLOOR_PLAN_ASSET.UNIT_MASKS_URL)
    .then((res) => {
      if (!res.ok) return null;
      return res.text();
    })
    .then((svgText) => {
      if (!svgText) return null;
      const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
      const svgEl = doc.querySelector('svg');
      if (!svgEl) return null;

      const viewBox = svgEl.getAttribute('viewBox') || FLOOR_PLAN_ASSET.VIEWBOX;
      const paths = Array.from(svgEl.querySelectorAll('path')).map((node) => ({
        id: node.getAttribute('id') || '',
        d: node.getAttribute('d') || '',
      }));

      return { viewBox, paths };
    })
    .catch(() => null);

  return cachedUnitMasksPromise;
}

/**
 * Central architectural floor plan stage.
 * Locks the floor plan image, prepared SVG overlay slot (`unit-01`..`unit-04`),
 * and floating apartment labels inside one aspect-ratio-matched container.
 */
export default function FloorPlanViewer({
  planAreaRef,
  headingRef,
  labelsGroupRef,
  towerName,
  floorNumber,
  availability,
  units,
  hoveredUnitId,
  selectedUnitId,
  onHoverUnit,
  onLeaveUnit,
  onSelectUnit,
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const [unitMasks, setUnitMasks] = useState(null);

  useEffect(() => {
    let mounted = true;
    loadUnitFloorMasks().then((data) => {
      if (mounted && data) {
        setUnitMasks(data);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const layoutByRegion = new Map(
    UNIT_LAYOUT_CONFIG.map((cfg) => [cfg.regionId, cfg])
  );

  const unitByRegion = new Map(units.map((u) => [u.regionId, u]));

  return (
    <section
      ref={planAreaRef}
      className="fx-plan-area"
      aria-label={`${towerName} ${formatOrdinalFloor(floorNumber)} architectural plan`}
    >
      {/* Editorial Floor Title Block */}
      <div ref={headingRef} className="fx-plan-heading">
        <div className="fx-plan-heading__top">
          <h1 id="floor-explorer-heading" className="fx-plan-heading__title">
            {formatOrdinalFloor(floorNumber)}
          </h1>

          {availability && (
            <span
              className="fx-plan-heading__status"
              style={{ '--status-colour': availability.colour }}
            >
              <span className="fx-plan-heading__status-dot" aria-hidden="true" />
              <span>{availability.statusLabel}</span>
            </span>
          )}
        </div>

        <div className="fx-plan-heading__subtitle">
          <span className="fx-plan-heading__rule" aria-hidden="true" />
          <span>Typical Residential Floor</span>
          <span className="fx-plan-heading__dot-sep" aria-hidden="true">
            ·
          </span>
          <span className="fx-plan-heading__tower">{towerName}</span>
        </div>
      </div>

      {/* Aspect-Locked Floor Plan Stage */}
      <div className="fx-plan-stage">
        <div
          className="fx-plan-media-box"
          data-plan-aspect={`${FLOOR_PLAN_ASSET.WIDTH}/${FLOOR_PLAN_ASSET.HEIGHT}`}
        >
          {!imageFailed ? (
            <img
              className="fx-plan-media-box__img"
              src={FLOOR_PLAN_ASSET.IMAGE_URL}
              alt={`${towerName} ${formatOrdinalFloor(
                floorNumber
              )} representative architectural floor plan`}
              width={FLOOR_PLAN_ASSET.WIDTH}
              height={FLOOR_PLAN_ASSET.HEIGHT}
              draggable={false}
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="fx-plan-placeholder" role="status">
              <span className="fx-plan-placeholder__eyebrow">
                ARCHITECTURAL PLAN PREVIEW
              </span>
              <p className="fx-plan-placeholder__title">
                {towerName} · {formatOrdinalFloor(floorNumber)}
              </p>
              <p className="fx-plan-placeholder__copy">
                Representative floor layout image unavailable. Apartment unit
                specifications remain interactive on the sidebar.
              </p>
            </div>
          )}

          {/* Soft obsidian edge vignette blending rendered floor slab cleanly into #131917 */}
          <div className="fx-plan-media-box__vignette" aria-hidden="true" />

          {/* Prepared transparent SVG overlay slot for future `/assets/masks/unit-floor-masks.svg` */}
          <svg
            className="fx-plan-svg-overlay"
            viewBox={unitMasks?.viewBox || FLOOR_PLAN_ASSET.VIEWBOX}
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
            data-unit-masks-ready={Boolean(unitMasks)}
          >
            {unitMasks?.paths.map((maskPath) => {
              const matchingUnit = unitByRegion.get(maskPath.id);
              if (!matchingUnit) return null;
              const statusColour =
                UNIT_STATUS_META[matchingUnit.status]?.colour || '#E6C17C';
              const isUnitHovered = hoveredUnitId === matchingUnit.id;
              const isUnitSelected = selectedUnitId === matchingUnit.id;

              return (
                <path
                  key={maskPath.id}
                  id={maskPath.id}
                  d={maskPath.d}
                  style={{ '--unit-accent': statusColour }}
                  className={`fx-unit-svg-path ${
                    isUnitHovered ? 'is-hovered' : ''
                  } ${isUnitSelected ? 'is-selected' : ''}`}
                  onMouseEnter={() => onHoverUnit(matchingUnit.id)}
                  onMouseLeave={() => onLeaveUnit(matchingUnit.id)}
                  onClick={() => onSelectUnit(matchingUnit.id)}
                />
              );
            })}
          </svg>

          {/* Dynamic Floating Apartment Number Labels */}
          <div ref={labelsGroupRef} className="fx-plan-labels-layer">
            {units.map((unit) => {
              const cfg = layoutByRegion.get(unit.regionId);
              if (!cfg) return null;
              return (
                <ApartmentLabel
                  key={unit.id}
                  unit={unit}
                  labelX={cfg.labelX}
                  labelY={cfg.labelY}
                  isHovered={hoveredUnitId === unit.id}
                  isSelected={selectedUnitId === unit.id}
                  onHover={onHoverUnit}
                  onLeave={onLeaveUnit}
                  onSelect={onSelectUnit}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Controls Bar */}
      <div className="fx-plan-footer">
        <div className="fx-plan-footer__view-badge">
          <span>Architectural Floor View</span>
        </div>

        <AvailabilityLegend />

        <p className="fx-plan-footer__caption">
          Illustrative typical layout · Fictional demonstration availability &amp; dimensions
        </p>
      </div>
    </section>
  );
}
