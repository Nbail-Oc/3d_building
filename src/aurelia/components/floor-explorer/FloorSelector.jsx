import { useMemo } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  buildFloorId,
  getFloorAvailability,
  TOWER_FLOOR_NUMBERS,
} from '../../data/floorAvailability';
import { formatOrdinalFloor } from '../../constants/floorPlanConfig';

/**
 * Dynamic contextual floor selector displaying at most 5 valid floors:
 * up to 2 valid floors above, the selected floor, and up to 2 valid floors below.
 * Includes upward/downward chevron step controls and Tower A / Tower B switch.
 */
export default function FloorSelector({
  selectorRef,
  towerId,
  selectedFloorNumber,
  onSelectFloorNumber,
  onSwitchTower,
}) {
  // Valid floor numbers sorted descending (highest floor at top, lowest at bottom)
  const floorNumbers = useMemo(() => {
    const raw = TOWER_FLOOR_NUMBERS[towerId] || TOWER_FLOOR_NUMBERS['tower-a'] || [];
    return [...raw].sort((a, b) => b - a);
  }, [towerId]);

  const selectedIndex = floorNumbers.indexOf(selectedFloorNumber);
  const safeIndex = selectedIndex >= 0 ? selectedIndex : 0;

  const canGoUp = safeIndex > 0;
  const canGoDown = safeIndex < floorNumbers.length - 1;

  // Contextual range: up to 2 above + current + up to 2 below (never exceeding 5)
  const visibleFloorNumbers = useMemo(() => {
    const start = Math.max(0, safeIndex - 2);
    const end = Math.min(floorNumbers.length, safeIndex + 3);
    return floorNumbers.slice(start, end);
  }, [floorNumbers, safeIndex]);

  const handleStepUp = () => {
    if (!canGoUp) return;
    onSelectFloorNumber(floorNumbers[safeIndex - 1]);
  };

  const handleStepDown = () => {
    if (!canGoDown) return;
    onSelectFloorNumber(floorNumbers[safeIndex + 1]);
  };

  return (
    <aside
      ref={selectorRef}
      className="fx-selector"
      aria-label="Floor and tower selector"
    >
      <div className="fx-tower-switch" role="group" aria-label="Tower selection">
        <button
          type="button"
          className={`fx-tower-switch__btn ${
            towerId === 'tower-a' ? 'is-active' : ''
          }`}
          aria-pressed={towerId === 'tower-a'}
          aria-label="Switch to Tower A"
          onClick={() => onSwitchTower('tower-a')}
        >
          TA
        </button>
        <button
          type="button"
          className={`fx-tower-switch__btn ${
            towerId === 'tower-b' ? 'is-active' : ''
          }`}
          aria-pressed={towerId === 'tower-b'}
          aria-label="Switch to Tower B"
          onClick={() => onSwitchTower('tower-b')}
        >
          TB
        </button>
      </div>

      <div className="fx-selector__stepper">
        <button
          type="button"
          className="fx-floor-nav-btn fx-floor-nav-btn--up"
          aria-label="Select higher floor"
          disabled={!canGoUp}
          onClick={handleStepUp}
        >
          <ChevronUp size={15} strokeWidth={1.75} aria-hidden="true" />
        </button>

        <nav className="fx-selector__rail" aria-label="Contextual residential floors">
          {visibleFloorNumbers.map((num) => {
            const floorId = buildFloorId(towerId, num);
            const availability = getFloorAvailability(floorId);
            const isSelected = num === selectedFloorNumber;

            return (
              <button
                key={floorId}
                type="button"
                className={`fx-floor-pill ${isSelected ? 'is-selected' : ''}`}
                aria-current={isSelected ? 'true' : undefined}
                aria-label={`${formatOrdinalFloor(num)} — ${availability.statusLabel}`}
                onClick={() => onSelectFloorNumber(num)}
              >
                <span>{`${num}F`}</span>
                <span
                  className="fx-floor-pill__dot"
                  style={{ backgroundColor: availability.colour }}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          className="fx-floor-nav-btn fx-floor-nav-btn--down"
          aria-label="Select lower floor"
          disabled={!canGoDown}
          onClick={handleStepDown}
        >
          <ChevronDown size={15} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
