import { UNIT_STATUS_META } from '../../data/floorAvailability';

/**
 * Floating dynamic apartment plaque positioned via normalized (0..1)
 * coordinates anchored strictly to the rendered floor plan aspect box.
 */
export default function ApartmentLabel({
  unit,
  labelX,
  labelY,
  isHovered,
  isSelected,
  onHover,
  onLeave,
  onSelect,
}) {
  const statusMeta = UNIT_STATUS_META[unit.status];

  return (
    <button
      type="button"
      className={`fx-unit-label ${isHovered ? 'is-hovered' : ''} ${
        isSelected ? 'is-selected' : ''
      }`}
      data-unit-id={unit.id}
      data-status={unit.status}
      style={{
        left: `${labelX * 100}%`,
        top: `${labelY * 100}%`,
        '--unit-accent': statusMeta?.colour || '#E6C17C',
      }}
      aria-pressed={isSelected}
      aria-label={`Unit ${unit.displayUnitNumber}, ${unit.configuration}, ${
        statusMeta?.label || ''
      }`}
      onMouseEnter={() => onHover(unit.id)}
      onMouseLeave={() => onLeave(unit.id)}
      onFocus={() => onHover(unit.id)}
      onBlur={() => onLeave(unit.id)}
      onClick={() => onSelect(unit.id)}
    >
      <span className="fx-unit-label__dot" aria-hidden="true" />
      <span className="fx-unit-label__num">{unit.displayUnitNumber}</span>
    </button>
  );
}
