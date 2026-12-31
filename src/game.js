import * as THREE from 'three';
import { createTextures } from './textures.js';
import { SoundEngine } from './audio.js';
import { InputController } from './controls.js';
import {
  preloadModels,
  spawnModel,
  makeKeyMesh,
  makeFoodMesh,
  makeWaterMesh,
  makeBatteryMesh,
  makeChargerMesh,
  makeMannequinMesh,
  makeFlashlightViewModel,
} from './models.js';
import {
  WORLD_BOUNDS,
  WALL_HEIGHT,
  ZONES,
  WALLS,
  SHUTTERS,
  MAIN_GATE,
  CHARGERS,
  FURNITURE,
  KEY_SPAWNS,
  SUPPLY_SPAWNS,
} from './mallData.js';

const SAVE_KEY = 'locked_mall_save_v1';
const GAME_DAY_SECONDS = 720; // 1 game day = 12 real minutes
const PLAYER_RADIUS = 0.42;
const EYE_HEIGHT = 1.65;

const MODEL_NAMES = [
  'bench', 'box_closed', 'box_open', 'chair', 'column', 'counter',
  'desk', 'fridge', 'mirror', 'monitor', 'plant', 'plant_dead',
  'shelf_metal', 'shelf_tall', 'sink', 'sofa', 'stairs', 'table_rect',
  'table_round', 'toilet', 'tp_stack', 'trashcan', 'trashcan_large', 'tv_old',
];

const MAP_GRID_COLS = 39; // 2m per cell across 78m
const MAP_GRID_ROWS = 31; // 2m per cell across 62m

export class LockedMallGame {
  constructor(canvas, uiCallbacks) {
    this.canvas = canvas;
    this.ui = uiCallbacks;
    this.quality = 'medium';
    this.sound = new SoundEngine();

    this.state = 'title'; // title | playing | paused | gameover | win
    this.yaw = Math.PI; // facing North (-Z) into the Atrium
    this.pitch = 0;
    this.playerPos = new THREE.Vector3(0, EYE_HEIGHT, 6.5);
    this.bobTime = 0;
    this.currentZone = 'ATRIUM';

    // Survival & progression
    this.health = 100;
    this.hunger = 100;
    this.thirst = 100;
    this.battery = 100;
    this.torchOn = true;
    this.invKeys = 0;
    this.invFood = 1;
    this.invWater = 1;
    this.invBattery = 0;
    this.locksOpened = 0;
    this.collectedKeys = new Set();
    this.collectedSupplies = new Set();
    this.discoveredChargers = new Set();
    this.visited = new Uint8Array(MAP_GRID_COLS * MAP_GRID_ROWS);

    // Day/night & power
    this.gameTime = 0.34 * GAME_DAY_SECONDS; // Start around 08:10 AM
    this.daysSurvived = 1;
    this.powerOn = true;
    this.powerTimer = 95; // seconds until next cut
    this.flickerTimer = 0;
    this.autoSaveTimer = 0;
    this.toastTimer = 0;
    this.activeTarget = null;
    this.chargingActive = false;

    // Scene references
    this.zoneGroups = new Map();
    this.keyMeshes = [];
    this.supplyMeshes = [];
    this.chargerEntries = [];
    this.padlockInst = null;
    this.tubeInst = null;
    this.tubeMat = null;
    this.ready = false;

    this.initRenderer();
    this.initScene();
    this.input = new InputController(
      () => this.handleInteract(),
      () => this.toggleTorch(),
      () => {},
      () => this.ui.toggleModal('inv'),
      () => this.sound.unlock()
    );

    this.lastTime = performance.now();
    this.animate = this.animate.bind(this);
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.applyQuality(this.quality);
    window.addEventListener('resize', () => this.onResize());
    this.onResize();
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    if (this.camera) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
  }

