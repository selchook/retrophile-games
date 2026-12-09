// The Ayvago Winter Cup is adaptive: landscape 1280×720 on desktops and tablets, portrait 720×1280 on phones
// (decided once at boot). Every screen-space place of play reads its spot from here, so both
// shapes are laid out on purpose: the thumb buttons in the bottom corners (a pair on the left
// for the two-button events), the meters between them in landscape and above them in portrait,
// the hint along the foot, the big words in the band above the athletes, and the portrait
// camera's wider field so the lanes, the hill and the pipe still fit the narrow frame.
import { isLandscape } from '@core';

export interface Layout {
  land: boolean;
  W: number;
  H: number;
  cx: number;
  /** The thumb buttons' centre line, their x on the left and on the right, and their radius. */
  padY: number;
  padL: number;
  padR: number;
  padRad: number;
  /** A second button beside the left one (left/right steering pairs). */
  padL2: number;
  /** A second button above the right one. */
  padR2Y: number;
  /** The event meters (speed, beat, power), their width. */
  meterY: number;
  meterW: number;
  /** The one-line hint at the foot and its widths with thumb buttons and without. */
  hintY: number;
  hintTouchW: number;
  hintKeysW: number;
  /** The first-time keys (desktop): px above the bottom edge. */
  keysBottom: number;
  /** The widest a big callout may be. */
  callW: number;
  /** The race strip's length (second HUD row). */
  stripLen: number;
}

const LAND: Layout = {
  land: true, W: 1280, H: 720, cx: 640,
  padY: 600, padL: 130, padR: 1150, padRad: 84, padL2: 320, padR2Y: 420,
  meterY: 636, meterW: 340,
  hintY: 690, hintTouchW: 600, hintKeysW: 1180,
  keysBottom: 112, callW: 1160, stripLen: 520,
};

const PORT: Layout = {
  land: false, W: 720, H: 1280, cx: 360,
  padY: 1110, padL: 112, padR: 608, padRad: 84, padL2: 292, padR2Y: 920,
  meterY: 960, meterW: 300,
  hintY: 1240, hintTouchW: 670, hintKeysW: 670,
  keysBottom: 112, callW: 660, stripLen: 440,
};

export const L = (): Layout => (isLandscape() ? LAND : PORT);

/**
 * A y placed for the landscape frame (0–720) moved into the portrait frame: the band above the
 * athletes, which sit a little below the middle of the taller screen.
 */
export function ly(y: number): number {
  return isLandscape() ? y : Math.round(y * 1.5);
}

/**
 * A big word's y: the landscape y as is; in portrait the same order of lines moved into the band
 * under the TO BEAT chips (which reach about y 430 at the right), so a call never covers them.
 */
export function cy(y: number): number {
  return isLandscape() ? y : Math.round(470 + (y - 150) * 0.8);
}

/**
 * The portrait camera keeps the landscape framing with a wider vertical field: its horizontal
 * field then matches what the landscape view shows across the middle. `f` is the landscape field
 * in degrees.
 */
export function viewFov(f: number): number {
  if (isLandscape()) return f;
  const k = 1.5;
  const half = Math.atan(Math.tan((f * Math.PI) / 360) * k);
  return (half * 360) / Math.PI;
}
