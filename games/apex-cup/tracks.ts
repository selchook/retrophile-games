// Apex Cup: the twelve circuits, three cups of four, rising in complexity. Each is a turtle plan
// of Racing Kit pieces (track.ts: buildTrack); the dev check (checkTrack) proves every join.
import type { TrackDef } from './track';

export const TRACKS: TrackDef[] = [
  // ---------------- Bronze Cup: loops, kickers, the first sand
  {
    id: 'meadow', seed: 11, theme: 'park',
    name: { en: 'Meadow Loop', tr: 'Çayır Turu' },
    plan: 'S START S $ S S S S R2 S n S R2 S S S $ S S S S S R2 S S R2',
  },
  {
    id: 'harbor', seed: 23, theme: 'park',
    name: { en: 'Harbour Hook', tr: 'Liman Kancası' },
    plan: 'S START $ S S S R2s S S S R S S L S n S S R2s S $ S S R2 S S S S S S S R2',
  },
  {
    id: 'kicker', seed: 37, theme: 'park',
    name: { en: 'Kicker Park', tr: 'Rampa Parkı' },
    plan: 'S START S J S S R2 S S K+ S R2 J S S n S $ S S R2s S $ S S S S R2',
  },
  {
    id: 'dunes', seed: 41, theme: 'desert',
    name: { en: 'Dune Dash', tr: 'Kum Tepesi' },
    plan: 'S START $ S S R3s S n S R3s S K+ S $ S R2s S S S R2',
  },
  // ---------------- Silver Cup: bridges, crossovers, water jumps
  {
    id: 'figure8', seed: 53, theme: 'park',
    name: { en: 'Figure Eight', tr: 'Sekiz Pisti' },
    plan: 'S START X S S R2 C- $ S R2 C+ R2 S n S S X S S S L2 C+ S $ S L2 C+ S L2 S S',
  },
  {
    id: 'riverjump', seed: 61, theme: 'autumn',
    name: { en: 'River Leap', tr: 'Nehir Atlayışı' },
    plan: 'S START $ S U W D S R2s S S S R2 S n S S J S $ S S S S S R2s S S S R2',
  },
  {
    id: 'overpass', seed: 71, theme: 'autumn',
    name: { en: 'Overpass', tr: 'Üst Geçit' },
    plan: 'S START U B BM B D S R2 S $ S R2 S S S R2 S S S S S n S S L2 S S $ S S S S L2 S S L2 S',
  },
  {
    id: 'canyon', seed: 83, theme: 'desert',
    name: { en: 'Canyon Split', tr: 'Kanyon Ayrımı' },
    plan: 'S START S F{ $ S S S | J S n S } S R2s S S S R2s S S K- S S S K+ S $ S S R2s S S S R2s',
  },
  // ---------------- Gold Cup: everything together
  {
    id: 'autumn8', seed: 97, theme: 'autumn',
    name: { en: 'Maple Eight', tr: 'Akçaağaç Sekizi' },
    plan: 'S START X S R3 C- S R C+ S R2 $ S S S X C- S L2 J C- S L S n S S L2 S',
  },
  {
    id: 'mesa', seed: 103, theme: 'desert',
    name: { en: 'Mesa Run', tr: 'Mesa Koşusu' },
    plan: 'S START F{ S J S | $ S S S } S R2s U W D S R2s S S K- S n S S K+ S S R2s C+ S $ S C- R2s',
  },
  {
    id: 'stadium', seed: 113, theme: 'park',
    name: { en: 'Stadium Twist', tr: 'Stat Kıvrımı' },
    plan: 'S START U B BM B D S R S R3s S S R S $ S S S S n S S L2 J S K- S K+ L S S S L2 S',
  },
  {
    id: 'grandprix', seed: 127, theme: 'autumn',
    name: { en: 'Apex Grand Prix', tr: 'Apex Grand Prix' },
    plan: 'S START X S S R2 C- F{ $ S S | J S } R2 C+ R2s S S n S S S S S S X U W D L2s C+ S S L2 C+ S $ S S L2 S S',
  },
];

/** The three cups: four tracks each, the prize money and the points multiplier. */
export const CUPS = [
  { id: 'bronze', name: { en: 'Bronze Cup', tr: 'Bronz Kupa' }, color: 0xc8823c, mult: 1 },
  { id: 'silver', name: { en: 'Silver Cup', tr: 'Gümüş Kupa' }, color: 0xb9c3cf, mult: 2 },
  { id: 'gold', name: { en: 'Gold Cup', tr: 'Altın Kupa' }, color: 0xf5c33a, mult: 3 },
] as const;
export const RACES_PER_CUP = 4;
