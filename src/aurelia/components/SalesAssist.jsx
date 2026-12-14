import { useEffect, useRef, useState } from 'react';
import { getApartment } from '../data/floorAvailability.js';
import { DEFAULT_FILTERS, estimateLoan, findApartments, rupees } from '../data/residenceTools.js';
import './salesAssist.css';

const currency = value => rupees.format(value);
const listingDetails = unit => `${unit.configuration} · Floor ${unit.floorNumber} · ${unit.facing} · ${unit.carpetAreaSqFt.toLocaleString('en-IN')} sq ft carpet`;
const unitUrl = unit => new URL(import.meta.env.DEV
  ? `?unit=${unit.id}` : `residences/${unit.id}/`, document.baseURI).href;
export const walkthroughUrl = unit =>
  `./floor-explorer.html?unit=${unit.regionId}&fromFloor=${unit.floorId}&fromUnit=${unit.id}`;

export function ResidenceActions({ unit, sales, details = false, selection = true }) {
  const comparing = sales.compare.includes(unit.id);
  const saved = sales.saved.includes(unit.id);
  return (
    <div className="residence-actions">
      {selection && <><button type="button" aria-pressed={saved} aria-label={`${saved ? 'Remove saved' : 'Save'} unit ${unit.displayUnitNumber}`}
        onClick={() => sales.toggleSaved(unit.id)}>{saved ? 'Saved' : 'Save'}</button>
      <button type="button" aria-label={`Compare unit ${unit.displayUnitNumber}`} aria-pressed={comparing}
        disabled={!comparing && sales.compare.length >= 3} onClick={() => sales.toggleCompare(unit.id)}>
        {comparing ? 'Selected' : 'Compare'}
      </button></>}
      {details && <>
        <button type="button" onClick={() => sales.open('emi', unit)}>Estimate EMI</button>
        <button type="button" onClick={() => sales.open('share', unit)}>Share</button>
      </>}
    </div>
  );
}

const filterSelects = [
  ['bhk', 'Bedrooms', [['', 'Any'], ['2', '2 BHK'], ['3', '3 BHK']]],
  ['tower', 'Tower', [['', 'Both towers'], ['tower-a', 'Tower A'], ['tower-b', 'Tower B']]],
  ['facing', 'Facing', ['', 'East', 'South East', 'South West', 'North West'].map(value => [value, value || 'Any'])],
  ['status', 'Availability', [['available', 'Available'], ['', 'All homes'], ['sold', 'Sold']]],
];
const filterRanges = [
  ['Budget (₹ lakh)', 'minPrice', 'maxPrice', 1000],
  ['Floor', 'minFloor', 'maxFloor', 21],
  ['Carpet area (sq ft)', 'minArea', 'maxArea', 5000],
];
const comparisonRows = [
  ['Price', unit => currency(unit.price)],
  ['Carpet area', unit => `${unit.carpetAreaSqFt.toLocaleString('en-IN')} sq ft`],
  ['Price per sq ft', unit => currency(unit.price / unit.carpetAreaSqFt)],
  ['Floor', unit => unit.floorNumber],
  ['Facing', unit => unit.facing],
  ['Balconies', unit => unit.balconies],
  ['Bathrooms', unit => unit.bathrooms],
  ['Availability', unit => unit.status],
];

function LoanPanel({ unit }) {
  const [down, setDown] = useState(20);
  const [rate, setRate] = useState(8.5);
  const [years, setYears] = useState(20);
  const loan = estimateLoan(unit.price, down, rate, years);
  return (
    <div className="sa-split sa-calculator">
      <div>
        <h3>Unit {unit.displayUnitNumber} <span>{currency(unit.price)}</span></h3>
        {[
          ['Down payment', down, setDown, 0, 100, 1, '%'],
          ['Annual interest', rate, setRate, 0, 16, .1, '%'],
          ['Loan tenure', years, setYears, 1, 30, 1, ' years'],
        ].map(([label, value, set, min, max, step, suffix]) => (
          <label className="sa-range" key={label}>
            <span>{label}<output>{value}{suffix}</output></span>
            <input type="range" aria-label={label} min={min} max={max} step={step} value={value}
              aria-valuetext={`${value}${suffix}`} onChange={event => set(Number(event.target.value))} />
          </label>
        ))}
      </div>
      <div className="sa-loan">
        <p>Estimated monthly EMI</p>
        <strong aria-live="polite">{currency(loan.monthly)}</strong>
        <dl>
          {[
            ['Down payment', loan.down], ['Loan amount', loan.principal],
            ['Total interest', loan.interest], ['Total loan repayment', loan.repayment],
          ].map(([label, amount]) => <div key={label}><dt>{label}</dt><dd>{currency(amount)}</dd></div>)}
        </dl>
        <small>Illustrative fixed-rate estimate. Excludes stamp duty, registration and lender fees.</small>
      </div>
    </div>
  );
}

