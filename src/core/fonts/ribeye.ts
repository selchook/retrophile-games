// Ribeye: a bold, inky storybook face with bulging strokes, for menu themes (src/core/menu-theme.ts;
// Firefly Isle). SIL OFL 1.1, bundled from @fontsource/ribeye (latin + latin-ext, covers Turkish).
// Import it from the game that uses it, so no other game downloads it:
//   import { RIBEYE } from '@core/fonts/ribeye';
import './display/ribeye.css';

export const RIBEYE = 'Ribeye';

/** The files behind it, for tools that embed the face (scripts/gen-store-assets.mjs). */
export const RIBEYE_FILES = ['ribeye-latin-400-normal.woff2', 'ribeye-latin-ext-400-normal.woff2'];
