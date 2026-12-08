import { UNIT_LEGEND_ITEMS } from '../../data/floorAvailability';

/**
 * Bottom floor explorer availability legend (Available green, Sold red).
 */
export default function AvailabilityLegend() {
  return (
    <div className="fx-legend" role="region" aria-label="Apartment status legend">
      <ul className="fx-legend__list">
        {UNIT_LEGEND_ITEMS.map((item) => (
          <li key={item.key} className="fx-legend__item">
            <span
              className="fx-legend__dot"
              style={{ backgroundColor: item.colour }}
              aria-hidden="true"
            />
            <span className="fx-legend__label">{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
