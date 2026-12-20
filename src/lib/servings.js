export const MIN_SERVINGS = 1;
export const MAX_SERVINGS = 12;
export const DEFAULT_SERVINGS = 2;

// Clamps any stored or typed value to the servings range used by the prompt.
export function clampServings(value) {
  const number = Number.parseInt(value, 10);
  if (!Number.isFinite(number)) return DEFAULT_SERVINGS;
  return Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, number));
}

export function personLabel(count) {
  return count === 1 ? 'person' : 'people';
}
