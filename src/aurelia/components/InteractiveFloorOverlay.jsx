import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { SCENE_DIMENSIONS } from '../constants/scene';
import { getFloorAvailability } from '../data/floorAvailability';
import { loadFloorMasks } from '../utils/floorMasks';

const TOOLTIP_OFFSET = 18;
const VIEWPORT_PADDING = 16;

function buildAccessibleFloorLabel(floor, availability) {
  const baseLabel = floor.ariaLabel || `${floor.tower} · ${floor.floorLabel}`;
  if (!availability.isValid) {
    return `${baseLabel} — Availability data unavailable`;
  }
  return `${baseLabel} — ${availability.statusLabel} (${availability.availableApartments} of ${availability.totalApartments} available)`;
}

/**
 * Interactive SVG floor-mask overlay sharing the exact 1280x720 coordinate system
 * inside ArchitecturalScene's uniform 16:9 cover wrapper.
 *
 * Stage 2.5 capabilities:
 * - Inactive during loading and video playback (pointer-events: none).
 * - Status-driven translucent SVG colours (#22C55E / #EAB308 / #EF4444).
 * - Supports "Show Availability" overview mode (dimmed non-hovered floors,
 *   intensified active floor) alongside default hover-only mode.
 * - Extended floating tooltip with tower, floor, status, unit breakdown, and
 *   compact green/red apartment indicator bar.
 */
