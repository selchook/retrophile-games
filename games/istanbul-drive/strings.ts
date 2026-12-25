// Istanbul Drive: every word the game shows, Turkish and English.
import type { Strings } from '@core';

/** Who calls for a car: first names of the neighbourhood. */
export const WHO = ['Defne', 'Kerem', 'Nilgün', 'Orhan', 'Zeynep', 'Can', 'Meltem', 'Levent', 'Ayça', 'Tuncay', 'Feride', 'Cem', 'Selin', 'Haluk', 'Pınar', 'Ege', 'Nurten', 'Barış', 'İpek', 'Rıza', 'Ceren', 'Yavuz', 'Sibel', 'Arda'];

/** The display face sets its words close together: capitals get two spaces. */
export const STRINGS: Strings = {
  tr: {
    best: 'EN  İYİ', newBest: 'YENİ  REKOR!',
    kh_gas: 'Gaz', kh_brake: 'Fren / geri', kh_steer: 'Direksiyon', kh_hand: 'El freni', kh_cam: 'Kamera', kh_look: 'Arkaya bak', kh_map: 'Harita', kh_horn: 'Korna', kh_fix: 'Yola dön', kh_foot: 'İn / bin', kh_run: 'Koş',
    outFast: 'Önce dur', outRoom: 'Kapıyı açacak yer yok', inFar: 'Araba {n} m uzakta', getIn: 'Arabaya bin', getOut: 'Arabadan in',
    // garage
    gTitle: 'Garaj', gStart: 'Güne Başla', gFree: 'Serbest Sürüş', gBuy: 'Satın Al', gNeed: '{n} ₺ daha gerek', gOwned: 'Senin', gGoal: 'Bugünkü hedef: {n} ₺', gHow: 'Yolcu ve paket taşı, tempo turu at, güzel manzarada poz ver. Gece yarısına kadar hedefe ulaş.',
    rank0: 'Acemi', rank1: 'Kalfa', rank2: 'Usta', rank3: 'Efsane', wallet: 'Cüzdan',
    st_speed: 'Hız', st_pull: 'Kalkış', st_grip: 'Yol tutuş', st_soft: 'Konfor', st_land: 'Arazi', paint: 'Renk',
    c_leylak: 'Yaylı, hafif, dört vitesli bir yetmişler klasiği. Tempo turlarını sever.', c_poyraz: 'Turbo motor, arkadan itiş, sekiz vites. Her işte iyi, trafikte çevik.', c_mehtap: 'On iki silindirli uzun bir limuzin. Yolcular ona çok daha fazla öder.', c_lodos: 'Dizel, dört çeker, büyük bagaj. Paket işlerinin en iyisi.', c_kackar: 'Şasili, dört çeker bir arazi aracı. Kumda ve çimde rahat, fotoğrafta gözde.',
    yr: '{n} model',
    // free drive
    fTitle: 'Serbest Sürüş', fHow: 'Hedef yok, ücret yok: şehir senin. Haritadan bir yer seç, yol tarifi seni götürsün.', fWhen: 'Saat', fSky: 'Hava', h0: 'Sabah', h1: 'Öğle', h2: 'Gün batımı', h3: 'Gece', dry: 'Açık', wet: 'Yağmur', fGo: 'Yola Çık',
    // jobs
    k_ride: 'Yolcu', k_parcel: 'Paket', k_rally: 'Tempo Turu', k_photo: 'Fotoğraf', jSeek: 'Yakındaki iş', jNone: 'Yeni iş bekleniyor', jStops: '{n} teslimat', jHow_ride: 'Yumuşak sür', jHow_parcel: 'Sarsma, geç kalma', jHow_rally: '{n} km/sa ile git', jHow_photo: 'En iyi ışık: gün batımı', jStop: 'Dur ve bekle', jHere: 'Burada dur', jKm: '{n} km', jM: '{n} m',
    jTake_ride: '{who}, {to} yolcusu', to: 'Hedef', care_ride: 'Keyif', care_parcel: 'Paket', late: 'Geç', early: 'Erken', onTime: 'Tam vaktinde', gate: 'Geçiş', free: 'Serbest', shopHere: 'Oto Servis', shopFix: 'Onarım: {n} ₺', shopOk: 'Araban sapasağlam',
    // the way
    n_left: 'Sola dön', n_right: 'Sağa dön', n_round: 'Geri dön', n_ahead: 'Düz git', n_arrive: 'Hedef', side: 'Ara sokak', shore: 'Sahil yolu',
    // toasts
    fine_red: 'Kırmızı ışık', fine_wrong: 'Ters yön', fine_fast: 'Hız: {kmh}, sınır {limit}', fine_street: 'Devrilen eşya', fine_people: 'Yayalar kaçıştı', fine_crash: 'Çarpma', fixed: 'Onarıldı', whole: 'Araban sapasağlam', tow: 'Çekici: servise götürüldün', goalHit: 'Hedefe ulaştın!', goalMore: 'Gece yarısına kadar kazanmaya devam et', stopOk: 'Teslim edildi', tip: 'Bahşiş {n} ₺', streak: '{n} iyi iş üst üste', wrongWay: 'TERS YÖN', edge: 'Harita burada bitiyor', turned: 'Yola döndün', camNote: 'Hız kamerası', dayOver: 'Gece yarısı: gün bitti',
    done5: 'Kusursuz!', done4: 'Çok iyi', done3: 'Fena değil', done2: 'Daha iyi olabilirdi', done1: 'Berbat',
    // passengers and customers
    w_take_ride_0: 'Merhaba! {to}, lütfen.', w_take_ride_1: 'Selam! {to} gidelim mi?', w_take_ride_2: 'İyi günler. {to}, acelem yok.', w_take_parcel_0: 'Bu paket kırılır, dikkat!', w_take_parcel_1: 'Vaktinde yetişsin, lütfen.', w_take_rally_0: 'Acele yok: her geçişten tam vaktinde geç.', w_take_photo_0: 'Çok güzel... Gülümse!',
    w_hard_0: 'Biraz yavaş, lütfen!', w_hard_1: 'Midem kalktı...', w_hard_2: 'Virajlar kaçmıyor!', w_knock_0: 'Eyvah, ne oldu?', w_knock_1: 'Aman dikkat!', w_knock_2: 'Kemerim iyi ki takılı.', w_calm_0: 'Ne güzel sürüyorsun.', w_calm_1: 'Bu yol bu saatte bir başka.', w_calm_2: 'Çınarlara bak, ne güzel.', w_late: 'Paket nerede kaldı?', w_broken: 'Paketten kötü bir ses geldi...', w_pk_knock: 'Paket sarsıldı!',
    // map
    mTitle: 'Harita', mBy: '© OpenStreetMap katkıda bulunanlar', mPick: 'Bir yer seç', mGo: 'Yol Tarifi', mStop: 'Tarifi Kapat', mLeft: '{n} km', mMe: 'Bana dön',
    // the day's end
    eDay: '{n}. Gün', eJobs: 'İşler', eStars: 'Ortalama', eIn: 'Kazanç', eOut: 'Cezalar ve onarım', eNet: 'Günün neti', eGoal: 'Hedef', eWallet: 'Cüzdanda', eOk: 'Tamam', eRank: 'Yeni rütbe: {name}', endWin: 'HEDEF  TAMAM', endLose: 'GÜN  BİTTİ', endRank: 'RÜTBE  ATLADIN',
    // hints
    h_seek: 'Renkli ışık sütunları iş demek. Birine sür ve içinde dur.', h_nav: 'Mavi tabela sıradaki dönüşü, kırmızı çizgi yolu gösterir.', h_rules: 'Kırmızı ışık, ters yön ve hız kamerası ceza yazar.', h_map: 'Haritada bir yere dokun: yol tarifi seni götürür.', h_shop: 'Araban hasarlı. İngiliz anahtarlı servise uğra.',
  },
  en: {
    newBest: 'NEW  BEST!',
    kh_gas: 'Gas', kh_brake: 'Brake / reverse', kh_steer: 'Steer', kh_hand: 'Handbrake', kh_cam: 'Camera', kh_look: 'Look back', kh_map: 'Map', kh_horn: 'Horn', kh_fix: 'Back on the road', kh_foot: 'Get out / in', kh_run: 'Run',
    outFast: 'Stop first', outRoom: 'No room to open the door', inFar: 'The car is {n} m away', getIn: 'Get in the car', getOut: 'Get out of the car',
    gTitle: 'Garage', gStart: 'Start the Day', gFree: 'Free Drive', gBuy: 'Buy', gNeed: '₺{n} more needed', gOwned: 'Yours', gGoal: 'Today’s goal: ₺{n}', gHow: 'Drive passengers and parcels, keep the pace on a regularity run, pose where the view is good. Reach the goal by midnight.',
    rank0: 'Rookie', rank1: 'Regular', rank2: 'Expert', rank3: 'Legend', wallet: 'Wallet',
    st_speed: 'Speed', st_pull: 'Pull', st_grip: 'Grip', st_soft: 'Comfort', st_land: 'Off-road', paint: 'Colour',
    c_leylak: 'A light, springy four-speed classic of the seventies. Loves regularity runs.', c_poyraz: 'Turbo engine, rear-wheel drive, eight gears. Good at every job, quick in traffic.', c_mehtap: 'A long limousine with twelve cylinders. Passengers pay far more for it.', c_lodos: 'Diesel, four-wheel drive, a big boot. The best there is for parcels.', c_kackar: 'A four-wheel-drive off-roader on a frame. At home on sand and grass, a favourite in photos.',
    yr: '{n} model',
    fTitle: 'Free Drive', fHow: 'No goal, no pay: the city is yours. Pick a place on the map and the directions take you there.', fWhen: 'Time', fSky: 'Weather', h0: 'Morning', h1: 'Noon', h2: 'Sunset', h3: 'Night', dry: 'Clear', wet: 'Rain', fGo: 'Set Off',
    k_ride: 'Passenger', k_parcel: 'Parcel', k_rally: 'Regularity Run', k_photo: 'Photo', jSeek: 'Nearest job', jNone: 'Waiting for a job', jStops: '{n} drops', jHow_ride: 'Drive smoothly', jHow_parcel: 'No bumps, no delay', jHow_rally: 'Hold {n} km/h', jHow_photo: 'Best light: sunset', jStop: 'Stop and wait', jHere: 'Stop here', jKm: '{n} km', jM: '{n} m',
    jTake_ride: '{who}, to {to}', to: 'To', care_ride: 'Mood', care_parcel: 'Parcel', late: 'Late', early: 'Early', onTime: 'Right on time', gate: 'Gate', free: 'Free', shopHere: 'Car Workshop', shopFix: 'Repair: ₺{n}', shopOk: 'Your car is in good shape',
    n_left: 'Turn left', n_right: 'Turn right', n_round: 'Turn round', n_ahead: 'Go straight', n_arrive: 'Destination', side: 'Side street', shore: 'Coast road',
    fine_red: 'Red light', fine_wrong: 'Wrong way', fine_fast: 'Speed: {kmh}, limit {limit}', fine_street: 'Street damage', fine_people: 'People had to jump', fine_crash: 'Crash', fixed: 'Repaired', whole: 'Your car is in good shape', tow: 'Towed to the workshop', goalHit: 'Goal reached!', goalMore: 'Keep earning until midnight', stopOk: 'Delivered', tip: 'Tip ₺{n}', streak: '{n} good jobs in a row', wrongWay: 'WRONG WAY', edge: 'The map ends here', turned: 'Back on the road', camNote: 'Speed camera', dayOver: 'Midnight: the day is over',
    done5: 'Perfect!', done4: 'Very good', done3: 'Not bad', done2: 'Could be better', done1: 'Awful',
    w_take_ride_0: 'Hello! {to}, please.', w_take_ride_1: 'Hi! Shall we go? {to}.', w_take_ride_2: 'Good day. {to}, no hurry.', w_take_parcel_0: 'Careful, it breaks easily!', w_take_parcel_1: 'It has to be there in time, please.', w_take_rally_0: 'No rush: pass every gate right on time.', w_take_photo_0: 'Beautiful... Smile!',
    w_hard_0: 'A little slower, please!', w_hard_1: 'My stomach...', w_hard_2: 'The corners won’t run away!', w_knock_0: 'Oh no, what happened?', w_knock_1: 'Watch out!', w_knock_2: 'Good thing I’m belted in.', w_calm_0: 'You drive so nicely.', w_calm_1: 'This road is special at this hour.', w_calm_2: 'Look at those plane trees.', w_late: 'Where is my parcel?', w_broken: 'That did not sound good in there...', w_pk_knock: 'The parcel took a knock!',
    mTitle: 'Map', mBy: '© OpenStreetMap contributors', mPick: 'Pick a place', mGo: 'Directions', mStop: 'End Directions', mLeft: '{n} km', mMe: 'Back to me',
    eDay: 'Day {n}', eJobs: 'Jobs', eStars: 'Average', eIn: 'Earned', eOut: 'Fines and repairs', eNet: 'Net for the day', eGoal: 'Goal', eWallet: 'In the wallet', eOk: 'OK', eRank: 'New rank: {name}', endWin: 'GOAL  REACHED', endLose: 'DAY  OVER', endRank: 'RANK  UP',
    h_seek: 'The coloured columns of light are jobs. Drive into one and stop.', h_nav: 'The blue sign shows the next turn, the red line the way.', h_rules: 'Red lights, wrong-way driving and speed cameras cost money.', h_map: 'Tap a place on the map: the directions take you there.', h_shop: 'Your car is damaged. Visit a workshop, marked with a spanner.',
  },
};
