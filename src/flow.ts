// Flow rate from a fill-time measurement: seconds to fill a 1 liter bottle.
const LITERS_PER_GALLON = 3.785411784;

const fmt = (n: number) => (n >= 10 ? n.toFixed(0) : n >= 1 ? n.toFixed(1) : n.toFixed(2));

export function formatFlow(fillSeconds: number): string {
  const lpm = 60 / fillSeconds;
  const gpm = lpm / LITERS_PER_GALLON;
  return `1 L in ${fmt(fillSeconds)} s (${fmt(lpm)} L/min, ${fmt(gpm)} gal/min)`;
}
