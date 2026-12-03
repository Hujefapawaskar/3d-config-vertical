/** Standard names of the CSS font-weight scale. */
const WEIGHT_NAMES: Record<number, string> = {
  100: 'Thin',
  200: 'Extra light',
  300: 'Light',
  400: 'Regular',
  500: 'Medium',
  600: 'Semibold',
  700: 'Bold',
  800: 'Extra bold',
  900: 'Black',
};

export function fontWeightLabel(weight: number): string {
  return WEIGHT_NAMES[weight] ?? String(weight);
}

/** The available weight closest to `target`, so switching fonts keeps the text about as heavy. */
export function closestWeight(weights: readonly number[], target: number): number {
  return weights.reduce(
    (best, weight) => (Math.abs(weight - target) < Math.abs(best - target) ? weight : best),
    weights[0] ?? target,
  );
}
