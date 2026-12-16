// Apex Cup: every word the game shows, in Turkish and English.
import { getLang, t } from '@core';

export const STRINGS = {
  tr: {
    kh_steer: 'Direksiyon', kh_gas: 'Gaz', kh_brake: 'Fren / geri', kh_nitro: 'Nitro', kh_drift: 'Drift (basılı tut)', kh_recover: 'Piste dön',
    raceOf: '{cup} · YARIŞ {n}/{m}', lapOf: 'TUR {n}/{m}', finalLap: 'SON TUR!', wrongWay: 'TERS YÖN!', finish: 'BİTİŞ!',
    posOf: '{p}/{n}', you: 'SEN',
    results: 'YARIŞ SONUCU', colTime: 'SÜRE', colPrize: 'ÖDÜL', colPts: 'PUAN', dnf: '—',
    cont: 'DEVAM', retryRace: 'TEKRAR YARIŞ', coinsLine: 'Toplanan para', earnedLine: 'Kazanç',
    entryLost: 'Bir giriş hakkı gitti! İlk 3\'e girmelisin', lastEntry: 'Son giriş hakkın kaldı!', outNote: 'Giriş hakkın kalmadı',
    garage: 'GARAJ', bank: 'PARA',
    engine: 'MOTOR', tyres: 'LASTİK', turbo: 'TURBO', body: 'GÖVDE',
    engineInfo: 'Her seviyede son hız %2,7, hızlanma %3 artar.', tyresInfo: 'Her seviyede tutuş %4 artar, dönüş keskinleşir.',
    turboInfo: 'Her seviyede nitro güçlenir, kutu yeri artar (en çok 7).', bodyInfo: 'Her seviyede %10 ağırlaşır, rakipleri daha sert iter.',
    tyresNew: 'YENİ LASTİK', nitroBuy: 'NİTRO',
    wearLine: 'Aşınma %{n}', stockLine: '{n}/{m}', maxed: 'TAM', nextRace: 'YARIŞA ÇIK', nextTrack: 'Sıradaki: {name}',
    garageHint: 'Oklarla seç · Enter ile al', garageHintMenu: 'Oklarla seç · Enter ile al ya da seç · Esc ile çık',
    standings: '{cup} SIRALAMASI', trophy1: 'KUPA SENİN!', trophy2: 'GÜMÜŞ DERECE', trophy3: 'BRONZ DERECE', trophy4: 'KUPA YOK',
    cupBonus: 'Kupa bonusu', nextCup: 'Sırada: {cup}',
    champion: 'ŞAMPİYON!', champDone: 'ŞAMPİYONA TAMAM!', outOfEntries: 'GİRİŞ HAKKI BİTTİ',
    countReady: 'HAZIR', bigLanding: 'SERT İNİŞ!', splash: 'SUYA DÜŞTÜN!', back: 'PİSTE DÖNDÜN',
    nitroPick: '+1 NİTRO', driftCall: 'DRİFT!', lapRecord: 'TUR REKORU!',
    hintSteer: 'Yön', hintPedals: 'Sağda gaz, fren, nitro ve drift: drifti virajda basılı tut, bırakınca hızlanırsın',
    onlineRace: 'ÇEVRİMİÇİ YARIŞ', onlineSub: 'Eşit arabalar · {laps} tur', aheadOf: '{name} önde', behind: '{name} arkada',
    noMoney: 'PARA YETMİYOR',
    vehSub: 'Araçlar yalnızca görünüştür, hepsi aynı sürer: farkı geliştirmeler yaratır', pick: 'SEÇ', picked: 'SEÇİLİ', done: 'TAMAM',
    veh_open: 'YARIŞ ARABASI', veh_racer: 'KIRMIZI YARIŞÇI', veh_future: 'GELECEK', veh_tractor: 'TRAKTÖR', veh_firetruck: 'İTFAİYE',
  },
  en: {
    kh_steer: 'Steer', kh_gas: 'Gas', kh_brake: 'Brake / reverse', kh_nitro: 'Nitro', kh_drift: 'Drift (hold)', kh_recover: 'Back on track',
    raceOf: '{cup} · RACE {n}/{m}', lapOf: 'LAP {n}/{m}', finalLap: 'FINAL LAP!', wrongWay: 'WRONG WAY!', finish: 'FINISH!',
    posOf: '{p}/{n}', you: 'YOU',
    results: 'RACE RESULT', colTime: 'TIME', colPrize: 'PRIZE', colPts: 'PTS', dnf: '—',
    cont: 'CONTINUE', retryRace: 'RACE AGAIN', coinsLine: 'Cash collected', earnedLine: 'Earned',
    entryLost: 'You lost an entry! Finish in the top 3', lastEntry: 'Your last entry is left!', outNote: 'No entries left',
    garage: 'GARAGE', bank: 'CASH',
    engine: 'ENGINE', tyres: 'TYRES', turbo: 'TURBO', body: 'BODY',
    engineInfo: 'Each level: +2.7% top speed, +3% acceleration.', tyresInfo: 'Each level: +4% grip, sharper turns, new tyres.',
    turboInfo: 'Each level: stronger nitro, room for more cans (up to 7).', bodyInfo: 'Each level: +10% weight to shove rivals.',
    tyresNew: 'NEW TYRES', nitroBuy: 'NITRO',
    wearLine: 'Wear {n}%', stockLine: '{n}/{m}', maxed: 'MAX', nextRace: 'GO RACE', nextTrack: 'Next: {name}',
    garageHint: 'Arrows to choose · Enter to buy', garageHintMenu: 'Arrows to choose · Enter to buy or pick · Esc to leave',
    standings: '{cup} STANDINGS', trophy1: 'THE CUP IS YOURS!', trophy2: 'SILVER FINISH', trophy3: 'BRONZE FINISH', trophy4: 'NO TROPHY',
    cupBonus: 'Cup bonus', nextCup: 'Next: {cup}',
    champion: 'CHAMPION!', champDone: 'CHAMPIONSHIP DONE!', outOfEntries: 'OUT OF ENTRIES',
    countReady: 'READY', bigLanding: 'HARD LANDING!', splash: 'SPLASH!', back: 'BACK ON TRACK',
    nitroPick: '+1 NITRO', driftCall: 'DRIFT!', lapRecord: 'LAP RECORD!',
    hintSteer: 'Steer', hintPedals: 'Gas, brake, nitro and drift on the right: hold DRIFT through a bend, let go for a burst',
    onlineRace: 'ONLINE RACE', onlineSub: 'Equal cars · {laps} laps', aheadOf: '{name} ahead', behind: '{name} behind',
    noMoney: 'NOT ENOUGH CASH',
    vehSub: 'Vehicles are a look only and all drive the same: your upgrades make the difference', pick: 'SELECT', picked: 'CHOSEN', done: 'DONE',
    veh_open: 'OPEN-WHEELER', veh_racer: 'RED RACER', veh_future: 'FUTURE', veh_tractor: 'TRACTOR', veh_firetruck: 'FIRE TRUCK',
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
