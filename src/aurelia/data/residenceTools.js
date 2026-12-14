import { APARTMENT_RECORDS } from './floorAvailability.js';

export const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 0,
});

export const DEFAULT_FILTERS = {
  bhk: '', tower: '', facing: '', status: 'available', minPrice: '', maxPrice: '',
  minFloor: '', maxFloor: '', minArea: '', maxArea: '', sort: 'price',
};

const sorts = {
  price: (a, b) => a.price - b.price,
  floor: (a, b) => b.floorNumber - a.floorNumber,
  area: (a, b) => b.carpetAreaSqFt - a.carpetAreaSqFt,
};

export function findApartments(filters) {
  return APARTMENT_RECORDS.filter(unit =>
    (!filters.bhk || unit.bedrooms === Number(filters.bhk)) &&
    (!filters.tower || unit.towerId === filters.tower) &&
    (!filters.facing || unit.facing === filters.facing) &&
    (!filters.status || unit.status === filters.status) &&
    (!filters.minPrice || unit.price >= Number(filters.minPrice) * 1e5) &&
    (!filters.maxPrice || unit.price <= Number(filters.maxPrice) * 1e5) &&
    (!filters.minFloor || unit.floorNumber >= Number(filters.minFloor)) &&
    (!filters.maxFloor || unit.floorNumber <= Number(filters.maxFloor)) &&
    (!filters.minArea || unit.carpetAreaSqFt >= Number(filters.minArea)) &&
    (!filters.maxArea || unit.carpetAreaSqFt <= Number(filters.maxArea))
  ).sort(sorts[filters.sort]);
}

export function estimateLoan(price, downPercent, annualRate, years) {
  const down = price * downPercent / 100;
  const principal = price - down;
  const months = years * 12;
  const rate = annualRate / 1200;
  const monthly = rate ? principal * rate / -Math.expm1(-months * Math.log1p(rate)) : principal / months;
  const repayment = monthly * months;
  return { down, principal, monthly, repayment, interest: Math.max(0, repayment - principal) };
}
