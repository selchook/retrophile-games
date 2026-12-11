// Apex Cup: every word the game shows, in Turkish and English.
import { getLang, t } from '@core';

export const STRINGS = {
  tr: {
    kh_steer: 'Direksiyon', kh_gas: 'Gaz', kh_brake: 'Fren / geri', kh_nitro: 'Nitro', kh_hop: 'Zıpla (yay)', kh_recover: 'Piste dön',
    raceOf: '{cup} · YARIŞ {n}/{m}', lapOf: 'TUR {n}/{m}', finalLap: 'SON TUR!', wrongWay: 'TERS YÖN!', finish: 'BİTİŞ!',
    posOf: '{p}/{n}', you: 'SEN',
    results: 'YARIŞ SONUCU', colTime: 'SÜRE', colPrize: 'ÖDÜL', colPts: 'PUAN', dnf: '—',
    cont: 'DEVAM', retryRace: 'TEKRAR YARIŞ', coinsLine: 'Toplanan para', earnedLine: 'Kazanç',
    entryLost: 'Bir giriş hakkı gitti! İlk 3\'e girmelisin', lastEntry: 'Son giriş hakkın kaldı!', outNote: 'Giriş hakkın kalmadı',
    garage: 'GARAJ', bank: 'PARA',
    engine: 'MOTOR', tyres: 'LASTİK', turbo: 'TURBO', body: 'GÖVDE',
    engineInfo: 'Daha yüksek son hız ve daha güçlü hızlanma.', tyresInfo: 'Daha iyi yol tutuş, keskin dönüş. Yeni lastik takılır.',
    turboInfo: 'Nitro daha güçlü yanar ve depoya bir kutu daha sığar.', bodyInfo: 'Daha ağır gövde: rakipleri iter, kendisi zor itilir.',
    tyresNew: 'YENİ LASTİK', nitroBuy: 'NİTRO', hopBuy: 'YAY',
    wearLine: 'Aşınma %{n}', stockLine: '{n}/{m}', maxed: 'TAM', nextRace: 'YARIŞA ÇIK', nextTrack: 'Sıradaki: {name}',
    garageHint: 'Oklarla seç · Enter ile al',
    standings: '{cup} SIRALAMASI', trophy1: 'ALTIN KUPA SENİN!', trophy2: 'GÜMÜŞ DERECE', trophy3: 'BRONZ DERECE', trophy4: 'KUPA YOK',
    cupBonus: 'Kupa bonusu', nextCup: 'Sırada: {cup}',
    champion: 'ŞAMPİYON!', champDone: 'ŞAMPİYONA TAMAM!', outOfEntries: 'GİRİŞ HAKKI BİTTİ',
    countReady: 'HAZIR', bigLanding: 'SERT İNİŞ!', splash: 'SUYA DÜŞTÜN!', back: 'PİSTE DÖNDÜN',
    nitroPick: '+1 NİTRO', hopPick: '+1 YAY', lapRecord: 'TUR REKORU!',
    hintSteer: 'Yön', hintPedals: 'Sağda gaz, fren, nitro ve zıplama yayı',
    onlineRace: 'ÇEVRİMİÇİ YARIŞ', onlineSub: 'Eşit arabalar · {laps} tur', aheadOf: '{name} önde', behind: '{name} arkada',
    youWinRace: 'RAKİBİNİ GEÇTİN!', youLoseRace: 'RAKİBİN ÖNDE BİTİRDİ',
  },
  en: {
    kh_steer: 'Steer', kh_gas: 'Gas', kh_brake: 'Brake / reverse', kh_nitro: 'Nitro', kh_hop: 'Hop (spring)', kh_recover: 'Back on track',
    raceOf: '{cup} · RACE {n}/{m}', lapOf: 'LAP {n}/{m}', finalLap: 'FINAL LAP!', wrongWay: 'WRONG WAY!', finish: 'FINISH!',
    posOf: '{p}/{n}', you: 'YOU',
    results: 'RACE RESULT', colTime: 'TIME', colPrize: 'PRIZE', colPts: 'PTS', dnf: '—',
    cont: 'CONTINUE', retryRace: 'RACE AGAIN', coinsLine: 'Cash collected', earnedLine: 'Earned',
    entryLost: 'You lost an entry! Finish in the top 3', lastEntry: 'Your last entry is left!', outNote: 'No entries left',
    garage: 'GARAGE', bank: 'CASH',
    engine: 'ENGINE', tyres: 'TYRES', turbo: 'TURBO', body: 'BODY',
    engineInfo: 'Higher top speed and stronger acceleration.', tyresInfo: 'More grip, sharper turns. Fits fresh tyres.',
    turboInfo: 'Nitro burns stronger and the tank holds one more can.', bodyInfo: 'A heavier body: pushes rivals, hard to push.',
    tyresNew: 'NEW TYRES', nitroBuy: 'NITRO', hopBuy: 'SPRING',
    wearLine: 'Wear {n}%', stockLine: '{n}/{m}', maxed: 'MAX', nextRace: 'GO RACE', nextTrack: 'Next: {name}',
    garageHint: 'Arrows to choose · Enter to buy',
    standings: '{cup} STANDINGS', trophy1: 'THE CUP IS YOURS!', trophy2: 'SILVER FINISH', trophy3: 'BRONZE FINISH', trophy4: 'NO TROPHY',
    cupBonus: 'Cup bonus', nextCup: 'Next: {cup}',
    champion: 'CHAMPION!', champDone: 'CHAMPIONSHIP DONE!', outOfEntries: 'OUT OF ENTRIES',
    countReady: 'READY', bigLanding: 'HARD LANDING!', splash: 'SPLASH!', back: 'BACK ON TRACK',
    nitroPick: '+1 NITRO', hopPick: '+1 SPRING', lapRecord: 'LAP RECORD!',
    hintSteer: 'Steer', hintPedals: 'Gas, brake, nitro and the spring hop on the right',
    onlineRace: 'ONLINE RACE', onlineSub: 'Equal cars · {laps} laps', aheadOf: '{name} ahead', behind: '{name} behind',
    youWinRace: 'YOU BEAT YOUR RIVAL!', youLoseRace: 'YOUR RIVAL FINISHED AHEAD',
  },
};

/** 1st, 2nd … / 1., 2. … */
export function ordinal(n: number): string {
  if (getLang() === 'tr') return `${n}.`;
  return `${n}${['st', 'nd', 'rd'][n - 1] ?? 'th'}`;
}

/** Money: $1,250 (both languages use the dollar sign and a comma for thousands in this game). */
export function money(n: number): string {
  return '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Race clock: 1:05.3 */
export function clock(sec: number): string {
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

export { t };
