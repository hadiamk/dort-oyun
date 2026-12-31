/** The value below which `share` of the values lie, between two neighbours if need be. */
export function quantile(values, share) {
  const sorted = values.toSorted((a, b) => a - b), place = share * (values.length - 1), below = Math.floor(place);
  return sorted[below] + (place - below) * ((sorted[below + 1] ?? sorted[below]) - sorted[below]);
}

export const median = values => quantile(values, 0.5);
