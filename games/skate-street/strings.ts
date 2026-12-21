// Skate Street: every word the game shows, in Turkish and English. Trick names stay as skaters say
// them in both languages (kickflip, ollie, grind), the rest is Turkish proper.
type Pair = [tr: string, en: string];

const S: Record<string, Pair> = {
  // the courses and districts
  c1: ['Meydan Açılışı', 'Plaza Opener'],
  c2: ['İskele Esintisi', 'Boardwalk Breeze'],
  c3: ['Okul Bahçesi', 'Schoolyard Session'],
  c4: ['Meydan Telaşı', 'Plaza Rush'],
  c5: ['Yük Sahası', 'Freight Yard'],
  c6: ['Gün Batımı İskelesi', 'Sunset Pier'],
  c7: ['Fabrika Hattı', 'Factory Line'],
  c8: ['Gece Yarısı Caddesi', 'Midnight Mile'],
  courseN: ['PARKUR {n}', 'COURSE {n}'],
  d_plaza: ['MEYDAN', 'PLAZA'],
  d_boardwalk: ['SAHİL', 'BOARDWALK'],
  d_schoolyard: ['OKUL BAHÇESİ', 'SCHOOLYARD'],
  d_yard: ['YÜK SAHASI', 'FREIGHT YARD'],
  d_night: ['GECE CADDESİ', 'NIGHT STREET'],
  endlessName: ['Sonsuz Sokak', 'Endless Street'],
  // tricks
  t_kickflip: ['Kickflip', 'Kickflip'],
  t_heelflip: ['Heelflip', 'Heelflip'],
  t_shoveit: ['Shove-it', 'Shove-it'],
  t_treflip: ['360 Flip', '360 Flip'],
  t_indy: ['Indy Grab', 'Indy Grab'],
  t_melon: ['Melon Grab', 'Melon Grab'],
  t_tailgrab: ['Tail Grab', 'Tail Grab'],
  t_fiftyfifty: ['50-50 Grind', '50-50 Grind'],
  t_smith: ['Smith Grind', 'Smith Grind'],
  t_boardslide: ['Boardslide', 'Boardslide'],
  t_benchgrind: ['Bank Grind', 'Bench Grind'],
  t_manual: ['Manuel', 'Manual'],
  t_bigair: ['Büyük Uçuş', 'Big Air'],
  t_ollie: ['Ollie', 'Ollie'],
  // play banners and calls
  go: ['BAŞLA!', 'GO!'],
  ready: ['HAZIR', 'READY'],
  finishLine: ['BİTİŞ!', 'FINISH!'],
  bail: ['DÜŞTÜN!', 'BAIL!'],
  bailFlip: ['ÇEVİRME YARIM KALDI!', 'LANDED MID-FLIP!'],
  comboLost: ['KOMBO GİTTİ', 'COMBO LOST'],
  lastBoard: ['SON KAYKAY!', 'LAST BOARD!'],
  pop: ['POP!', 'POP!'],
  sketchy: ['KIL PAYI!', 'SKETCHY!'],
  pr1: ['GÜZEL!', 'NICE!'],
  pr2: ['HARİKA!', 'SWEET!'],
  pr3: ['MÜTHİŞ!', 'SICK!'],
  pr4: ['ÇILGIN!', 'INSANE!'],
  pr5: ['EFSANE!', 'LEGENDARY!'],
  passBy: ['GEÇTİN!', 'PASSED!'],
  newDistrict: ['YENİ SEMT', 'NEW DISTRICT'],
  speedUp: ['HIZ ARTIYOR', 'SPEED UP'],
  revived: ['YENİ KAYKAY!', 'FRESH BOARD!'],
  // HUD captions
  hComboCap: ['KOMBO', 'COMBO'],
  hStickers: ['ÇIKARTMA', 'STICKERS'],
  hCourse: ['PARKUR', 'COURSE'],
  hDistance: ['MESAFE', 'DISTANCE'],
  // the first-run coach
  coachTitle: ['KAYKAY OKULU', 'SKATE SCHOOL'],
  co_lane_T: ['Şerit değiştir', 'Change lanes'],
  co_lane_k: ['←/→ ya da A/D ile şerit değiştir. Çıkartmaları topla!', '←/→ or A/D switch lanes. Grab the stickers!'],
  co_lane_t: ['Çubuğu sola ya da sağa it, şerit değiştir. Çıkartmaları topla!', 'Flick the stick left or right to switch lanes. Grab the stickers!'],
  co_ollie_T: ['Ollie', 'Ollie'],
  co_ollie_k: ['Boşluk, ↑ ya da W ile zıpla: paletlerin üstünden ollie at!', 'Space, ↑ or W jumps: ollie over the pallets!'],
  co_ollie_t: ['Zıplama tuşuna bas (ya da çubuğu yukarı it): paletlerin üstünden ollie at!', 'Tap the jump button (or flick the stick up): ollie over the pallets!'],
  co_grind_T: ['Grind', 'Grind'],
  co_grind_k: ['Rayın önünde ollie at ve üstüne in: kayarken her metre puan getirir.', 'Ollie in front of the rail and come down on it: every metre you slide scores.'],
  co_grind_t: ['Rayın önünde zıpla ve üstüne in: kayarken her metre puan getirir.', 'Jump in front of the rail and come down on it: every metre you slide scores.'],
  co_trick_T: ['Hava hareketleri', 'Air tricks'],
  co_trick_k: ['Rampadan uç! Havada J ya da X kaykayı çevirir, K basılıyken kaykayı tutarsın. Yere inmeden bitir!', 'Fly off the ramp! In the air J or X flips the board, hold K to grab it. Finish before you land!'],
  co_trick_t: ['Rampadan uç! Havada yıldız tuşu kaykayı çevirir, el tuşu basılıyken kaykayı tutarsın. Yere inmeden bitir!', 'Fly off the ramp! In the air the star button flips the board, hold the hand button to grab it. Finish before you land!'],
  co_manual_T: ['Manuel', 'Manual'],
  co_manual_k: ['Yerde ↓ ya da S basılıyken manuel yaparsın: kombo bir sonraki parçaya kadar sürer.', 'Hold ↓ or S on the ground to manual: the combo lives on to the next piece.'],
  co_manual_t: ['Yerde manuel tuşu basılıyken tek tekerde gidersin: kombo bir sonraki parçaya kadar sürer.', 'Hold the manual button on the ground: the combo lives on to the next piece.'],
  coachDone: ['Tamamdır! Farklı hareketler kombo çarpanını büyütür.', 'You got it! Different tricks raise the combo multiplier.'],
  skip: ['GEÇ', 'SKIP'],
  // the street map
  mapTitle: ['SOKAKLAR', 'THE STREETS'],
  tabTour: ['TUR', 'TOUR'],
  tabEndless: ['SONSUZ', 'ENDLESS'],
  ride: ['SÜR', 'RIDE'],
  mBest: ['En iyi {n}', 'Best {n}'],
  mStars: ['{n} yıldız', '{n} stars'],
  mStickers: ['{n} çıkartma', '{n} stickers'],
  mRun: ['Bu turda {n} puan', 'This run: {n} points'],
  mWin: ['Turu kazanmak için 1. parkurdan başla', 'Start on course 1 to win the tour'],
  mFrom: ['Tur buradan 8. parkura kadar sürer', 'A run from here goes on to course 8'],
  mReplay: ['Tekrar sürersen yalnızca rekorunu geçen puan eklenir', 'A replay adds only what beats your run best'],
  locked: ['Önce bir önceki parkuru bitir', 'Finish the course before it first'],
  lockedRun: ['Bu turda sıradaki parkur bu değil', 'Not the next course of this run'],
  enTitle: ['SONSUZ SOKAK', 'ENDLESS STREET'],
  enBody: ['Semtler birbirini izler, hız durmadan artar. Bitiş çizgisi yok: kaykayların bitince biter.', 'The districts roll on and the speed keeps rising. There is no finish line: it ends when your boards run out.'],
  enBest: ['En iyi skor {n}', 'Best score {n}'],
  enFar: ['En uzun yol {n} m', 'Longest ride {n} m'],
  // the course-clear card
  clearTitle: ['PARKUR TAMAM!', 'COURSE CLEAR!'],
  star1: ['Bitiş', 'Finish'],
  starAt: ['{n}+', '{n}+'],
  cTricks: ['Hareket puanı {n}', 'Trick points {n}'],
  cStickers: ['Çıkartmalar {n}', 'Stickers {n}'],
  cCombo: ['En iyi kombo {n}', 'Best combo {n}'],
  cBonus: ['Bitiş bonusu {n}', 'Finish bonus {n}'],
  cScore: ['Parkur skoru', 'Course score'],
  cRun: ['Tur toplamı {n}', 'Run total {n}'],
  cNew: ['YENİ REKOR', 'NEW BEST'],
  next: ['SONRAKİ', 'NEXT'],
  map: ['HARİTA', 'MAP'],
  finishTour: ['TURU BİTİR', 'FINISH TOUR'],
  cWinNote: ['8 parkurun hepsi tek turda!', 'All 8 courses in one run!'],
  cBankNote: ['Son parkur bitti: skor kaydedilir', 'Last course done: the score is kept'],
  // result headings
  winTour: ['SOKAKLAR SENİN!', 'THE STREETS ARE YOURS!'],
  tourDone: ['TUR TAMAM', 'TOUR COMPLETE'],
  outOfBoards: ['KAYKAY KALMADI', 'OUT OF BOARDS'],
  roadEnd: ['YOLUN SONU', 'END OF THE ROAD'],
  // key help
  kh_lane: ['Şerit değiştir', 'Change lanes'],
  kh_ollie: ['Ollie (zıpla)', 'Ollie (jump)'],
  kh_flip: ['Çevirme hareketi', 'Flip trick'],
  kh_grab: ['Kaykayı tut (basılı)', 'Grab (hold)'],
  kh_manual: ['Manuel (basılı)', 'Manual (hold)'],
};

/**
 * Words painted in the display face. Bangers draws every letter as a capital, so its lowercase i
 * comes out as a dotless I: the Turkish is upper-cased the Turkish way first (i → İ, ı → I), the
 * {placeholders} left as they are. The trick names stay as skaters write them (English letters).
 */
const DISPLAY = /^(c\d|endlessName|co_(lane|trick|manual)_T$|locked|lockedRun|cTricks|cStickers|cCombo|cBonus|pr\d)/;
const trUpper = (v: string): string => v.split(/(\{\w+\})/).map((part) => (part.startsWith('{') ? part : part.toLocaleUpperCase('tr-TR'))).join('');

export const STRINGS = {
  tr: Object.fromEntries(Object.entries(S).map(([k, v]) => [k, DISPLAY.test(k) ? trUpper(v[0]) : v[0]])),
  en: Object.fromEntries(Object.entries(S).map(([k, v]) => [k, v[1]])),
};

/** Every trick's string key. */
export const trickKey = (id: string): string => 't_' + id;
