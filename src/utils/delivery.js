import { safeNumber } from './helpers';

// Ghana's 16 regions. The API keeps the same list (glowout-backend/src/regions.js): keep them in step.
export const GHANA_REGIONS = [
  'Ahafo', 'Ashanti', 'Bono', 'Bono East', 'Central', 'Eastern', 'Greater Accra', 'North East',
  'Northern', 'Oti', 'Savannah', 'Upper East', 'Upper West', 'Volta', 'Western', 'Western North'
];

// One region's rule, filled in from the store-wide fees where the owner left it blank.
// regionFees[region] = { standard, express, expressOff, noFreeDelivery }; a blank fee means "use the default".
export function regionRule(settings = {}, region = '') {
  const own = (region && settings.regionFees?.[region]) || {};
  const pick = (v, fallback) => (v === '' || v === null || v === undefined ? fallback : safeNumber(v, fallback));
  return {
    standard: pick(own.standard, safeNumber(settings.deliveryFee, 35)),
    express: pick(own.express, safeNumber(settings.expressDeliveryFee, 60)),
    expressOffered: !own.expressOff,
    freeDelivery: !own.noFreeDelivery
  };
}

// The same rule the API charges: pickup is free; express is the region's express fee; standard is
// free over the threshold (where the region allows it), else the region's standard fee.
export function deliveryPrices(settings = {}, region = '', subtotal = 0) {
  const rule = regionRule(settings, region);
  const threshold = safeNumber(settings.freeDeliveryThreshold);
  const free = rule.freeDelivery && threshold > 0 && subtotal >= threshold;
  return { standard: free ? 0 : rule.standard, express: rule.expressOffered ? rule.express : null, pickup: 0 };
}

// The cheapest and dearest standard fee across the regions, for pages that show delivery before
// the buyer has said where they are.
export function standardFeeRange(settings = {}) {
  const fees = GHANA_REGIONS.map((r) => regionRule(settings, r).standard);
  return { min: Math.min(...fees), max: Math.max(...fees) };
}

export function feeRangeText(settings = {}, money) {
  const { min, max } = standardFeeRange(settings);
  return min === max ? money(min, settings.currency) : `${money(min, settings.currency)}–${money(max, settings.currency)} by region`;
}

// true when the free-delivery offer covers all 16 regions (the owner can switch it off per region)
export function freeDeliveryEverywhere(settings = {}) {
  return GHANA_REGIONS.every((r) => regionRule(settings, r).freeDelivery);
}
