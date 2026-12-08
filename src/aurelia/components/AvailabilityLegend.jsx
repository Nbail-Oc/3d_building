import { AVAILABILITY_LEGEND_ITEMS } from '../data/floorAvailability';

/**
 * Discreet bottom-right availability legend appearing only after the
 * cinematic introduction completes. Uses colour dots paired with clear text labels.
 */
export default function AvailabilityLegend({ isVisible }) {
  if (!isVisible) return null;

  return (
    <aside
      className="availability-legend"
      role="region"
      aria-label="Apartment floor availability legend"
    >
      <ul className="availability-legend__list">
        {AVAILABILITY_LEGEND_ITEMS.map((item) => (
          <li key={item.key} className="availability-legend__item">
            <span
              className="availability-legend__dot"
              style={{ backgroundColor: item.colour }}
              aria-hidden="true"
            />
            <span className="availability-legend__label">{item.label}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
