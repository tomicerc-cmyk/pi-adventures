/** Historical per-keydown step (percent of arena width). */
export const PLAYER_KEYBOARD_MOVE_SPEED_BASE = 3

/** ~10% faster horizontal keyboard movement for all playable heroes. */
export const PLAYER_KEYBOARD_MOVE_SPEED = PLAYER_KEYBOARD_MOVE_SPEED_BASE * 1.1

/**
 * Gameplay sprite horizontal position — no CSS transition on `left`.
 * A short linear transition made the hero trail input after the facing fix;
 * instant follow keeps collisions/state as-is while restoring snappy visuals.
 */
export function playerSpriteLeftTransition(_isPaused: boolean): string {
  return "none"
}
