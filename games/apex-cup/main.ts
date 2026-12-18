import { launch, loadAudio, touchScreen, isLandscape, loadQuickChat, type GameMeta } from '@core';
import { World3D, THREE } from '@core/three';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { STRINGS } from './strings';
import { loadKit, carParts, carMaterial } from './kit';
import { chosenVehicle, type CarModel } from './vehicles';
import { APEX_THEME } from './theme';
import { APEX_INTRO } from './intro';
import { GarageScene, garageOption } from './garage-menu';

/** A turntable for the menu: asphalt with a red and white kerb round its rim. */
function turntable(radius: number): THREE.Mesh {
  const top = new THREE.CylinderGeometry(radius, radius, 0.3, 32).toNonIndexed();
  const pos = top.getAttribute('position') as THREE.BufferAttribute;
  const cols: number[] = [];
  const asphalt = new THREE.Color(0x3a3f47), red = new THREE.Color(0xe23b2e), white = new THREE.Color(0xf4f4f2);
  for (let i = 0; i < pos.count; i += 3) {
    // a side face (its normal is horizontal) gets the kerb colours by its angle
    const y0 = pos.getY(i), y1 = pos.getY(i + 1), y2 = pos.getY(i + 2);
    const side = !(y0 === y1 && y1 === y2);
    const a = Math.atan2(pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2), pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2));
    const k = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 16) % 2;
    const c = side ? (k ? red : white) : asphalt;
    for (let j = 0; j < 3; j++) c.toArray(cols, (i + j) * 3);
  }
  top.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  top.computeVertexNormals();
  const m = new THREE.Mesh(top, new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.receiveShadow = true;
  return m;
}

/** A Car Kit vehicle as one group (its body and wheels). */
function menuCar(name: CarModel, mat: THREE.Material): THREE.Group {
  const cp = carParts(name);
  const g = new THREE.Group();
  const body = new THREE.Mesh(cp.body, mat);
  body.castShadow = true;
  g.add(body);
  for (const w of cp.wheels) {
    const m = new THREE.Mesh(w.geo, mat);
    m.position.copy(w.pos);
    m.castShadow = true;
    g.add(m);
  }
  return g;
}

launch({
  meta: meta as GameMeta,
  background: '#1b2230',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    loadKit(l);
    loadQuickChat(l);
    const J = 'oga/junkala-sfx/';
    loadAudio(l, 'engine', J + 'movement/vehicles/sfx-vehicle-carloop1');
    loadAudio(l, 'beep', J + 'general-sounds/simple-bleeps/sfx-sounds-blip2');
    loadAudio(l, 'go', J + 'general-sounds/positive-sounds/sfx-sounds-powerup2');
    loadAudio(l, 'nitro', J + 'movement/portals-and-transitions/sfx-movement-portal3');
    loadAudio(l, 'bump', J + 'general-sounds/impacts/sfx-sounds-impact3');
    loadAudio(l, 'wall', J + 'general-sounds/simple-damage-sounds/sfx-damage-hit3');
    loadAudio(l, 'jump', J + 'movement/jumping-and-landing/sfx-movement-jump9');
    loadAudio(l, 'land', J + 'movement/jumping-and-landing/sfx-movement-jump12-landing');
    loadAudio(l, 'splash', J + 'explosions/shortest/sfx-exp-shortest-soft2');
    loadAudio(l, 'coin', J + 'general-sounds/coins/sfx-coin-single2');
    loadAudio(l, 'pick', J + 'general-sounds/positive-sounds/sfx-sounds-powerup4');
    loadAudio(l, 'lap', J + 'general-sounds/weird-sounds/sfx-sound-bling');
    loadAudio(l, 'finish', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'lose', J + 'general-sounds/negative-sounds/sfx-sounds-negative1');
    loadAudio(l, 'buy', J + 'general-sounds/coins/sfx-coin-cluster3');
    loadAudio(l, 'nope', J + 'general-sounds/negative-sounds/sfx-sounds-error2');
    loadAudio(l, 'move', J + 'general-sounds/menu-sounds/sfx-menu-move2');
    loadAudio(l, 'skid', J + 'movement/vehicles/sfx-vehicle-breaks');
  },
  menuDecor(scene) {
    // two vehicles turning on kerb-ringed turntables, either side of the menu (landscape) or,
    // smaller, either side of PLAY (portrait, where the logo fills the width): the player's own
    // (the open-wheel race car until another is bought and picked in the garage) and the red racer
    // (or the race car beside it)
    const land = isLandscape();
    const world = new World3D(scene, { background: null, shadows: true, fov: 34 });
    world.addLights({ ambient: 1.7, intensity: 2.3, extent: 16, dir: [-0.4, 1, 0.6] });
    const mat = carMaterial();
    const stages: THREE.Group[] = [];
    const mine = chosenVehicle().model;
    const pair: CarModel[] = [mine, mine === 'sedan-sports' ? 'race' : 'sedan-sports'];
    pair.forEach((name, i) => {
      const stage = new THREE.Group();
      const disc = turntable(2.6);
      disc.position.y = -0.15;
      const car = menuCar(name, mat);
      car.scale.setScalar(2.4);
      car.rotation.y = i ? 0.7 : -0.7;
      stage.add(disc, car);
      const x = land ? (touchScreen(scene) ? 12.6 : 11.6) : 3.7;
      if (!land) stage.scale.setScalar(0.32);
      stage.position.set(i ? x : -x, land ? -0.8 : 0.78, 0);
      world.scene.add(stage);
      stages.push(stage);
    });
    world.camera.position.set(0, 6, 27);
    world.camera.lookAt(0, 0.5, 0);
    world.onFrame = (dt) => {
      stages[0].rotation.y += dt * 0.55;
      stages[1].rotation.y -= dt * 0.55;
      const tt = performance.now() / 700;
      const y0 = land ? -0.8 : 0.78;
      stages[0].position.y = y0 + Math.sin(tt) * 0.06;
      stages[1].position.y = y0 + Math.sin(tt + 1.5) * 0.06;
    };
  },
  difficulty: true,
  // the GARAGE button (vehicles and upgrades, the wallet) on every device, and the shared
  // STEERING switch on touch screens (garage-menu.ts)
  menuOption: garageOption,
  // RT / LT are the pedals; B or RB held drifts (Shift); Y puts the car back on the track
  gamepad: { rt: 'ArrowUp', lt: 'ArrowDown', b: 'ShiftLeft', rb: 'ShiftLeft', y: 'KeyR' },
  // red and white kerbs, chequered flags and livery buttons; a race car in a laurel behind the logo (theme.ts)
  menuTheme: APEX_THEME,
  // its own boot intro (intro.ts): the start lights, a grid launch and the logo; the core adds the Ayvago lockup
  intro: APEX_INTRO,
  // desktop key help (pause strip, the menu's how-to, the first keys at the start)
  keyHelp: [
    { keys: ['A D', 'Left Right'], label: 'kh_steer' },
    { keys: ['W', 'Up'], label: 'kh_gas' },
    { keys: ['S', 'Down'], label: 'kh_brake' },
    { keys: ['Space', 'Z'], label: 'kh_nitro' },
    { keys: ['Shift'], label: 'kh_drift' },
    { keys: ['R'], label: 'kh_recover' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene, GarageScene],
  strings: STRINGS,
});
