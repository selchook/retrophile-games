// Console errors that are not the game's fault, for the harnesses that embed games in a
// cross-origin frame like ayvago.com (platform, mp, table, referee):
//   [vite]                          the dev server's own messages
//   focus-without-user-activation   recent Chromium (seen on 158 and 159) logs a permissions policy
//                                   violation when Phaser calls window.focus() in the frame before
//                                   the player has touched it; the call is refused, nothing breaks
// Tests that open a game as the top-level page (smoke-test, gamepad-test, finale) never see the
// second one, so they keep their own stricter filter.
export const EMBED_NOISE = /\[vite\]|focus-without-user-activation/;
