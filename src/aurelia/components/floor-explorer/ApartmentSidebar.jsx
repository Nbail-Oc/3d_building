import { formatOrdinalFloor } from '../../constants/floorPlanConfig';
import ApartmentCard from './ApartmentCard';
import FloorAvailabilitySummary from './FloorAvailabilitySummary';

/**
 * Right-hand apartment inspection sidebar (~30% desktop width).
 * Displays overall floor counts, progress indicator, and 4 expandable residence cards.
 */
export default function ApartmentSidebar({
  sidebarRef,
  cardsListRef,
  previewBtnRef,
  floorNumber,
  availability,
  units,
  hoveredUnitId,
  selectedUnitId,
  expandedUnitId,
  onHoverUnit,
  onLeaveUnit,
  onToggleExpand,
  onOpenPreview,
  sales,
}) {
  return (
    <aside
      ref={sidebarRef}
      className="fx-sidebar"
      aria-label={`Units on ${formatOrdinalFloor(floorNumber)}`}
    >
      <div className="fx-sidebar__header">
        <div className="fx-sidebar__title-row">
          <h2 className="fx-sidebar__title">
            Units on {formatOrdinalFloor(floorNumber)}
          </h2>
          <span className="fx-sidebar__eyebrow">RESIDENCES</span>
        </div>

        <FloorAvailabilitySummary availability={availability} />
      </div>

      <div ref={cardsListRef} className="fx-sidebar__list">
        {units.length > 0 ? (
          units.map((unit) => (
            <ApartmentCard
              key={unit.id}
              unit={unit}
              isHovered={hoveredUnitId === unit.id}
              isSelected={selectedUnitId === unit.id}
              isExpanded={expandedUnitId === unit.id}
              previewBtnRef={previewBtnRef}
              onHover={onHoverUnit}
              onLeave={onLeaveUnit}
              onToggleExpand={onToggleExpand}
              onOpenPreview={onOpenPreview}
              sales={sales}
            />
          ))
        ) : (
          <p className="fx-sidebar__empty">
            Apartment records for this floor are currently unavailable.
          </p>
        )}
      </div>

      {sales.compare.length > 0 && <div className="fx-compare-tray">
        <button type="button" onClick={() => sales.open('compare')}>Compare {sales.compare.length} of 3</button>
      </div>}
      <p className="fx-sidebar__note">
        All residence details and availability are fictional demonstration data.
      </p>
    </aside>
  );
}
