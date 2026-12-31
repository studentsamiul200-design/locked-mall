import { LockedMallGame } from './game.js';

const $ = (id) => document.getElementById(id);

const titleScreen = $('title-screen');
const hud = $('hud');
const rotateOverlay = $('rotate-overlay');
const devicePanel = $('device-panel');
const mapPanel = $('map-panel');
const invPanel = $('inv-panel');
const pausePanel = $('pause-panel');
const endPanel = $('end-panel');
const mapCanvas = $('map-canvas');

const btnPlay = $('btn-play');
const btnContinue = $('btn-continue');

const modals = {
  device: devicePanel,
  map: mapPanel,
  inv: invPanel,
  pause: pausePanel,
};

let openModal = null;

function closeAllModals() {
  Object.values(modals).forEach((m) => m.classList.add('hidden'));
  openModal = null;
}

function toggleModal(name) {
  if (game.state !== 'playing' && game.state !== 'paused') return;
  if (openModal === name) {
    closeAllModals();
    game.state = 'playing';
    return;
  }
  closeAllModals();
  openModal = name;
  modals[name].classList.remove('hidden');
  if (name === 'pause') game.state = 'paused';
  if (name === 'map') game.renderMap(mapCanvas);
}

const ui = {
  toggleModal,
  setPrompt(text) {
    const el = $('prompt');
    if (text) {
      el.textContent = text;
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  },
  showToast(text) {
    const el = $('toast');
    if (text) {
      el.textContent = text;
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  },
  updateHUD(s) {
    $('bar-hp').style.width = `${s.hp}%`;
    $('bar-food').style.width = `${s.food}%`;
    $('bar-water').style.width = `${s.water}%`;
    $('bar-bat').style.width = `${s.bat}%`;
    $('zone-tag').textContent = s.zone;
    $('key-count').textContent = s.keys;
    $('lock-count').textContent = `${s.locks}/50`;

    // Inventory values
    $('inv-keys').textContent = s.keys;
    $('inv-food').textContent = s.invFood;
    $('inv-water').textContent = s.invWater;
    $('inv-battery').textContent = s.invBattery;

    // Handheld device values
    $('dev-time').textContent = s.timeStr;
    $('dev-cycle').textContent = s.isDay ? 'DAY' : 'NIGHT';
    $('dev-day').textContent = s.dayCount;
    const pwr = $('dev-power');
    pwr.textContent = s.powerOn ? 'ONLINE' : 'OUTAGE';
    pwr.className = s.powerOn ? 'pwr-on' : 'pwr-off';
    $('dev-timer-label').textContent = s.powerOn ? 'NEXT OUTAGE IN' : 'POWER RETURNS IN';
    $('dev-timer').textContent = s.powerTimerStr;
    $('dev-bat').textContent = `${Math.round(s.bat)}%`;
    $('dev-locks').textContent = `${s.locks}/50`;

    if (openModal === 'map') game.renderMap(mapCanvas);
  },
  showEnd(kind, reason, statsHtml) {
    closeAllModals();
    hud.classList.add('hidden');
    $('end-title').textContent = kind === 'win' ? 'ESCAPED!' : 'GAME OVER';
    $('end-reason').textContent = reason;
    $('end-stats').innerHTML = statsHtml;
    endPanel.classList.remove('hidden');
  },
};

const game = new LockedMallGame($('game-canvas'), ui);
game.loadAssets();

if (game.hasSave()) {
  btnContinue.classList.remove('hidden');
}

function enterGame() {
  titleScreen.classList.add('hidden');
  endPanel.classList.add('hidden');
  hud.classList.remove('hidden');
  closeAllModals();
}

btnPlay.addEventListener('click', () => {
  game.startNewGame();
  enterGame();
});

btnContinue.addEventListener('click', () => {
  if (game.loadSavedGame()) enterGame();
});

$('btn-device').addEventListener('click', () => toggleModal('device'));
$('btn-map').addEventListener('click', () => toggleModal('map'));
$('btn-pause').addEventListener('click', () => toggleModal('pause'));

$('close-device').addEventListener('click', () => toggleModal('device'));
$('close-map').addEventListener('click', () => toggleModal('map'));
$('close-inv').addEventListener('click', () => toggleModal('inv'));

$('use-food').addEventListener('click', () => game.useItem('food'));
$('use-water').addEventListener('click', () => game.useItem('water'));
$('use-battery').addEventListener('click', () => game.useItem('battery'));

$('btn-resume').addEventListener('click', () => toggleModal('pause'));
$('btn-save').addEventListener('click', () => game.saveGame(false));
$('btn-restart').addEventListener('click', () => {
  game.startNewGame();
  enterGame();
});
$('btn-end-restart').addEventListener('click', () => {
  game.startNewGame();
  enterGame();
});

// Quality selector buttons (title + pause)
document.querySelectorAll('.q-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const q = btn.dataset.q;
    game.applyQuality(q);
    document.querySelectorAll('.q-btn').forEach((b) => b.classList.toggle('active', b.dataset.q === q));
  });
});

// Portrait warning on mobile
function checkOrientation() {
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  const isPortrait = window.innerHeight > window.innerWidth;
  rotateOverlay.classList.toggle('hidden', !(isTouch && isPortrait));
}
window.addEventListener('resize', checkOrientation);
window.addEventListener('orientationchange', checkOrientation);
checkOrientation();