  applyQuality(q) {
    this.quality = q;
    const maxPR = q === 'low' ? 1.0 : q === 'medium' ? 1.25 : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPR));
    if (this.scene && this.scene.fog) {
      this.scene.fog.density = q === 'low' ? 0.048 : q === 'medium' ? 0.038 : 0.032;
    }
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070709);
    this.scene.fog = new THREE.FogExp2(0x070709, 0.038);

    this.camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 75);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Light 1 (cheap hemisphere fill, simulates dim daylight/mall ambient)
    this.hemi = new THREE.HemisphereLight(0x8c93a0, 0x262420, 0.55);
    this.scene.add(this.hemi);

    // Dynamic Light #1: Flashlight SpotLight
    this.torch = new THREE.SpotLight(0xfff0cc, 5.2, 26, Math.PI / 5.4, 0.55, 1.35);
    this.torch.position.set(0.18, -0.14, 0.05);
    this.torchTarget = new THREE.Object3D();
    this.torchTarget.position.set(0, -0.05, -8);
    this.camera.add(this.torch);
    this.camera.add(this.torchTarget);
    this.torch.target = this.torchTarget;

    // Subtle handheld flashlight viewmodel
    this.flashlightVM = makeFlashlightViewModel();
    this.flashlightVM.position.set(0.24, -0.22, -0.35);
    this.camera.add(this.flashlightVM);

    // Dynamic Light #2: Reusable local emergency/charger glow
    this.accentLight = new THREE.PointLight(0x52d88c, 0, 9, 1.8);
    this.scene.add(this.accentLight);

    this.textures = createTextures(this.quality);
    this.buildArchitecture();
    this.buildMainGate();
    this.buildLitterAndTubes();
    this.buildChargers();
    this.buildCobwebs();
    this.buildPickups();
  }

  async loadAssets() {
    await preloadModels(MODEL_NAMES);
    this.populateFurniture();
    this.ready = true;
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(this.animate);
  }

  getZoneGroup(zoneId) {
    if (!this.zoneGroups.has(zoneId)) {
      const g = new THREE.Group();
      this.zoneGroups.set(zoneId, g);
      this.scene.add(g);
    }
    return this.zoneGroups.get(zoneId);
  }

  buildArchitecture() {
    const wallMat = new THREE.MeshStandardMaterial({
      map: this.textures.wallTex,
      roughness: 0.95,
      metalness: 0.04,
    });
    const ceilMat = new THREE.MeshStandardMaterial({
      map: this.textures.ceilTex,
      roughness: 0.96,
      metalness: 0.02,
    });
    const shutterMat = new THREE.MeshStandardMaterial({
      map: this.textures.shutterTex,
      roughness: 0.72,
      metalness: 0.45,
    });

    // Floors & Ceilings per zone
    for (const z of ZONES) {
      const w = z.x2 - z.x1;
      const d = z.z2 - z.z1;
      const cx = (z.x1 + z.x2) / 2;
      const cz = (z.z1 + z.z2) / 2;

      const fTex = (z.type === 'bath' ? this.textures.bathTex : this.textures.floorTex).clone();
      fTex.needsUpdate = true;
      fTex.repeat.set(Math.max(1, w / 4), Math.max(1, d / 4));
      const fMat = new THREE.MeshStandardMaterial({ map: fTex, roughness: 0.88, metalness: 0.05 });

      const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), fMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(cx, 0, cz);
      this.scene.add(floor);

      const cGeo = new THREE.PlaneGeometry(w, d);
      const ceil = new THREE.Mesh(cGeo, ceilMat);
      ceil.rotation.x = Math.PI / 2;
      ceil.position.set(cx, z.ceil, cz);
      this.scene.add(ceil);
    }

    // Walls (merged simple boxes per segment)
    for (const w of WALLS) {
      const sx = Math.abs(w.x2 - w.x1);
      const sz = Math.abs(w.z2 - w.z1);
      const h = w.zone === 'atrium' ? 5.8 : WALL_HEIGHT;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), wallMat);
      mesh.position.set((w.x1 + w.x2) / 2, h / 2, (w.z1 + w.z2) / 2);
      this.scene.add(mesh);
    }

    // Broken rolling shutters along shop fronts
    for (const s of SHUTTERS) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, 0.14), shutterMat);
      mesh.position.set(s.x, s.y, s.z);
      mesh.rotation.y = s.rotY;
      this.scene.add(mesh);
    }

    // Subtle faded zone header signs (CanvasTexture)
    const signs = [
      { text: 'MAIN GATE — 50 LOCKS', x: 0, y: 4.5, z: 9.4, rotY: Math.PI },
      { text: 'FOOD COURT', x: 0, y: 3.7, z: -10.35, rotY: 0 },
      { text: 'WEST WING', x: -11.6, y: 3.6, z: 0, rotY: Math.PI / 2 },
      { text: 'EAST WING', x: 11.6, y: 3.6, z: 0, rotY: -Math.PI / 2 },
      { text: 'ELECTRONICS', x: -24, y: 3.4, z: -3.65, rotY: Math.PI },
      { text: 'FASHION', x: -24, y: 3.4, z: 3.65, rotY: 0 },
      { text: 'PHARMACY', x: 25, y: 3.4, z: -3.65, rotY: Math.PI },
      { text: 'TOILETS', x: 19.7, y: 3.4, z: 3.65, rotY: 0 },
      { text: 'SECURITY', x: 31.7, y: 3.4, z: 3.65, rotY: 0 },
    ];
    for (const sg of signs) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 64;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#1b1d1a';
      ctx.fillRect(0, 0, 256, 64);
      ctx.strokeStyle = '#575244';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, 252, 60);
      ctx.fillStyle = '#c2b99b';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sg.text, 128, 32);
      const tex = new THREE.CanvasTexture(c);
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 0.7),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      plane.position.set(sg.x, sg.y, sg.z);
      plane.rotation.y = sg.rotY;
      this.scene.add(plane);
    }
  }

  buildMainGate() {
    const g = new THREE.Group();
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x2f3134, metalness: 0.75, roughness: 0.55 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(MAIN_GATE.width + 0.6, 0.4, 0.3), metalMat);
    frame.position.set(MAIN_GATE.x, MAIN_GATE.height + 0.1, MAIN_GATE.z);
    g.add(frame);

    // Vertical bars
    for (let i = -8; i <= 8; i++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, MAIN_GATE.height, 6), metalMat);
      bar.position.set(MAIN_GATE.x + i * 0.38, MAIN_GATE.height / 2, MAIN_GATE.z);
      g.add(bar);
    }
    // Horizontal crossbars
    for (const cy of [1.0, 2.0, 3.0]) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(MAIN_GATE.width, 0.12, 0.16), metalMat);
      cross.position.set(MAIN_GATE.x, cy, MAIN_GATE.z);
      g.add(cross);
    }
    this.scene.add(g);

    // 50 padlocks rendered with a SINGLE InstancedMesh!
    const lockGeo = new THREE.BoxGeometry(0.22, 0.28, 0.12);
    const lockMat = new THREE.MeshStandardMaterial({ color: 0xc29842, metalness: 0.65, roughness: 0.38 });
    this.padlockInst = new THREE.InstancedMesh(lockGeo, lockMat, 50);
    this.padlockInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.padlockInst);
    this.updatePadlocks();
  }

  updatePadlocks() {
    if (!this.padlockInst) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 50; i++) {
      if (i < this.locksOpened) {
        dummy.scale.set(0, 0, 0);
      } else {
        const col = i % 10;
        const row = Math.floor(i / 10);
        dummy.position.set(
          MAIN_GATE.x - 2.35 + col * 0.52,
          0.95 + row * 0.55,
          MAIN_GATE.z - 0.18
        );
        dummy.rotation.set(0, 0, ((i * 17) % 7 - 3) * 0.04);
        dummy.scale.set(1, 1, 1);
      }
      dummy.updateMatrix();
      this.padlockInst.setMatrixAt(i, dummy.matrix);
    }
    this.padlockInst.instanceMatrix.needsUpdate = true;
  }

  buildLitterAndTubes() {
    // Instanced ceiling fluorescent tubes
    const tubePositions = [
      [0, 5.7, -4], [0, 5.7, 4], [-7, 5.7, 0], [7, 5.7, 0],
      [0, 4.5, -15],
      [-18, 4.5, 0], [-28, 4.5, 0],
      [18, 4.5, 0], [30, 4.5, 0],
      [-25, 4.3, -11], [-25, 4.3, 11],
      [25, 4.3, -11], [20, 3.8, 10], [32, 3.9, 10],
      [-8, 5.3, -29], [8, 5.3, -29], [0, 5.3, -24],
      [-9, 3.9, -43], [9, 4.1, -43], [-24, 4.1, -27], [23, 5.4, -27],
    ];
    this.tubeMat = new THREE.MeshBasicMaterial({ color: 0xdfe8df });
    this.tubeInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 0.08, 0.24), this.tubeMat, tubePositions.length);
    const dummy = new THREE.Object3D();
    tubePositions.forEach(([x, y, z], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      this.tubeInst.setMatrixAt(i, dummy.matrix);
    });
    this.tubeInst.instanceMatrix.needsUpdate = true;
    this.scene.add(this.tubeInst);

    // Instanced paper litter / debris scattered on floors
    const litterCount = 90;
    const litterMat = new THREE.MeshStandardMaterial({ color: 0x8e8674, roughness: 1.0, side: THREE.DoubleSide });
    const litterInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.32, 0.22), litterMat, litterCount);
    let seed = 42;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < litterCount; i++) {
      const z = ZONES[Math.floor(rnd() * ZONES.length)];
      dummy.position.set(
        z.x1 + 1 + rnd() * (z.x2 - z.x1 - 2),
        0.02,
        z.z1 + 1 + rnd() * (z.z2 - z.z1 - 2)
      );
      dummy.rotation.set(-Math.PI / 2, 0, rnd() * Math.PI * 2);
      dummy.scale.setScalar(0.6 + rnd() * 0.9);
      dummy.updateMatrix();
      litterInst.setMatrixAt(i, dummy.matrix);
    }
    litterInst.instanceMatrix.needsUpdate = true;
    this.scene.add(litterInst);
  }

  buildCobwebs() {
    const mat = new THREE.MeshBasicMaterial({
      map: this.textures.cobwebTex,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const corners = [
      { x: -11.6, y: 4.8, z: -9.6, ry: Math.PI / 4 },
      { x: 11.6, y: 4.8, z: -9.6, ry: -Math.PI / 4 },
      { x: -35.6, y: 3.9, z: -17.6, ry: Math.PI / 4 },
      { x: -35.6, y: 3.9, z: 17.6, ry: (3 * Math.PI) / 4 },
      { x: 15.6, y: 4.6, z: -37.6, ry: -Math.PI / 4 },
      { x: 25.6, y: 3.4, z: 15.6, ry: -Math.PI / 4 },
      { x: -15.6, y: 3.6, z: -47.6, ry: Math.PI / 4 },
      { x: 15.6, y: 3.6, z: -47.6, ry: -Math.PI / 4 },
    ];
    for (const c of corners) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), mat);
      m.position.set(c.x, c.y, c.z);
      m.rotation.y = c.ry;
      this.scene.add(m);
    }
  }

  buildChargers() {
    for (const ch of CHARGERS) {
      const mesh = makeChargerMesh();
      mesh.position.set(ch.x, 0, ch.z);
      mesh.rotation.y = ch.rotY;
      this.scene.add(mesh);
      this.chargerEntries.push({ ...ch, mesh, led: mesh.getObjectByName('charger-led') });
    }
  }

  buildPickups() {
    this.keyMeshes = KEY_SPAWNS.map((kp, i) => {
      const m = makeKeyMesh();
      m.position.set(kp.x, 0.55, kp.z);
      this.scene.add(m);
      return { id: i, x: kp.x, z: kp.z, mesh: m };
    });

    this.supplyMeshes = SUPPLY_SPAWNS.map((sp, i) => {
      const m = sp.type === 'food' ? makeFoodMesh() : sp.type === 'water' ? makeWaterMesh() : makeBatteryMesh();
      m.position.set(sp.x, 0.35, sp.z);
      this.scene.add(m);
      return { id: i, type: sp.type, x: sp.x, z: sp.z, mesh: m };
    });
  }

  populateFurniture() {
    for (const item of FURNITURE) {
      const group = this.getZoneGroup(item.zId);
      if (item.m === 'mannequin') {
        const man = makeMannequinMesh();
        man.position.set(item.x, item.y ?? 0, item.z);
        man.rotation.y = item.rotY ?? 0;
        group.add(man);
      } else {
        const obj = spawnModel(item.m, item.h, {
          x: item.x,
          y: item.y ?? 0,
          z: item.z,
          rotY: item.rotY ?? 0,
        });
        group.add(obj);
      }
    }
  }

  startNewGame() {
    this.sound.unlock();
    this.playerPos.set(0, EYE_HEIGHT, 6.5);
    this.yaw = Math.PI;
    this.pitch = 0;
    this.health = 100;
    this.hunger = 100;
    this.thirst = 100;
    this.battery = 100;
    this.torchOn = true;
    this.invKeys = 0;
    this.invFood = 1;
    this.invWater = 1;
    this.invBattery = 0;
    this.locksOpened = 0;
    this.collectedKeys.clear();
    this.collectedSupplies.clear();
    this.discoveredChargers.clear();
    this.visited.fill(0);
    this.gameTime = 0.34 * GAME_DAY_SECONDS;
    this.daysSurvived = 1;
    this.powerOn = true;
    this.powerTimer = 95;
    this.chargingActive = false;

    this.syncPickupVisibility();
    this.updatePadlocks();
    this.input.setTorchActive(this.torchOn);
    this.state = 'playing';
    this.markVisited();
    this.saveGame();
    this.showToast('Find 50 keys to unlock the Main Gate!');
  }

  loadSavedGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      this.playerPos.set(d.px ?? 0, EYE_HEIGHT, d.pz ?? 6.5);
      this.yaw = d.yaw ?? Math.PI;
      this.pitch = d.pitch ?? 0;
      this.health = d.health ?? 100;
      this.hunger = d.hunger ?? 100;
      this.thirst = d.thirst ?? 100;
      this.battery = d.battery ?? 100;
      this.torchOn = d.torchOn ?? true;
      this.invKeys = d.invKeys ?? 0;
      this.invFood = d.invFood ?? 1;
      this.invWater = d.invWater ?? 1;
      this.invBattery = d.invBattery ?? 0;
      this.locksOpened = d.locksOpened ?? 0;
      this.collectedKeys = new Set(d.collectedKeys ?? []);
      this.collectedSupplies = new Set(d.collectedSupplies ?? []);
      this.discoveredChargers = new Set(d.discoveredChargers ?? []);
      if (Array.isArray(d.visited) && d.visited.length === this.visited.length) {
        this.visited.set(d.visited);
      }
      this.gameTime = d.gameTime ?? 0.34 * GAME_DAY_SECONDS;
      this.daysSurvived = d.daysSurvived ?? 1;
      this.powerOn = d.powerOn ?? true;
      this.powerTimer = d.powerTimer ?? 90;

      this.syncPickupVisibility();
      this.updatePadlocks();
      this.input.setTorchActive(this.torchOn);
      this.state = 'playing';
      this.showToast('Game loaded.');
      return true;
    } catch {
      return false;
    }
  }

  hasSave() {
    return !!localStorage.getItem(SAVE_KEY);
  }

  saveGame(silent = true) {
    try {
      const data = {
        px: this.playerPos.x,
        pz: this.playerPos.z,
        yaw: this.yaw,
        pitch: this.pitch,
        health: this.health,
        hunger: this.hunger,
        thirst: this.thirst,
        battery: this.battery,
        torchOn: this.torchOn,
        invKeys: this.invKeys,
        invFood: this.invFood,
        invWater: this.invWater,
        invBattery: this.invBattery,
        locksOpened: this.locksOpened,
        collectedKeys: [...this.collectedKeys],
        collectedSupplies: [...this.collectedSupplies],
        discoveredChargers: [...this.discoveredChargers],
        visited: [...this.visited],
        gameTime: this.gameTime,
        daysSurvived: this.daysSurvived,
        powerOn: this.powerOn,
        powerTimer: this.powerTimer,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      if (!silent) this.showToast('Progress saved.');
    } catch {
      // ignore storage quota errors
    }
  }

  syncPickupVisibility() {
    for (const k of this.keyMeshes) k.mesh.visible = !this.collectedKeys.has(k.id);
    for (const s of this.supplyMeshes) s.mesh.visible = !this.collectedSupplies.has(s.id);
  }

  toggleTorch() {
    if (this.state !== 'playing') return;
    this.sound.playClick();
    if (!this.torchOn && this.battery <= 0.2) {
      this.showToast('Torch battery is empty!');
      return;
    }
    this.torchOn = !this.torchOn;
    this.input.setTorchActive(this.torchOn);
  }

  useItem(type) {
    if (type === 'food' && this.invFood > 0) {
      this.invFood--;
      this.hunger = Math.min(100, this.hunger + 38);
      this.sound.playTone(340, 0.14, 0.07, 'sine', 420);
      this.showToast('Ate canned food (+38 Hunger)');
    } else if (type === 'water' && this.invWater > 0) {
      this.invWater--;
      this.thirst = Math.min(100, this.thirst + 42);
      this.sound.playTone(520, 0.14, 0.07, 'sine', 680);
      this.showToast('Drank water (+42 Thirst)');
    } else if (type === 'battery' && this.invBattery > 0) {
      this.invBattery--;
      this.battery = Math.min(100, this.battery + 40);
      this.sound.playTone(600, 0.16, 0.08, 'triangle', 920);
      this.showToast('Inserted spare battery (+40%)');
    }
    this.saveGame();
  }

  handleInteract() {
    if (this.state !== 'playing' || !this.activeTarget) return;
    const t = this.activeTarget;
    if (t.kind === 'key') {
      this.collectedKeys.add(t.id);
      t.mesh.visible = false;
      this.invKeys++;
      this.sound.playKeyPickup();
      this.showToast(`Key picked up! (${this.invKeys} held)`);
      this.saveGame();
    } else if (t.kind === 'supply') {
      this.collectedSupplies.add(t.id);
      t.mesh.visible = false;
      if (t.type === 'food') { this.invFood++; this.showToast('Found canned food'); }
      else if (t.type === 'water') { this.invWater++; this.showToast('Found water bottle'); }
      else { this.invBattery++; this.showToast('Found spare battery'); }
      this.sound.playClick();
      this.saveGame();
    } else if (t.kind === 'gate') {
      if (this.invKeys > 0 && this.locksOpened < 50) {
        const use = Math.min(this.invKeys, 50 - this.locksOpened);
        this.invKeys -= use;
        this.locksOpened += use;
        this.updatePadlocks();
        this.sound.playUnlock();
        this.showToast(`Unlocked ${use} lock(s)! Gate: ${this.locksOpened}/50`);
        this.saveGame();
        if (this.locksOpened >= 50) {
          this.state = 'win';
          this.ui.showEnd('win', 'All 50 locks opened. You escaped the Locked Mall!', this.getStatsText());
        }
      } else {
        this.showToast(`Need keys! (${this.locksOpened}/50 opened)`);
      }
    } else if (t.kind === 'charger') {
      this.discoveredChargers.add(t.id);
      if (!this.powerOn) {
        this.showToast('No power! Wait for electricity to return.');
      } else {
        this.chargingActive = true;
        this.sound.playTone(440, 0.14, 0.06, 'sine', 660);
        this.showToast('Charging torch... stay near socket.');
      }
    }
  }

  getStatsText() {
    return `Days Survived: ${this.daysSurvived}<br>Locks Opened: ${this.locksOpened}/50<br>Keys Collected: ${this.collectedKeys.size}/50`;
  }

  showToast(msg) {
    this.toastTimer = 2.6;
    this.ui.showToast(msg);
  }

  collide(nx, nz) {
    for (const w of WALLS) {
      const minX = Math.min(w.x1, w.x2) - PLAYER_RADIUS;
      const maxX = Math.max(w.x1, w.x2) + PLAYER_RADIUS;
      const minZ = Math.min(w.z1, w.z2) - PLAYER_RADIUS;
      const maxZ = Math.max(w.z1, w.z2) + PLAYER_RADIUS;
      if (nx > minX && nx < maxX && nz > minZ && nz < maxZ) return true;
    }
    // Keep behind Main Gate
    if (Math.abs(nx) < MAIN_GATE.width / 2 + 0.5 && nz > MAIN_GATE.z - PLAYER_RADIUS - 0.1) return true;
    return false;
  }

  markVisited() {
    const col = Math.floor((this.playerPos.x - WORLD_BOUNDS.minX) / 2);
    const row = Math.floor((this.playerPos.z - WORLD_BOUNDS.minZ) / 2);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const c = col + dx;
        const r = row + dy;
        if (c >= 0 && c < MAP_GRID_COLS && r >= 0 && r < MAP_GRID_ROWS) {
          this.visited[r * MAP_GRID_COLS + c] = 1;
        }
      }
    }
    // Discover nearby chargers
    for (const ch of this.chargerEntries) {
      if (Math.hypot(this.playerPos.x - ch.x, this.playerPos.z - ch.z) < 7) {
        this.discoveredChargers.add(ch.id);
      }
    }
  }

  updateZoneAndCulling() {
    let found = this.currentZone;
    for (const z of ZONES) {
      if (this.playerPos.x >= z.x1 && this.playerPos.x <= z.x2 && this.playerPos.z >= z.z1 && this.playerPos.z <= z.z2) {
        found = z.name;
        break;
      }
    }
    this.currentZone = found;

    // Zone culling for furniture groups (keep within 30m)
    const cullDist = this.quality === 'low' ? 24 : 34;
    for (const z of ZONES) {
      const grp = this.zoneGroups.get(z.id);
      if (!grp) continue;
      const cx = (z.x1 + z.x2) / 2;
      const cz = (z.z1 + z.z2) / 2;
      const dist = Math.hypot(this.playerPos.x - cx, this.playerPos.z - cz);
      grp.visible = dist < cullDist;
    }
  }

  updateInteractionTarget() {
    let best = null;
    let bestDist = 2.6;

    // Keys
    for (const k of this.keyMeshes) {
      if (!k.mesh.visible) continue;
      const d = Math.hypot(this.playerPos.x - k.x, this.playerPos.z - k.z);
      if (d < bestDist) {
        bestDist = d;
        best = { kind: 'key', id: k.id, mesh: k.mesh, label: 'TAP USE — Pick up Key' };
      }
    }
    // Supplies
    for (const s of this.supplyMeshes) {
      if (!s.mesh.visible) continue;
      const d = Math.hypot(this.playerPos.x - s.x, this.playerPos.z - s.z);
      if (d < bestDist) {
        bestDist = d;
        const name = s.type === 'food' ? 'Canned Food' : s.type === 'water' ? 'Water Bottle' : 'Spare Battery';
        best = { kind: 'supply', id: s.id, type: s.type, mesh: s.mesh, label: `TAP USE — Pick up ${name}` };
      }
    }
    // Chargers
    for (const ch of this.chargerEntries) {
      const d = Math.hypot(this.playerPos.x - ch.x, this.playerPos.z - ch.z);
      if (d < 2.5) {
        best = {
          kind: 'charger',
          id: ch.id,
          label: this.powerOn ? 'TAP USE — Charge Torch' : 'Socket Offline (No Power)',
        };
        break;
      }
    }
    // Main Gate
    const gd = Math.hypot(this.playerPos.x - MAIN_GATE.x, this.playerPos.z - MAIN_GATE.z);
    if (gd < 3.4) {
      best = {
        kind: 'gate',
        label: this.invKeys > 0
          ? `TAP USE — Unlock Gate (${this.locksOpened}/50)`
          : `Main Gate (${this.locksOpened}/50 locks — Need Keys)`,
      };
    }

    this.activeTarget = best;
    this.ui.setPrompt(best ? best.label : '');
  }

  animate(now) {
    requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.state === 'playing') {
      this.stepSimulation(dt);
    }

    // Subtle key float animation
    const t = now * 0.0025;
    for (const k of this.keyMeshes) {
      if (k.mesh.visible) {
        k.mesh.rotation.y = t + k.id;
        k.mesh.position.y = 0.55 + Math.sin(t + k.id) * 0.06;
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  stepSimulation(dt) {
    // 1. Look input
    const look = this.input.consumeLook();
    const sens = 0.0042;
    this.yaw -= look.dx * sens;
    this.pitch = Math.max(-1.15, Math.min(1.15, this.pitch - look.dy * sens));
    this.camera.rotation.set(this.pitch, this.yaw, 0);

    // 2. Movement & wall collision
    const mv = this.input.getMove();
    const moving = Math.hypot(mv.x, mv.y) > 0.08;
    const speed = this.input.sprinting ? 5.6 : 3.4;

    if (moving) {
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      // Forward is (-sin, -cos), Right is (cos, -sin)
      const vx = (-sin * (-mv.y) + cos * mv.x) * speed * dt;
      const vz = (-cos * (-mv.y) - sin * mv.x) * speed * dt;

      const nx = this.playerPos.x + vx;
      const nz = this.playerPos.z + vz;
      if (!this.collide(nx, this.playerPos.z)) this.playerPos.x = nx;
      if (!this.collide(this.playerPos.x, nz)) this.playerPos.z = nz;

      this.bobTime += dt * (this.input.sprinting ? 11 : 7.5);
      this.markVisited();
    }

    const bobY = moving ? Math.sin(this.bobTime) * 0.045 : 0;
    this.camera.position.set(this.playerPos.x, EYE_HEIGHT + bobY, this.playerPos.z);

    // 3. Day/night cycle (12 real minutes = 1 game day)
    this.gameTime += dt;
    if (this.gameTime >= GAME_DAY_SECONDS) {
      this.gameTime -= GAME_DAY_SECONDS;
      this.daysSurvived++;
      this.showToast(`Day ${this.daysSurvived} begins.`);
    }
    const dayFrac = this.gameTime / GAME_DAY_SECONDS;
    const isDay = dayFrac >= 0.25 && dayFrac < 0.78; // 06:00 - 18:45

    // 4. Random Mall Power cuts
    this.powerTimer -= dt;
    if (this.powerTimer <= 0) {
      this.powerOn = !this.powerOn;
      this.sound.playPowerToggle(this.powerOn);
      if (this.powerOn) {
        this.powerTimer = 70 + Math.random() * 80;
        this.showToast('Mall power restored!');
      } else {
        this.powerTimer = 38 + Math.random() * 55;
        this.chargingActive = false;
        this.showToast('Power outage!');
      }
    }

    // 5. Torch & charging
    if (this.chargingActive) {
      const near = this.chargerEntries.find((c) => Math.hypot(this.playerPos.x - c.x, this.playerPos.z - c.z) < 2.6);
      if (!near || !this.powerOn) {
        this.chargingActive = false;
      } else {
        this.battery = Math.min(100, this.battery + dt * 16);
        if (this.battery >= 100) {
          this.chargingActive = false;
          this.showToast('Torch fully charged!');
        }
      }
    }

    if (this.torchOn && !this.chargingActive) {
      this.battery = Math.max(0, this.battery - dt * 0.72); // ~2.3 min continuous
      if (this.battery <= 0) {
        this.torchOn = false;
        this.input.setTorchActive(false);
        this.showToast('Torch battery died!');
      }
    }

    // Lighting mood: almost pitch black if outage + night/no power + empty torch
    let amb = 0.02;
    if (this.powerOn) amb = isDay ? 0.62 : 0.44;
    else amb = isDay ? 0.14 : 0.022;

    this.flickerTimer += dt;
    const flicker = this.powerOn && Math.sin(this.flickerTimer * 21) > 0.94 ? 0.72 : 1.0;
    this.hemi.intensity = amb * flicker;
    const fogColor = this.powerOn ? (isDay ? 0x151718 : 0x0d1012) : (isDay ? 0x0a0b0d : 0x020203);
    this.scene.background.setHex(fogColor);
    this.scene.fog.color.setHex(fogColor);

    if (this.tubeMat) {
      this.tubeMat.color.setHex(this.powerOn ? (flicker < 1 ? 0x8ea090 : 0xdfe8df) : 0x1c1e1d);
    }

    this.torch.intensity = this.torchOn ? 5.5 : 0;
    const lens = this.flashlightVM.getObjectByName('torch-lens');
    if (lens) lens.material.color.setHex(this.torchOn ? 0xfff1c4 : 0x222220);

    // Move dynamic light #2 to nearest charger when power is ON
    let bestCh = null;
    let bestChD = 12;
    for (const ch of this.chargerEntries) {
      if (ch.led) ch.led.material.color.setHex(this.powerOn ? 0x38e878 : 0x9c2828);
      const d = Math.hypot(this.playerPos.x - ch.x, this.playerPos.z - ch.z);
      if (d < bestChD) {
        bestChD = d;
        bestCh = ch;
      }
    }
    if (bestCh && this.powerOn) {
      this.accentLight.position.set(bestCh.x, 1.35, bestCh.z);
      this.accentLight.color.setHex(0x4be884);
      this.accentLight.intensity = 1.6;
    } else {
      this.accentLight.intensity = 0;
    }

    // 6. Survival drain (hunger & thirst -> health)
    const drainMul = this.input.sprinting && moving ? 1.35 : 1.0;
    this.hunger = Math.max(0, this.hunger - dt * 0.24 * drainMul);
    this.thirst = Math.max(0, this.thirst - dt * 0.34 * drainMul);
    if (this.hunger <= 0 || this.thirst <= 0) {
      const dmg = (this.hunger <= 0 ? 1.8 : 0) + (this.thirst <= 0 ? 2.4 : 0);
      this.health = Math.max(0, this.health - dt * dmg);
    }
    if (this.health <= 0) {
      this.state = 'gameover';
      this.ui.showEnd('gameover', this.thirst <= 0 ? 'You collapsed from dehydration.' : 'You ran out of strength.', this.getStatsText());
      return;
    }

    // 7. Audio & culling & interactions
    this.sound.update(dt, this.powerOn, moving, this.input.sprinting);
    this.updateZoneAndCulling();
    this.updateInteractionTarget();

    // 8. Auto-save every 20s
    this.autoSaveTimer += dt;
    if (this.autoSaveTimer >= 20) {
      this.autoSaveTimer = 0;
      this.saveGame(true);
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.ui.showToast('');
    }

    // Update UI bars & device
    this.ui.updateHUD(this.getHUDState(isDay));
  }

  getHUDState(isDay) {
    const minsTotal = Math.floor((this.gameTime / GAME_DAY_SECONDS) * 24 * 60);
    const hh = String(Math.floor(minsTotal / 60) % 24).padStart(2, '0');
    const mm = String(minsTotal % 60).padStart(2, '0');
    const pt = Math.max(0, Math.ceil(this.powerTimer));
    const pm = String(Math.floor(pt / 60)).padStart(2, '0');
    const ps = String(pt % 60).padStart(2, '0');

    return {
      hp: this.health,
      food: this.hunger,
      water: this.thirst,
      bat: this.battery,
      zone: this.currentZone,
      keys: this.invKeys,
      locks: this.locksOpened,
      invFood: this.invFood,
      invWater: this.invWater,
      invBattery: this.invBattery,
      timeStr: `${hh}:${mm}`,
      isDay,
      dayCount: this.daysSurvived,
      powerOn: this.powerOn,
      powerTimerStr: `${pm}:${ps}`,
    };
  }

  renderMap(mapCanvas) {
    const ctx = mapCanvas.getContext('2d');
    const w = mapCanvas.width;
    const h = mapCanvas.height;
    ctx.fillStyle = '#040406';
    ctx.fillRect(0, 0, w, h);

    const worldW = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX;
    const worldH = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;
    const sx = (x) => ((x - WORLD_BOUNDS.minX) / worldW) * w;
    const sy = (z) => ((z - WORLD_BOUNDS.minZ) / worldH) * h;
    const cw = w / MAP_GRID_COLS;
    const ch = h / MAP_GRID_ROWS;

    // Reveal visited floor cells only (Fog of War)
    for (let r = 0; r < MAP_GRID_ROWS; r++) {
      for (let c = 0; c < MAP_GRID_COLS; c++) {
        if (this.visited[r * MAP_GRID_COLS + c]) {
          ctx.fillStyle = '#252629';
          ctx.fillRect(c * cw, r * ch, cw + 0.6, ch + 0.6);
        }
      }
    }

    // Draw walls ONLY where adjacent cell was visited
    ctx.fillStyle = '#757268';
    for (const wall of WALLS) {
      const mx = (wall.x1 + wall.x2) / 2;
      const mz = (wall.z1 + wall.z2) / 2;
      const gc = Math.floor((mx - WORLD_BOUNDS.minX) / 2);
      const gr = Math.floor((mz - WORLD_BOUNDS.minZ) / 2);
      let vis = false;
      for (let dr = -1; dr <= 1 && !vis; dr++) {
        for (let dc = -1; dc <= 1 && !vis; dc++) {
          const cc = gc + dc;
          const rr = gr + dr;
          if (cc >= 0 && cc < MAP_GRID_COLS && rr >= 0 && rr < MAP_GRID_ROWS && this.visited[rr * MAP_GRID_COLS + cc]) {
            vis = true;
          }
        }
      }
      if (vis) {
        ctx.fillRect(sx(wall.x1), sy(wall.z1), Math.max(2, sx(wall.x2) - sx(wall.x1)), Math.max(2, sy(wall.z2) - sy(wall.z1)));
      }
    }

    // Main Gate marker
    ctx.fillStyle = '#fb4';
    ctx.beginPath();
    ctx.arc(sx(MAIN_GATE.x), sy(MAIN_GATE.z), 5, 0, Math.PI * 2);
    ctx.fill();

    // Discovered charging sockets
    for (const c of this.chargerEntries) {
      if (this.discoveredChargers.has(c.id)) {
        ctx.fillStyle = '#4f8';
        ctx.beginPath();
        ctx.arc(sx(c.x), sy(c.z), 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Player marker
    const px = sx(this.playerPos.x);
    const py = sy(this.playerPos.z);
    ctx.fillStyle = '#5bf';
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5bf';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - Math.sin(this.yaw) * 11, py - Math.cos(this.yaw) * 11);
    ctx.stroke();
  }
}
