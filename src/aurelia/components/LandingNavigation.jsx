import { Building2, Compass, Info, LayoutGrid, Search, Trees } from 'lucide-react';

export default function LandingNavigation({
  onFindHome, onExploreResidences, onReservedFeature, onToggleAvailability, showAvailability,
}) {
  const items = [
    ['Find a Home', Search, onFindHome],
    ['Residence', Building2, onExploreResidences],
    ['Amenities', Trees, () => onReservedFeature('Amenities')],
    ['Experience', Compass, () => onReservedFeature('Experience')],
    ['About', Info, () => onReservedFeature('About')],
  ];

  return (
    <>
      <header className="landing-corners">
        <a href="#top" className="landing-brand" aria-label="Aurelia Residences home">
          <span>Aurelia</span><small>Residences</small>
        </a>
        <button className="landing-inquire" type="button" onClick={() => onReservedFeature('Private Enquiry')}>
          Inquire
        </button>
      </header>
      <nav className="landing-dock" aria-label="Residence navigation">
        {items.map(([label, Icon, action]) => (
          <button key={label} type="button" className="landing-dock__item" onClick={action}>
            <span className="landing-dock__icon"><Icon size={21} strokeWidth={1.55} aria-hidden="true" /></span>
            <span>{label}</span>
          </button>
        ))}
        <button type="button" className="landing-dock__item landing-dock__availability" role="switch"
          aria-checked={showAvailability} onClick={onToggleAvailability}>
          <span className="landing-dock__icon"><LayoutGrid size={21} strokeWidth={1.55} aria-hidden="true" /></span>
          <span>Availability</span>
        </button>
      </nav>
    </>
  );
}
