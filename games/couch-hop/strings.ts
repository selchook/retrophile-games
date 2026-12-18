// Couch Hop: every word the game shows, in Turkish and English.
type Pair = [tr: string, en: string];

const S: Record<string, Pair> = {
  // homes and rooms
  h_flat: ['Küçük Daire', 'The Flat'],
  h_house: ['Aile Evi', 'Family House'],
  h_villa: ['Villa', 'The Villa'],
  r1: ['Yatak Odası', 'Bedroom'],
  r2: ['Oturma Odası', 'Living Room'],
  r3: ['Mutfak', 'Kitchen'],
  r4: ['Koridor', 'Hallway'],
  r5: ['Çocuk Odası', "Kids' Room"],
  r6: ['Çalışma Odası', 'Study'],
  r7: ['Çamaşır Odası', 'Laundry Room'],
  r8: ['Aile Salonu', 'Family Room'],
  r9: ['Misafir Odası', 'Guest Suite'],
  r10: ['Kütüphane', 'Library'],
  r11: ['Büyük Salon', 'Grand Salon'],
  r12: ['Giriş Holü', 'Grand Hall'],
  roomN: ['{n}. Oda', 'Room {n}'],
  // play
  goalHint: ['Yere basmadan kapıya ulaş!', 'Reach the door without touching the floor!'],
  hotFeet: ['SICAK SICAK!', 'HOT FEET!'],
  lastHeart: ['Son can!', 'Last heart!'],
  heartBack: ['+1 can', '+1 heart'],
  allTeddies: ['Üç ayıcık da tamam!', 'All three teddies!'],
  roomClear: ['ODA TAMAM!', 'ROOM CLEAR!'],
  // first time a piece shows up
  l_bed: ['Yataklar trambolin! Konarken zıplamayı basılı tut, daha yükseğe uç.', 'Beds are trampolines! Hold jump as you land to fly higher.'],
  l_soft: ['Kanepeler yumuşak: seni hafifçe geri sektirir.', 'Sofas are soft: they bounce you back a little.'],
  l_rug: ['Halılar sıcak zeminde güvenli adalardır.', 'Rugs are safe islands on the hot floor.'],
  l_crumble: ['Karton kutular konduktan az sonra çöker: durma, zıpla!', 'Cardboard boxes give way soon after you land: keep hopping!'],
  l_mover: ['Puf ileri geri kayıyor: üstüne bin!', 'The ottoman slides to and fro: ride it!'],
  l_pillow: ['Yerdeki yastıklar yumuşak ve güvenli inişlerdir.', 'Pillows on the floor are soft, safe landings.'],
  l_chair: ['Tekerlekli sandalyeler seni taşır.', 'Rolling desk chairs carry you along.'],
  l_basket: ['Çamaşır sepetleri odada kayar: zıplamanı iyi ayarla.', 'Laundry baskets slide across the room: time your jump.'],
  // the room-clear card
  clearTitle: ['ODA TAMAM!', 'ROOM CLEAR!'],
  cTime: ['Süre {n}  (hedef {p})', 'Time {n}  (par {p})'],
  cTeddies: ['Ayıcıklar +{n}', 'Teddies +{n}'],
  cCookies: ['Kurabiyeler +{n}', 'Cookies +{n}'],
  cRoom: ['Oda +{n}', 'Room +{n}'],
  cSpeed: ['Süre bonusu +{n}', 'Time bonus +{n}'],
  cCool: ['Yere basmadın +{n}', 'No hot feet +{n}'],
  cScore: ['Oda puanı', 'Room score'],
  cCounted: ['Bu odadan tura eklenen: +{n}', 'Added to the run: +{n}'],
  cBest: ['YENİ REKOR', 'NEW BEST'],
  replay: ['TEKRAR', 'REPLAY'],
  nextRoom: ['SONRAKİ ODA', 'NEXT ROOM'],
  celebrate: ['KUTLA!', 'CELEBRATE!'],
  // the home map
  mapTitle: ['EV HARİTASI', 'HOME MAP'],
  mRun: ['Tur puanı', 'Run score'],
  mPar: ['Hedef süre {n} sn', 'Par {n} s'],
  mBest: ['En iyi {n}', 'Best {n}'],
  mNew: ['YENİ', 'NEW'],
  goBtn: ['HADİ!', 'HOP IN!'],
  mLocked: ['Önce önceki odayı bitir', 'Clear the room before it first'],
  mDone: ['Bu tur bitti', 'Done this run'],
  // saved run
  runSaved: ['KAYITLI OYUN', 'SAVED RUN'],
  runSavedNote: ['{score} puanla {n}. odadasın', 'Room {n} with {score} points'],
  continueRun: ['DEVAM ET', 'CONTINUE'],
  newRun: ['YENİ OYUN', 'NEW RUN'],
  // results
  loseHearts: ['CANLAR BİTTİ', 'OUT OF HEARTS'],
  winAll: ['TÜM EVLER TAMAM!', 'ALL HOMES CLEARED!'],
  // keys
  kh_move: ['Koş', 'Run'],
  kh_jump: ['Zıpla (basılı tut: daha yüksek)', 'Jump (hold: higher)'],
};

export const STRINGS = {
  tr: Object.fromEntries(Object.entries(S).map(([k, v]) => [k, v[0]])),
  en: Object.fromEntries(Object.entries(S).map(([k, v]) => [k, v[1]])),
};
