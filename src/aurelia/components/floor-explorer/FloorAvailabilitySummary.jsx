/**
 * Compact floor availability progress indicator and counts inside the sidebar.
 */
export default function FloorAvailabilitySummary({ availability }) {
  if (!availability || !availability.isValid) {
    return (
      <div className="fx-summary fx-summary--unavailable">
        <span>Availability data currently unavailable</span>
      </div>
    );
  }

  const availablePct =
    availability.totalApartments > 0
      ? (availability.availableApartments / availability.totalApartments) * 100
      : 0;

  return (
    <div className="fx-summary">
      <div className="fx-summary__metrics">
        <span className="fx-summary__metric">
          Total: <strong>{availability.totalApartments}</strong>
        </span>
        <span className="fx-summary__metric is-available">
          Available: <strong>{availability.availableApartments}</strong>
        </span>
        <span className="fx-summary__metric is-sold">
          Sold: <strong>{availability.soldApartments}</strong>
        </span>
      </div>

      <div className="fx-summary__track" aria-hidden="true">
        <span
          className="fx-summary__fill"
          style={{ width: `${availablePct}%` }}
        />
      </div>
    </div>
  );
}