export default function InteractiveFloorOverlay({
  isInteractive,
  shouldLoad = true,
  showAvailability = false,
  matchedFloors,
  onSelectFloor,
  restoreFocusFloorId = null,
  onFocusRestored,
}) {
  const [maskData, setMaskData] = useState({
    viewBox: SCENE_DIMENSIONS.VIEWBOX,
    floors: [],
  });
  const [activeFloor, setActiveFloor] = useState(null);
  const [isDebugMode, setIsDebugMode] = useState(false);

  const svgRef = useRef(null);
  const tooltipRef = useRef(null);
  const pathRefsMap = useRef(new Map());
  const lastPointerTypeRef = useRef('mouse');
  const isTouchPreviewRef = useRef(false);
  const lastCoordsRef = useRef(null);

  // Load approved SVG paths once when intro starts or scene becomes ready
  useEffect(() => {
    if (!shouldLoad) return undefined;
    let isMounted = true;

    loadFloorMasks()
      .then((data) => {
        if (isMounted) {
          setMaskData(data);
        }
      })
      .catch(() => {
        // Keep landing experience resilient if masks fail to load
      });

    return () => {
      isMounted = false;
    };
  }, [shouldLoad]);

  // Clear any active floor highlight if overlay becomes non-interactive
  useEffect(() => {
    if (!isInteractive) {
      setActiveFloor(null);
      isTouchPreviewRef.current = false;
      lastCoordsRef.current = null;
    }
  }, [isInteractive]);

  // Restore focus cleanly to the selected floor path after closing FloorExplorer
  useEffect(() => {
    if (!isInteractive || !restoreFocusFloorId) return undefined;
    const el = pathRefsMap.current.get(restoreFocusFloorId);
    if (el && typeof el.focus === 'function') {
      requestAnimationFrame(() => {
        el.focus({ preventScroll: true });
      });
    }
    onFocusRestored?.();
    return undefined;
  }, [isInteractive, restoreFocusFloorId, onFocusRestored]);

  // Development-only alignment debug mode toggled by the D key
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;

    const handleKeyDown = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === 'd' || event.key === 'D') {
        setIsDebugMode((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const positionTooltip = useCallback((clientX, clientY) => {
    lastCoordsRef.current = { clientX, clientY };
    const tooltipEl = tooltipRef.current;
    if (!tooltipEl) return;

    const width = tooltipEl.offsetWidth || 196;
    const height = tooltipEl.offsetHeight || 136;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let x = clientX + TOOLTIP_OFFSET;
    let y = clientY + TOOLTIP_OFFSET;

    if (x + width + VIEWPORT_PADDING > vw) {
      x = clientX - width - TOOLTIP_OFFSET;
    }
    if (y + height + VIEWPORT_PADDING > vh) {
      y = clientY - height - TOOLTIP_OFFSET;
    }

    x = Math.max(VIEWPORT_PADDING, Math.min(x, vw - width - VIEWPORT_PADDING));
    y = Math.max(VIEWPORT_PADDING, Math.min(y, vh - height - VIEWPORT_PADDING));

    tooltipEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  }, []);

  const positionTooltipNearElement = useCallback(
    (element) => {
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const anchorX = rect.left + rect.width * 0.5;
      const anchorY = Math.max(VIEWPORT_PADDING + 48, rect.top - 12);
      positionTooltip(anchorX, anchorY);
    },
    [positionTooltip]
  );

  // Re-measure with populated tooltip content so first hover near edges never overflows
  useLayoutEffect(() => {
    if (activeFloor && lastCoordsRef.current) {
      const { clientX, clientY } = lastCoordsRef.current;
      positionTooltip(clientX, clientY);
    }
  }, [activeFloor, positionTooltip]);

  // Clear touch preview when tapping outside the building floors
  useEffect(() => {
    if (!isInteractive || !activeFloor) return undefined;

    const handleDocumentPointerDown = (event) => {
      if (!isTouchPreviewRef.current) return;
      const target = event.target;
      if (target instanceof Element && target.closest('[data-floor-key]')) {
        return;
      }
      isTouchPreviewRef.current = false;
      setActiveFloor(null);
    };

    document.addEventListener('pointerdown', handleDocumentPointerDown);
    return () => {
      document.removeEventListener('pointerdown', handleDocumentPointerDown);
    };
  }, [isInteractive, activeFloor]);

  const handlePathPointerDown = useCallback((event) => {
    const pointerType = event.pointerType || 'mouse';
    lastPointerTypeRef.current = pointerType;

    // Prevent mouse click from leaving sticky focus state on desktop
    if (pointerType === 'mouse') {
      event.preventDefault();
    }
  }, []);

  const handlePathPointerEnter = useCallback(
    (floor, event) => {
      if (!isInteractive) return;
      const pointerType = event.pointerType || lastPointerTypeRef.current;
      if (pointerType === 'touch') return;

      isTouchPreviewRef.current = false;
      positionTooltip(event.clientX, event.clientY);
      setActiveFloor(floor);
    },
    [isInteractive, positionTooltip]
  );

  const handlePathPointerMove = useCallback(
    (event) => {
      if (!isInteractive) return;
      const pointerType = event.pointerType || lastPointerTypeRef.current;
      if (pointerType === 'touch') return;

      positionTooltip(event.clientX, event.clientY);
    },
    [isInteractive, positionTooltip]
  );

  const handlePathPointerLeave = useCallback(
    (floor, event) => {
      if (!isInteractive) return;
      const pointerType = event.pointerType || lastPointerTypeRef.current;
      if (pointerType === 'touch') return;

      const related = event.relatedTarget;
      if (related instanceof Element && related.closest('[data-floor-key]')) {
        return;
      }

      setActiveFloor((prev) =>
        prev && prev.floorKey === floor.floorKey ? null : prev
      );
    },
    [isInteractive]
  );

  const handleSvgPointerLeave = useCallback((event) => {
    if ((event.pointerType || lastPointerTypeRef.current) === 'touch') return;
    setActiveFloor(null);
  }, []);

  const triggerFloorSelection = useCallback(
    (floor) => {
      if (!isInteractive || !onSelectFloor) return;
      isTouchPreviewRef.current = false;
      setActiveFloor(null);
      lastCoordsRef.current = null;
      onSelectFloor({
        floorId: floor.floorKey,
        towerId: floor.towerId,
        tower: floor.tower,
        floorNumber: floor.floorNumber,
        floorLabel: floor.floorLabel,
      });
    },
    [isInteractive, onSelectFloor]
  );

  const handlePathClick = useCallback(
    (floor, event) => {
      if (!isInteractive) return;
      event.stopPropagation();

      if (onSelectFloor) {
        triggerFloorSelection(floor);
        return;
      }

      if (lastPointerTypeRef.current !== 'touch') {
        return;
      }

      isTouchPreviewRef.current = true;
      const { clientX, clientY } = event;

      if (
        Number.isFinite(clientX) &&
        Number.isFinite(clientY) &&
        (clientX > 0 || clientY > 0)
      ) {
        positionTooltip(clientX, clientY);
      } else {
        positionTooltipNearElement(event.currentTarget);
      }

      setActiveFloor(floor);
    },
    [
      isInteractive,
      onSelectFloor,
      triggerFloorSelection,
      positionTooltip,
      positionTooltipNearElement,
    ]
  );

  const handlePathFocus = useCallback(
    (floor, event) => {
      if (!isInteractive) return;
      if (!event.currentTarget.matches?.(':focus-visible')) return;

      isTouchPreviewRef.current = false;
      const rect = event.currentTarget.getBoundingClientRect();
      lastCoordsRef.current = {
        clientX: rect.left + rect.width * 0.5,
        clientY: Math.max(VIEWPORT_PADDING + 48, rect.top - 12),
      };
      setActiveFloor(floor);
    },
    [isInteractive]
  );

  const handlePathBlur = useCallback((floor) => {
    setActiveFloor((prev) =>
      prev && prev.floorKey === floor.floorKey ? null : prev
    );
  }, []);

  const handlePathKeyDown = useCallback(
    (floor, event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.currentTarget.blur();
        setActiveFloor(null);
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        triggerFloorSelection(floor);
      }
    },
    [triggerFloorSelection]
  );

  const enrichedFloors = useMemo(() => {
    return maskData.floors.map((floor) => {
      const availability = getFloorAvailability(floor.floorKey);
      return {
        ...floor,
        availability,
        computedAriaLabel: buildAccessibleFloorLabel(floor, availability),
      };
    });
  }, [maskData.floors]);

  const activeAvailability = useMemo(() => {
    if (!activeFloor) return null;
    return activeFloor.availability || getFloorAvailability(activeFloor.floorKey);
  }, [activeFloor]);

  const debugActive = import.meta.env.DEV && isDebugMode;
  const overviewActive = Boolean(isInteractive && showAvailability);
  const tooltipVisible = Boolean(isInteractive && activeFloor && activeAvailability);

  return (
    <>
      <svg
        ref={svgRef}
        className={`floor-overlay__svg ${
          isInteractive ? 'is-interactive' : 'is-disabled'
        } ${overviewActive ? 'is-availability-visible' : ''} ${
          debugActive ? 'is-debug' : ''
        }`}
        viewBox={maskData.viewBox}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden={!isInteractive}
        onPointerLeave={handleSvgPointerLeave}
      >
        {enrichedFloors.map((floor) => {
          const isActive =
            isInteractive && activeFloor?.floorKey === floor.floorKey;

          return (
            <path
              key={floor.id}
              ref={(node) => {
                if (node) {
                  pathRefsMap.current.set(floor.id, node);
                } else {
                  pathRefsMap.current.delete(floor.id);
                }
              }}
              id={floor.id}
              d={floor.d}
              data-name={floor.dataName}
              data-color={floor.availability.colour}
              data-status={floor.availability.statusKey}
              data-floor-key={floor.floorKey}
              style={{ '--floor-status-color': floor.availability.colour }}
              className={`floor-mask-path ${isActive ? 'is-active' : ''} ${matchedFloors?.has(floor.floorKey) ? 'is-match' : ''}`}
              tabIndex={isInteractive ? 0 : -1}
              role="button"
              aria-label={floor.computedAriaLabel}
              onPointerDown={handlePathPointerDown}
              onPointerEnter={(e) => handlePathPointerEnter(floor, e)}
              onPointerMove={handlePathPointerMove}
              onPointerLeave={(e) => handlePathPointerLeave(floor, e)}
              onClick={(e) => handlePathClick(floor, e)}
              onFocus={(e) => handlePathFocus(floor, e)}
              onBlur={() => handlePathBlur(floor)}
              onKeyDown={(e) => handlePathKeyDown(floor, e)}
            />
          );
        })}
      </svg>

      {typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              ref={tooltipRef}
              className={`floor-tooltip ${tooltipVisible ? 'is-visible' : ''}`}
              style={
                activeAvailability
                  ? { '--tooltip-accent': activeAvailability.colour }
                  : undefined
              }
              data-status={activeAvailability?.statusKey || ''}
              role="status"
              aria-live="polite"
              aria-hidden={!tooltipVisible}
            >
              {activeFloor && activeAvailability && (
                <>
                  <div className="floor-tooltip__header">
                    <span className="floor-tooltip__tower">
                      {activeFloor.tower}
                    </span>
                    <span className="floor-tooltip__floor">
                      {activeFloor.floorLabel}
                    </span>
                  </div>

                  <div className="floor-tooltip__status-row">
                    <span
                      className="floor-tooltip__status-dot"
                      aria-hidden="true"
                    />
                    <span className="floor-tooltip__status-label">
                      {activeAvailability.statusLabel}
                    </span>
                  </div>

                  {activeAvailability.isValid ? (
                    <>
                      <div
                        className="floor-tooltip__units-bar"
                        aria-hidden="true"
                      >
                        {Array.from(
                          { length: activeAvailability.totalApartments },
                          (_, unitIdx) => {
                            const isAvailableUnit =
                              unitIdx < activeAvailability.availableApartments;
                            return (
                              <span
                                key={`unit-${unitIdx}`}
                                className={`floor-tooltip__unit-seg ${
                                  isAvailableUnit ? 'is-available' : 'is-sold'
                                }`}
                              />
                            );
                          }
                        )}
                      </div>

                      <div className="floor-tooltip__counts">
                        <div className="floor-tooltip__count-row">
                          <span>Total Apartments:</span>
                          <strong>{activeAvailability.totalApartments}</strong>
                        </div>
                        <div className="floor-tooltip__count-row">
                          <span>Available:</span>
                          <strong className="is-available">
                            {activeAvailability.availableApartments}
                          </strong>
                        </div>
                        <div className="floor-tooltip__count-row">
                          <span>Sold:</span>
                          <strong className="is-sold">
                            {activeAvailability.soldApartments}
                          </strong>
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="floor-tooltip__unavailable-note">
                      Floor unit records currently unavailable.
                    </p>
                  )}
                </>
              )}
            </div>

            {debugActive && (
              <div className="floor-debug-badge" aria-hidden="true">
                DEBUG ALIGNMENT · PRESS D TO HIDE
              </div>
            )}
          </>,
          document.body
        )}
    </>
  );
}
