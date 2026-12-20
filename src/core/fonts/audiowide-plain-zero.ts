// Audiowide with a plain zero: the game's Audiowide text draws 0 without the face's slash (which
// reads as "Ø" in a score of 0). One extra face of the Audiowide family limited to U+0030, a
// Modified Version under the SIL OFL ("Ayvago Plain Zero", tools/build-audiowide-zero-font.py).
// Import it right after '@core/fonts/audiowide' in a game that wants it (Crater Colony, Air Hockey, Star Squadron, Hex Merge):
//   import { AUDIOWIDE } from '@core/fonts/audiowide';
//   import '@core/fonts/audiowide-plain-zero';
import './audiowide';
import './display/audiowide-plain-zero.css';