function SharePanel({ unit }) {
  const [status, setStatus] = useState('');
  const href = unitUrl(unit);
  return (
    <div className="sa-share">
      <h3>{unit.tower} · Unit {unit.displayUnitNumber}</h3>
      <p>{listingDetails(unit)} · {currency(unit.price)}</p>
      <label className="sa-field">Residence link
        <input readOnly value={href} onFocus={event => event.currentTarget.select()} />
      </label>
      <div className="residence-actions">
        <button className="sa-primary" type="button" onClick={async () => {
          try {
            await navigator.clipboard.writeText(href);
            setStatus('Link copied.');
          } catch {
            setStatus('Select the link above to copy it.');
          }
        }}>Copy link</button>
        <a href={`https://wa.me/?text=${encodeURIComponent(`Aurelia Residences · ${unit.tower} · Unit ${unit.displayUnitNumber}\n${href}`)}`}
          target="_blank" rel="noopener noreferrer">WhatsApp</a>
      </div>
      <p role="status">{status}</p>
    </div>
  );
}

export default function SalesAssist({ screen, unit, sales, onClose, onSelect, onShowFloors }) {
  const dialog = useRef(null);
  const content = useRef(null);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [limit, setLimit] = useState(12);
  const matches = findApartments(filters);
  const saved = sales.saved.map(getApartment).filter(Boolean);
  const compare = sales.compare.map(getApartment).filter(Boolean);
  const displayed = screen === 'saved' ? saved : matches;
  const change = (key, value) => {
    setFilters(previous => ({ ...previous, [key]: value }));
    setLimit(12);
  };

  useEffect(() => {
    const element = dialog.current;
    if (screen && !element.open) element.showModal();
    if (!screen && element.open) element.close();
    if (content.current) content.current.scrollTop = 0;
  }, [screen]);

  return (
    <dialog ref={dialog} className="sa-dialog" aria-labelledby="sales-title"
      onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation(); }}
      onCancel={event => { event.preventDefault(); onClose(); }}>
      {screen && <>
        <header className="sa-header">
          <div>
            <p>Aurelia Residences · Kharghar, Navi Mumbai</p>
            <h2 id="sales-title">{{
              find: 'Find your home', saved: 'Your shortlist', compare: 'Compare residences',
              emi: 'Plan your purchase', share: 'Share a residence',
            }[screen]}</h2>
          </div>
          <button type="button" className="sa-close" onClick={onClose} aria-label="Close residence tools">×</button>
        </header>
        <nav className="sa-tabs" aria-label="Residence tools">
          {[['find', 'Find a home'], ['saved', `Saved (${saved.length})`], ['compare', `Compare (${compare.length})`]].map(([id, label]) =>
            <button type="button" key={id} aria-current={screen === id ? 'page' : undefined}
              onClick={() => sales.open(id)}>{label}</button>
          )}
          <span>Sample inventory</span>
        </nav>
        <div className="sa-content" ref={content}>
          {(screen === 'find' || screen === 'saved') && (
            <div className={screen === 'find' ? 'sa-split' : undefined}>
              {screen === 'find' && <>
                <button type="button" className="sa-mobile-filters" aria-expanded={filtersOpen}
                  aria-controls="residence-filters" onClick={() => setFiltersOpen(value => !value)}>
                  {filtersOpen ? 'Hide filters' : 'Filter homes'}
                </button>
                <aside id="residence-filters" className={`sa-filters ${filtersOpen ? 'is-open' : ''}`} aria-label="Apartment filters">
                <div className="sa-line"><h3>Preferences</h3>
                  <button type="button" onClick={() => { setFilters(DEFAULT_FILTERS); setLimit(12); }}>Reset</button>
                </div>
                <div className="sa-filter-pair">
                  {filterSelects.map(([key, label, options]) => (
                    <label className="sa-field" key={key}>{label}
                      <select aria-label={label} value={filters[key]} onChange={event => change(key, event.target.value)}>
                        {options.map(([value, title]) => <option value={value} key={value}>{title}</option>)}
                      </select>
                    </label>
                  ))}
                </div>
                {filterRanges.map(([label, minimum, maximum, max]) => (
                  <fieldset key={minimum} className="sa-filter-pair">
                    <legend>{label}</legend>
                    {[[minimum, 'Minimum'], [maximum, 'Maximum']].map(([key, bound]) => (
                      <input key={key} type="number" min="0" max={max} inputMode="numeric" placeholder={bound}
                        aria-label={`${bound} ${label.toLowerCase()}`} value={filters[key]}
                        onChange={event => change(key, event.target.value)} />
                    ))}
                  </fieldset>
                ))}
                </aside>
              </>}
              <section className="sa-results" aria-label={screen === 'find' ? 'Matching residences' : 'Saved residences'}>
                <div className="sa-line">
                  <h3 aria-live="polite">{displayed.length} {screen === 'saved' ? 'saved' : 'matching'} {displayed.length === 1 ? 'home' : 'homes'}</h3>
                  {screen === 'find' && <select aria-label="Sort homes" value={filters.sort} onChange={event => change('sort', event.target.value)}>
                    <option value="price">Lowest price</option><option value="floor">Highest floor</option><option value="area">Largest carpet area</option>
                  </select>}
                </div>
                {screen === 'find' && matches.length > 0 && (
                  <button type="button" className="sa-map" onClick={() => onShowFloors(matches)}>Highlight matches on towers</button>
                )}
                {displayed.length === 0 && <p className="sa-empty">{screen === 'find' ?
                  'No residences match these preferences. Try widening a range or resetting the filters.' :
                  'Save a residence from the finder or a floor plan to see it here.'}</p>}
                {displayed.slice(0, limit).map(home => <article className="sa-result" key={home.id}>
                  <div>
                    <button className="sa-unit-link" type="button" onClick={() => onSelect(home)}>Unit {home.displayUnitNumber}</button>
                    <span className="sa-tower">{home.tower}</span>
                    <p>{listingDetails(home)}</p>
                  </div>
                  <div className="sa-price"><strong>{currency(home.price)}</strong><span>{home.status}</span></div>
                  <ResidenceActions unit={home} sales={sales} details />
                </article>)}
                {displayed.length > limit && <button className="sa-map" type="button" onClick={() => setLimit(value => value + 12)}>Show more homes</button>}
              </section>
            </div>
          )}
          {screen === 'compare' && (compare.length ? <div className="sa-table-wrap">
            <table className="sa-table">
              <caption>Compare up to three homes</caption>
              <thead><tr><th scope="col">Residence</th>{compare.map(home => <th key={home.id} scope="col">
                <div className={`sa-plan sa-plan--${home.unitIndex}`} role="img" aria-label="Excerpt of the representative floor plan" />
                <strong>Unit {home.displayUnitNumber}</strong><span>{home.tower} · {home.configuration}</span>
                <button type="button" onClick={() => sales.toggleCompare(home.id)} aria-label={`Remove unit ${home.displayUnitNumber} from comparison`}>Remove</button>
              </th>)}</tr></thead>
              <tbody>
                {comparisonRows.map(([label, value]) => <tr key={label}><th scope="row">{label}</th>
                  {compare.map(home => <td key={home.id}>{value(home)}</td>)}
                </tr>)}
                <tr><th scope="row">Explore</th>{compare.map(home => <td key={home.id}>
                  <button type="button" onClick={() => onSelect(home)}>Floor plan</button>{' · '}
                  <a href={walkthroughUrl(home)}>Walkthrough</a>
                </td>)}</tr>
              </tbody>
            </table>
          </div> : <p className="sa-empty">Choose Compare on up to three residences to see their details side by side.</p>)}
          {screen === 'emi' && unit && <LoanPanel key={unit.id} unit={unit} />}
          {screen === 'share' && unit && <SharePanel key={unit.id} unit={unit} />}
        </div>
        {screen !== 'compare' && compare.length > 0 && <footer className="sa-tray">
          <span>{compare.map(home => `${home.tower} · ${home.displayUnitNumber}`).join(' / ')}</span>
          <button className="sa-primary" type="button" onClick={() => sales.open('compare')}>Compare {compare.length} of 3</button>
        </footer>}
      </>}
    </dialog>
  );
}
