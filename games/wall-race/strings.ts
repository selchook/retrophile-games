// Every string Wall Race shows, in Turkish and English (the core's own strings: you, yourTurn,
// theirTurn, youWin, youLose, draw, opponent ...).
export const STRINGS = {
  tr: {
    // the menu's player switch
    playersTitle: 'OYUNCU SAYISI', players2: '2 OYUNCU', players4: '4 OYUNCU', bots1: '1 bota karşı', bots3: '3 bota karşı',
    // turns
    cpuThinking: '{name} düşünüyor…', turnOf: 'Sıra: {name}', yourTurnShort: 'Sıra sende',
    hintPawn: 'Piyonunu yürüt ya da bir duvar koy', hintWall: 'Bir oluk seç, sonra duvarı yerleştir',
    hintWallTouch: 'Oluğa dokun, tekrar dokunup döndür, sonra yerleştir', hintPawnTouch: 'Parlayan kareye dokun ya da duvar düğmesine bas',
    noMoves: 'Hamle yok: pas', passed: '{name} pas geçti',
    // walls
    whyOverlap: 'Başka bir duvarın üstüne biner', whyCross: 'Başka bir duvarı keser', whyBlock: 'Birinin yolunu tamamen kapatır',
    whyNone: 'Duvarın kalmadı', whyBounds: 'Tahtanın dışında',
    wallsLeft: '{n} duvar', niceWall: 'Güzel duvar! +{n}', jump: 'Atla!',
    // undo and the path hint
    undone: 'Geri alındı', undoPenalty: 'Geri alma: −{n}', pathOn: 'En kısa yol açık', pathOff: 'En kısa yol kapalı',
    // the round
    startHint: 'Karşı kenara ilk varan kazanır!', startHint4: 'Kendi rengindeki kenara ilk varan kazanır!',
    reached: '{name} hedefe ulaştı!', loseTitle: 'Bu sefer {name} kazandı', moveLimit: 'Hamle sınırı doldu',
    bonusWin: 'Kazanma +{n}', bonusWalls: 'Kalan duvar +{n}', bonusSpeed: 'Hız +{n}', progress: '+{n}',
    you: 'SEN',
    // the keys (desktop)
    kh_cursor: 'Seç', kh_confirm: 'Onayla', kh_mode: 'Duvar / piyon', kh_rotate: 'Duvarı döndür', kh_undo: 'Geri al', kh_path: 'En kısa yol',
  },
  en: {
    playersTitle: 'PLAYERS', players2: '2 PLAYERS', players4: '4 PLAYERS', bots1: 'against 1 bot', bots3: 'against 3 bots',
    cpuThinking: '{name} is thinking…', turnOf: "{name}'s turn", yourTurnShort: 'Your turn',
    hintPawn: 'Move your pawn or place a wall', hintWall: 'Pick a groove, then place the wall',
    hintWallTouch: 'Tap a groove, tap again to turn it, then place it', hintPawnTouch: 'Tap a glowing square or the wall button',
    noMoves: 'No move: pass', passed: '{name} passes',
    whyOverlap: 'Overlaps another wall', whyCross: 'Crosses another wall', whyBlock: "Would block someone's path",
    whyNone: 'No walls left', whyBounds: 'Off the board',
    wallsLeft: '{n} walls', niceWall: 'Nice wall! +{n}', jump: 'Jump!',
    undone: 'Undone', undoPenalty: 'Undo: −{n}', pathOn: 'Shortest path on', pathOff: 'Shortest path off',
    startHint: 'First to the far side wins!', startHint4: 'First to the edge in your colour wins!',
    reached: '{name} reached the goal!', loseTitle: '{name} won this time', moveLimit: 'Move limit reached',
    bonusWin: 'Win +{n}', bonusWalls: 'Walls left +{n}', bonusSpeed: 'Speed +{n}', progress: '+{n}',
    you: 'YOU',
    kh_cursor: 'Choose', kh_confirm: 'Confirm', kh_mode: 'Wall / pawn', kh_rotate: 'Turn wall', kh_undo: 'Undo', kh_path: 'Shortest path',
  },
};

/** The computer players' names (the same in both languages). */
export const CPU_NAMES = ['Ada', 'Leo', 'Mila'];
