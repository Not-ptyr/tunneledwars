// ============================================================================
// game.js - Tunneled Wars Core Engine (5v5, Raycast FoW, Tasks, Mobile & Mods)
// ============================================================================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const TILE_SIZE = 80;
const ROWS = 34;
const COLS = 44;

// Tile Types:
// 0 = Empty Floor, 1 = Dirt, 2 = Iron Ore, 3 = Unbreakable Border,
// 4 = Dirt Wall, 5 = Dirt Window, 6 = Dirt Floor (over lava),
// 7 = Exposed Lava, 8 = Metal Wall, 9 = Metal Window, 10 = Metal Floor (over lava)

const CLASSES = {
  spotlight: {
    name: 'Spotlight',
    color: '#fbbf24',
    maxHp: 100,
    speed: 215,
    visionRange: 500,
    weaponName: 'SP-07',
    weaponSub: '68 DMG Ray | RMB Scope',
    weaponCd: 2.8,
    toolName: 'Shovel',
    toolSub: '1x Dig | 20 DMG',
    digCd: 0.42,
    dirtHits: 1,
    metalHits: 10,
    canBuildDirt: true,
    canBuildMetal: true,
    buildClicks: { wall: 3, window: 2, floor: 2 },
    hammerName: 'Hammer',
    hammerSub: 'Dirt & Metal'
  },
  digger: {
    name: 'Digger',
    color: '#f87171',
    maxHp: 115,
    speed: 235,
    visionRange: 380,
    weaponName: 'Shotty',
    weaponSub: '16x5 DMG | Recoil',
    weaponCd: 0.3,
    toolName: 'Shovel',
    toolSub: '0.1s Hyper-Dig!',
    digCd: 0.1,
    dirtHits: 1,
    metalHits: 10,
    canBuildDirt: true,
    canBuildMetal: false,
    buildClicks: { wall: 4, window: 3, floor: 3 },
    hammerName: 'Hammer',
    hammerSub: 'Dirt Only (Slow)'
  },
  builder: {
    name: 'Builder',
    color: '#a78bfa',
    maxHp: 105,
    speed: 210,
    visionRange: 400,
    weaponName: 'Tec-9',
    weaponSub: '9 DMG Rapid SMG',
    weaponCd: 0.14,
    toolName: 'Pickaxe',
    toolSub: '2-Dirt / 1-Metal!',
    digCd: 0.85,
    dirtHits: 2,
    metalHits: 1,
    canBuildDirt: false,
    canBuildMetal: true,
    buildClicks: { wall: 1, window: 1, floor: 3 },
    hammerName: 'Hammer',
    hammerSub: 'Metal Only'
  },
  medic: {
    name: 'Medic',
    color: '#38bdf8',
    maxHp: 100,
    speed: 220,
    visionRange: 400,
    weaponName: 'Mediqualizer',
    weaponSub: '17+2/s | Heal Ally',
    weaponCd: 0.55,
    toolName: 'Heavy Shovel',
    toolSub: '0.5x Slow Dig',
    digCd: 0.85,
    dirtHits: 2,
    metalHits: 20,
    canBuildDirt: true,
    canBuildMetal: true,
    buildClicks: { wall: 3, window: 2, floor: 2 },
    hammerName: 'ULTRAKit',
    hammerSub: 'Revive Dead (2s)'
  }
};

// Game State
let gameRunning = false;
let matchTime = 30 * 60; // 30 minutes
let grid = [];
let hiddenLava = [];
let tileHp = [];
let tileMaxHp = [];
let tileLastHit = [];
let dirtFloorSteps = [];
let buildProgress = [];
let tasks = [];
let entities = [];
let projectiles = [];
let grenades = [];
let smokes = [];
let mollies = [];
let rays = [];
let particles = [];
let floatingTexts = [];
let player = null;

// Input & UI State
const keys = {};
const mouse = { x: 0, y: 0, worldX: 0, worldY: 0, down: false, rmbDown: false };
let grenadePrimedOnDown = false;
let grenadeHoldTime = 0;
let activeSlot = 0; // 0: Weapon, 1: Dig Tool, 2: Hammer/ULTRAKit, 3: Utility Belt
let buildMaterial = 'dirt'; // 'dirt' | 'metal'
let buildPiece = 'wall'; // 'wall' | 'window' | 'floor'
let camera = { x: 0, y: 0, zoom: 1, shake: 0 };

// Active Task Minigame State
let activeTask = null;
let taskWireDrag = -1;
let taskWireConns = [false, false, false];
let taskPumpCount = 0;
let taskPumpDown = false;

// Timers
let lastFrameTime = performance.now();
let oreRegenTimer = 25;
let lavaEncroachTimer = 14;

function resizeCanvas() {
  const container = document.getElementById('game-container');
  if (!container) return;
  canvas.width = container.clientWidth || window.innerWidth;
  canvas.height = container.clientHeight || window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function addFeed(msg, color = '#e59819') {
  const feed = document.getElementById('feed');
  if (!feed) return;
  const item = document.createElement('div');
  item.className = 'feed-item';
  item.style.borderLeftColor = color;
  item.textContent = msg;
  feed.appendChild(item);
  setTimeout(() => { if (item.parentNode) item.remove(); }, 4000);
}

function addFloatText(x, y, text, color = '#fff') {
  floatingTexts.push({ x, y, text, color, life: 1.0, vy: -28 });
}

function spawnParticles(x, y, color, count = 8, speed = 130) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = (0.3 + Math.random() * 0.7) * speed;
    particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      color,
      size: 2.5 + Math.random() * 3,
      life: 0.35 + Math.random() * 0.3
    });
  }
}

// ============================================================================
// WORLD GENERATION (Zero Pre-Built Tunnels, Hidden Lava Swarms, Tasks, Connor)
// ============================================================================
function initWorld() {
  grid = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
  hiddenLava = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
  tileHp = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
  tileMaxHp = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
  tileLastHit = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  dirtFloorSteps = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  buildProgress = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  tasks = [];

  // Outer unbreakable border + Iron Ore veins (10% muted)
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1) {
        grid[r][c] = 3;
        tileHp[r][c] = 9999;
        tileMaxHp[r][c] = 9999;
      } else if (Math.random() < 0.10) {
        grid[r][c] = 2;
        tileHp[r][c] = 10;
        tileMaxHp[r][c] = 10;
      } else {
        grid[r][c] = 1;
        tileHp[r][c] = 1;
        tileMaxHp[r][c] = 1;
      }
    }
  }

  // Hidden Lava Swarms (Multi-tile pockets beneath Dirt/Ore)
  const pocketCount = 11;
  for (let p = 0; p < pocketCount; p++) {
    const pr = 4 + Math.floor(Math.random() * (ROWS - 8));
    const pc = 6 + Math.floor(Math.random() * (COLS - 12));
    const blobSize = 4 + Math.floor(Math.random() * 6);
    let cr = pr, cc = pc;
    for (let b = 0; b < blobSize; b++) {
      if (cr > 2 && cr < ROWS - 3 && cc > 4 && cc < COLS - 5) {
        hiddenLava[cr][cc] = true;
      }
      const dir = Math.floor(Math.random() * 4);
      if (dir === 0) cr++;
      else if (dir === 1) cr--;
      else if (dir === 2) cc++;
      else cc--;
    }
  }

  // Carve 3x3 Spawn Pockets (Blue Left, Red Right)
  const blueSpawn = { r: Math.floor(ROWS / 2), c: 3 };
  const redSpawn = { r: Math.floor(ROWS / 2), c: COLS - 4 };

  for (const sp of [blueSpawn, redSpawn]) {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const rr = sp.r + dr;
        const cc = sp.c + dc;
        grid[rr][cc] = 0;
        hiddenLava[rr][cc] = false;
        tileHp[rr][cc] = 0;
      }
    }
  }

  // Scatter Buried Tasks across the underground
  const taskTypes = ['lever', 'wires', 'pump'];
  for (let i = 0; i < 14; i++) {
    let tr = 3 + Math.floor(Math.random() * (ROWS - 6));
    let tc = 6 + Math.floor(Math.random() * (COLS - 12));
    if (grid[tr][tc] === 0) continue;
    hiddenLava[tr][tc] = false;
    tasks.push({
      id: i,
      type: taskTypes[i % taskTypes.length],
      row: tr,
      col: tc,
      completed: false,
      decayTimer: 0
    });
  }

  // Place Connor's 5 Buried Workshops (4 corners + 1 random)
  if (typeof AttachmentSystem !== 'undefined') {
    AttachmentSystem.generateWorkshops(ROWS, COLS, grid, hiddenLava);
  }
}

function getSpawnCoords(team) {
  const r = Math.floor(ROWS / 2) + (Math.floor(Math.random() * 3) - 1);
  const c = (team === 'blue' ? 3 : COLS - 4) + (Math.floor(Math.random() * 3) - 1);
  return { x: (c + 0.5) * TILE_SIZE, y: (r + 0.5) * TILE_SIZE };
}

function isNearAnySpawn(ent) {
  const bluePos = { x: 3.5 * TILE_SIZE, y: (Math.floor(ROWS / 2) + 0.5) * TILE_SIZE };
  const redPos = { x: (COLS - 3.5) * TILE_SIZE, y: (Math.floor(ROWS / 2) + 0.5) * TILE_SIZE };
  if (Math.hypot(ent.x - bluePos.x, ent.y - bluePos.y) <= TILE_SIZE * 2.4) return 'blue';
  if (Math.hypot(ent.x - redPos.x, ent.y - redPos.y) <= TILE_SIZE * 2.4) return 'red';
  return null;
}

// ============================================================================
// ENTITY CREATION & START GAME
// ============================================================================
function createEntity(id, name, team, classKey, isPlayer = false) {
  const cfg = CLASSES[classKey];
  const sp = getSpawnCoords(team);
  return {
    id,
    name,
    team,
    classKey,
    isPlayer,
    x: sp.x,
    y: sp.y,
    vx: 0,
    vy: 0,
    angle: team === 'blue' ? 0 : Math.PI,
    radius: 18,
    hp: cfg.maxHp,
    maxHp: cfg.maxHp,
    dead: false,
    respawnTimer: 0,
    reviveCount: 0,
    reviveProgress: 0,
    weaponTimer: 0,
    toolTimer: 0,
    swingAnim: 0,
    muzzleFlash: 0,
    poisonTimer: 0,
    poisonDps: 0,
    fyrewreckTimer: 0,
    fyrewreckAttacker: null,
    ssodaTimer: 0,
    spotlightActive: false,
    spotlightFuel: 4.0,
    lavaBrinkTimer: 0,
    lastLavaTile: '',
    sneaking: false,
    stepTimer: 0.25,
    dirt: 10,
    metal: 6,
    gold: 0,
    utils: [],
    selectedUtilIdx: 0,
    hasHearingAid: false,
    attachment: null,
    // Bot AI properties
    botAngle: Math.random() * Math.PI * 2,
    botThinkTimer: 0.2 + Math.random() * 0.4,
    botTelegraph: 0,
    botShakeOffset: 0
  };
}

function startGame(classKey) {
  resizeCanvas();
  document.getElementById('class-select').style.display = 'none';
  document.getElementById('hud').style.display = 'block';

  if (typeof SoundSystem !== 'undefined') SoundSystem.init();
  if (typeof MobileControls !== 'undefined') MobileControls.init();

  matchTime = 30 * 60;
  entities = [];
  projectiles = [];
  grenades = [];
  smokes = [];
  mollies = [];
  rays = [];
  particles = [];
  floatingTexts = [];

  initWorld();

  player = createEntity('player', 'You', 'blue', classKey, true);
  entities.push(player);

  // Set default build material for class restrictions
  const cfg = CLASSES[classKey];
  if (!cfg.canBuildDirt && cfg.canBuildMetal) buildMaterial = 'metal';
  else buildMaterial = 'dirt';

  // Populate 5v5 teams
  const botRoster = ['spotlight', 'digger', 'builder', 'medic'];
  for (let i = 1; i < 5; i++) {
    const bCls = botRoster[(i - 1) % botRoster.length];
    entities.push(createEntity(`blue_${i}`, `Ally ${i}`, 'blue', bCls, false));
  }
  for (let i = 0; i < 5; i++) {
    const rCls = botRoster[i % botRoster.length];
    entities.push(createEntity(`red_${i}`, `Enemy ${i + 1}`, 'red', rCls, false));
  }

  camera.x = player.x;
  camera.y = player.y;
  camera.zoom = 1;

  activeSlot = 0;
  updateHUD();
  renderHotbar();
  renderHammerMenu();

  if (!gameRunning) {
    gameRunning = true;
    lastFrameTime = performance.now();
    requestAnimationFrame(gameLoop);
  }
}

function openClassSelect() {
  if (typeof ShopSystem !== 'undefined') ShopSystem.close();
  if (typeof AttachmentSystem !== 'undefined') AttachmentSystem.close();
  closeTaskModal();
  document.getElementById('class-select').style.display = 'flex';
}

// ============================================================================
// COLLISION, RAYCASTING & LINE OF SIGHT
// ============================================================================
function isSolidForMovement(r, c) {
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return true;
  const t = grid[r][c];
  return t === 1 || t === 2 || t === 3 || t === 4 || t === 5 || t === 8 || t === 9;
}

function blocksVision(r, c) {
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return true;
  const t = grid[r][c];
  // Windows (5, 9), Empty (0), Floors (6, 10), and Lava (7) allow vision through
  return t === 1 || t === 2 || t === 3 || t === 4 || t === 8;
}

function blocksBullets(r, c) {
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return true;
  const t = grid[r][c];
  // Windows (5, 9) allow bullets to pass through!
  return t === 1 || t === 2 || t === 3 || t === 4 || t === 8;
}

function isInsideSmoke(x, y) {
  for (const s of smokes) {
    if (Math.hypot(x - s.x, y - s.y) <= s.radius) return true;
  }
  return false;
}

function segmentIntersectsSmoke(x1, y1, x2, y2) {
  for (const s of smokes) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) continue;
    let t = ((s.x - x1) * dx + (s.y - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const px = x1 + t * dx;
    const py = y1 + t * dy;
    if (Math.hypot(px - s.x, py - s.y) <= s.radius) return true;
  }
  return false;
}

function hasLineOfSight(x1, y1, x2, y2) {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  if (dist < 4) return true;
  const steps = Math.ceil(dist / 14);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    const r = Math.floor(py / TILE_SIZE);
    const c = Math.floor(px / TILE_SIZE);
    if (blocksVision(r, c)) return false;
  }
  return !segmentIntersectsSmoke(x1, y1, x2, y2);
}

function castVisionRay(ox, oy, angle, maxDist) {
  const step = 8;
  const dx = Math.cos(angle) * step;
  const dy = Math.sin(angle) * step;
  let x = ox;
  let y = oy;
  for (let d = 0; d < maxDist; d += step) {
    x += dx;
    y += dy;
    const r = Math.floor(y / TILE_SIZE);
    const c = Math.floor(x / TILE_SIZE);
    if (blocksVision(r, c)) {
      // Extend slightly into the wall face so the wall surface itself is visible
      return { x: x + dx * 2.2, y: y + dy * 2.2 };
    }
    if (d > 24 && isInsideSmoke(x, y)) {
      return { x, y };
    }
  }
  return { x: ox + Math.cos(angle) * maxDist, y: oy + Math.sin(angle) * maxDist };
}

function moveEntityWithCollisions(ent, dt) {
  // Handle 0.15s lava brink stop warning
  const nextX = ent.x + ent.vx * dt;
  const nextY = ent.y + ent.vy * dt;
  const nextR = Math.floor(nextY / TILE_SIZE);
  const nextC = Math.floor(nextX / TILE_SIZE);
  const tileKey = `${nextR},${nextC}`;

  if (nextR >= 0 && nextR < ROWS && nextC >= 0 && nextC < COLS && grid[nextR][nextC] === 7) {
    if (ent.lastLavaTile !== tileKey) {
      ent.lastLavaTile = tileKey;
      ent.lavaBrinkTimer = 0.15;
      spawnParticles(nextX, nextY, '#f97316', 6, 90);
    }
    if (ent.lavaBrinkTimer > 0) {
      ent.lavaBrinkTimer -= dt;
      return;
    }
  } else {
    ent.lastLavaTile = '';
  }

  // Axis-separated circle vs tile collision
  const r = ent.radius;
  // X axis
  let tryX = ent.x + ent.vx * dt;
  const minR_x = Math.floor((ent.y - r + 2) / TILE_SIZE);
  const maxR_x = Math.floor((ent.y + r - 2) / TILE_SIZE);
  const checkC = Math.floor((tryX + (ent.vx >= 0 ? r : -r)) / TILE_SIZE);
  let hitX = false;
  for (let rr = minR_x; rr <= maxR_x; rr++) {
    if (isSolidForMovement(rr, checkC)) { hitX = true; break; }
  }
  if (!hitX) ent.x = tryX;

  // Y axis
  let tryY = ent.y + ent.vy * dt;
  const minC_y = Math.floor((ent.x - r + 2) / TILE_SIZE);
  const maxC_y = Math.floor((ent.x + r - 2) / TILE_SIZE);
  const checkR = Math.floor((tryY + (ent.vy >= 0 ? r : -r)) / TILE_SIZE);
  let hitY = false;
  for (let cc = minC_y; cc <= maxC_y; cc++) {
    if (isSolidForMovement(checkR, cc)) { hitY = true; break; }
  }
  if (!hitY) ent.y = tryY;

  // Footstep sound & Hearing Aid cue (suppressed when holding Shift / sneaking)
  const spd = Math.hypot(ent.vx, ent.vy);
  if (spd > 35 && !ent.sneaking) {
    ent.stepTimer -= dt;
    if (ent.stepTimer <= 0) {
      ent.stepTimer = 0.34;
      if (typeof SoundSystem !== 'undefined' && player && ent.id !== player.id) {
        SoundSystem.playFootstep(ent, player.x, player.y);
      }
    }
  }
}

// ============================================================================
// COMBAT, DIGGING (1-BLOCK REACH FIX), BUILDING & UTILITIES
// ============================================================================
function getEffectiveCooldown(ent, baseCd) {
  let cd = baseCd;
  if (ent.attachment && ent.attachment.id === 'cowsneck' && (ent.classKey === 'medic' || ent.classKey === 'builder')) {
    cd = Math.max(0.12, cd - 0.08);
  }
  if (ent.ssodaTimer > 0) {
    // SSoda speeds up cooldowns, strictly capped at 0.2s minimum!
    cd = Math.max(0.2, cd * 0.6);
  }
  return cd;
}

function damageEntity(target, amount, attacker, isPoison = false) {
  if (!target || target.dead) return;
  target.hp -= amount;

  if (target.isPlayer && !isPoison && typeof SoundSystem !== 'undefined') {
    SoundSystem.playHurt(target);
  }

  if (!isPoison) {
    addFloatText(target.x, target.y - 22, `-${Math.round(amount)}`, '#f87171');
    spawnParticles(target.x, target.y, '#ef4444', 5, 110);
  }

  if (target.hp <= 0) {
    target.hp = 0;
    target.dead = true;
    target.respawnTimer = 6.0;
    target.reviveProgress = 0;
    target.poisonTimer = 0;
    target.fyrewreckTimer = 0;
    spawnParticles(target.x, target.y, '#dc2626', 16, 170);

    if (attacker) {
      addFeed(`${attacker.name} eliminated ${target.name}`, attacker.team === 'blue' ? '#38bdf8' : '#f87171');
    } else {
      addFeed(`${target.name} perished underground`, '#f97316');
    }
  }
}

function fireWeapon(ent) {
  const cfg = CLASSES[ent.classKey];
  if (ent.weaponTimer > 0) return;
  ent.weaponTimer = getEffectiveCooldown(ent, cfg.weaponCd);
  ent.muzzleFlash = 0.08;

  if (typeof SoundSystem !== 'undefined' && player && ent.id !== player.id) {
    SoundSystem.playGunshot(ent, player.x, player.y);
  } else if (typeof SoundSystem !== 'undefined' && player && ent.id === player.id) {
    SoundSystem.beep(210, 0.07, 'sawtooth', 0.16);
  }

  const mod = ent.attachment;
  const hasCowsNeck = mod && mod.id === 'cowsneck' && (ent.classKey === 'medic' || ent.classKey === 'builder');
  const hasSlugs = mod && mod.id === 'slugs' && ent.classKey === 'digger';
  const hasZombifier = mod && mod.id === 'zombifier' && ent.classKey === 'medic';
  const hasFyreWreck = mod && mod.id === 'fyrewreck';
  const hasSalt = mod && mod.id === 'salt' && ent.classKey !== 'medic';

  const consumeCharge = () => {
    if (mod && mod.charges > 0) {
      mod.charges--;
      if (mod.charges <= 0) {
        if (ent.isPlayer) addFeed(`${mod.name} ran out of charges!`, '#c084fc');
        ent.attachment = null;
      }
    }
  };

  if (ent.classKey === 'spotlight') {
    // SP-07 Wall-piercing hitscan beam (68 DMG)
    const maxRange = 1350;
    const endX = ent.x + Math.cos(ent.angle) * maxRange;
    const endY = ent.y + Math.sin(ent.angle) * maxRange;
    rays.push({ x1: ent.x, y1: ent.y, x2: endX, y2: endY, life: 0.28, color: '#fef08a' });
    if (ent.isPlayer) camera.shake = 7;

    for (const other of entities) {
      if (other.dead || other.team === ent.team) continue;
      // Point-to-segment distance
      const dx = endX - ent.x;
      const dy = endY - ent.y;
      const lenSq = dx * dx + dy * dy;
      const t = Math.max(0, Math.min(1, ((other.x - ent.x) * dx + (other.y - ent.y) * dy) / lenSq));
      const px = ent.x + t * dx;
      const py = ent.y + t * dy;
      if (Math.hypot(other.x - px, other.y - py) <= other.radius + 8) {
        let dmg = 68;
        if (hasFyreWreck) {
          dmg = 10;
          other.fyrewreckTimer = 5.0;
          other.fyrewreckAttacker = ent;
          addFloatText(other.x, other.y - 34, 'FYREWRECK 5s!', '#f97316');
        }
        if (hasSalt) {
          other.poisonTimer = 4.0;
          other.poisonDps = 2;
        }
        damageEntity(other, dmg, ent);
      }
    }
    consumeCharge();
  } else if (ent.classKey === 'digger') {
    // Shotty: 16x5 pellets (or +6 pellets with +2 DMG on Slugs) + backwards recoil
    const pelletCount = hasSlugs ? 11 : 5;
    const pelletDmg = hasSlugs ? 18 : 16;
    const spread = 0.28;
    for (let i = 0; i < pelletCount; i++) {
      const a = ent.angle + (Math.random() - 0.5) * spread;
      projectiles.push({
        x: ent.x + Math.cos(a) * 20,
        y: ent.y + Math.sin(a) * 20,
        vx: Math.cos(a) * 760,
        vy: Math.sin(a) * 760,
        dmg: hasFyreWreck ? 2 : pelletDmg,
        team: ent.team,
        owner: ent,
        life: 0.42,
        color: hasSlugs ? '#f87171' : '#fbbf24',
        isMed: false,
        fyrewreck: hasFyreWreck,
        salt: hasSalt
      });
    }
    // Strong backwards recoil impulse
    ent.x -= Math.cos(ent.angle) * 16;
    ent.y -= Math.sin(ent.angle) * 16;
    if (ent.isPlayer) camera.shake = 5;
    consumeCharge();
  } else if (ent.classKey === 'builder') {
    // Tec-9: 9 DMG (+6 with Cow's Neck)
    const dmg = (hasFyreWreck ? 10 : 9) + (hasCowsNeck && !hasFyreWreck ? 6 : 0);
    const a = ent.angle + (Math.random() - 0.5) * 0.08;
    projectiles.push({
      x: ent.x + Math.cos(a) * 20,
      y: ent.y + Math.sin(a) * 20,
      vx: Math.cos(a) * 820,
      vy: Math.sin(a) * 820,
      dmg,
      team: ent.team,
      owner: ent,
      life: 0.75,
      color: '#c084fc',
      isMed: false,
      fyrewreck: hasFyreWreck,
      salt: hasSalt
    });
    consumeCharge();
  } else if (ent.classKey === 'medic') {
    // Mediqualizer: 17 DMG + 2 DPS poison on foes, or heals allies (+18 HP)
    const dmg = (hasFyreWreck ? 10 : (hasZombifier ? 6 : 17)) + (hasCowsNeck && !hasFyreWreck && !hasZombifier ? 6 : 0);
    projectiles.push({
      x: ent.x + Math.cos(ent.angle) * 20,
      y: ent.y + Math.sin(ent.angle) * 20,
      vx: Math.cos(ent.angle) * 780,
      vy: Math.sin(ent.angle) * 780,
      dmg,
      team: ent.team,
      owner: ent,
      life: 0.85,
      color: hasZombifier ? '#4ade80' : '#38bdf8',
      isMed: true,
      zombifier: hasZombifier,
      fyrewreck: hasFyreWreck
    });
    consumeCharge();
  }
}

function useDigTool(ent, targetX, targetY) {
  const cfg = CLASSES[ent.classKey];
  if (ent.toolTimer > 0) return;
  ent.toolTimer = getEffectiveCooldown(ent, cfg.digCd);
  ent.swingAnim = 0.16;

  // Melee hit check against nearby enemies
  const meleeDmg = ent.classKey === 'digger' ? 12 : 20;
  for (const other of entities) {
    if (other.dead || other.team === ent.team) continue;
    const d = Math.hypot(other.x - ent.x, other.y - ent.y);
    if (d <= ent.radius + other.radius + 26) {
      const angTo = Math.atan2(other.y - ent.y, other.x - ent.x);
      let diff = Math.abs(angTo - ent.angle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < 1.15) {
        damageEntity(other, meleeDmg, ent);
        return;
      }
    }
  }

  // STRICT 1-BLOCK REACH CAP: step along aim ray up to TILE_SIZE * 0.82 and stop at FIRST solid tile
  const maxReach = TILE_SIZE * 0.82;
  let hitR = -1, hitC = -1;
  for (let step = 18; step <= maxReach; step += 14) {
    const px = ent.x + Math.cos(ent.angle) * step;
    const py = ent.y + Math.sin(ent.angle) * step;
    const r = Math.floor(py / TILE_SIZE);
    const c = Math.floor(px / TILE_SIZE);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) break;
    const t = grid[r][c];
    // Never dig exposed lava (7) or empty floor (0) or lava floors (6, 10)
    if (t === 1 || t === 2 || t === 3 || t === 4 || t === 5 || t === 8 || t === 9) {
      hitR = r;
      hitC = c;
      break;
    }
  }

  if (hitR === -1 || hitC === -1) return;
  const t = grid[hitR][hitC];
  if (t === 3) {
    spawnParticles((hitC + 0.5) * TILE_SIZE, (hitR + 0.5) * TILE_SIZE, '#94a3b8', 3, 60);
    return;
  }

  if (typeof SoundSystem !== 'undefined' && player) {
    SoundSystem.playDig(ent, player.x, player.y, player.team);
  }

  // Calculate mining power per click
  const isMetalBlock = (t === 2 || t === 8 || t === 9);
  let hitPower = 1;
  if (ent.classKey === 'builder' && isMetalBlock) {
    hitPower = 10; // Builder pickaxe shatters Iron Ore & Metal in 1 click!
  } else if ((ent.classKey === 'builder' || ent.classKey === 'medic') && !isMetalBlock) {
    hitPower = 0.5; // 2 clicks for Dirt
  } else if (ent.classKey === 'medic' && isMetalBlock) {
    hitPower = 0.5; // 20 clicks for Metal
  }

  tileHp[hitR][hitC] -= hitPower;
  tileLastHit[hitR][hitC] = performance.now();
  spawnParticles((hitC + 0.5) * TILE_SIZE, (hitR + 0.5) * TILE_SIZE, isMetalBlock ? '#94a3b8' : '#78350f', 5, 95);

  if (tileHp[hitR][hitC] <= 0) {
    if (t === 1) ent.dirt += 1;
    else if (t === 2) ent.metal += 1;
    else if (t === 4 || t === 5) ent.dirt += 1;

    tileHp[hitR][hitC] = 0;
    tileMaxHp[hitR][hitC] = 0;
    if (hiddenLava[hitR][hitC]) {
      grid[hitR][hitC] = 7; // Uncovered Lava!
      hiddenLava[hitR][hitC] = false;
      spawnParticles((hitC + 0.5) * TILE_SIZE, (hitR + 0.5) * TILE_SIZE, '#f97316', 12, 130);
    } else {
      grid[hitR][hitC] = 0;
    }
  }
}

function useHammerOrUltraKit(ent, targetX, targetY, dt) {
  const cfg = CLASSES[ent.classKey];

  // Medic ULTRAKit: Hold LMB near dead teammate within 6s window for 2s to resurrect
  if (ent.classKey === 'medic') {
    let targetDead = null;
    for (const ally of entities) {
      if (!ally.dead || ally.team !== ent.team || ally.id === ent.id) continue;
      if (Math.hypot(ally.x - ent.x, ally.y - ent.y) <= TILE_SIZE * 1.15) {
        targetDead = ally;
        break;
      }
    }
    if (targetDead) {
      targetDead.reviveProgress += dt;
      if (targetDead.reviveProgress >= 2.0) {
        targetDead.dead = false;
        targetDead.reviveProgress = 0;
        targetDead.reviveCount += 1;
        const newMax = Math.max(25, 65 - (targetDead.reviveCount - 1) * 10);
        targetDead.maxHp = newMax;
        targetDead.hp = newMax;
        addFeed(`${ent.name} resurrected ${targetDead.name} (${newMax} Max HP)!`, '#4ade80');
        addFloatText(targetDead.x, targetDead.y - 24, `REVIVED (${newMax} HP)`, '#4ade80');
        if (typeof SoundSystem !== 'undefined') SoundSystem.playHeal(targetDead);
      }
    }
    return;
  }

  // Hammer Building (1-block reach)
  if (ent.toolTimer > 0) return;
  ent.toolTimer = getEffectiveCooldown(ent, 0.24);
  ent.swingAnim = 0.15;

  const mat = ent.isPlayer ? buildMaterial : (cfg.canBuildMetal ? 'metal' : 'dirt');
  const piece = ent.isPlayer ? buildPiece : 'window';

  if (mat === 'dirt' && (!cfg.canBuildDirt || ent.dirt < 1)) return;
  if (mat === 'metal' && (!cfg.canBuildMetal || ent.metal < 1)) return;

  const dist = Math.min(TILE_SIZE * 0.9, Math.hypot(targetX - ent.x, targetY - ent.y));
  const px = ent.x + Math.cos(ent.angle) * dist;
  const py = ent.y + Math.sin(ent.angle) * dist;
  const r = Math.floor(py / TILE_SIZE);
  const c = Math.floor(px / TILE_SIZE);
  if (r <= 0 || r >= ROWS - 1 || c <= 0 || c >= COLS - 1) return;

  const curTile = grid[r][c];
  if (piece === 'floor' && curTile !== 7) return;
  if (piece !== 'floor' && curTile !== 0) return;

  // Prevent walling directly on top of a living player
  if (piece !== 'floor') {
    const cx = (c + 0.5) * TILE_SIZE;
    const cy = (r + 0.5) * TILE_SIZE;
    for (const o of entities) {
      if (!o.dead && Math.hypot(o.x - cx, o.y - cy) < o.radius + 14) return;
    }
  }

  const reqClicks = cfg.buildClicks[piece] || 2;
  let prog = buildProgress[r][c];
  if (!prog || prog.mat !== mat || prog.piece !== piece) {
    prog = { mat, piece, clicks: 0, req: reqClicks };
    buildProgress[r][c] = prog;
  }

  prog.clicks += 1;
  spawnParticles((c + 0.5) * TILE_SIZE, (r + 0.5) * TILE_SIZE, mat === 'metal' ? '#94a3b8' : '#a16207', 4, 70);

  if (prog.clicks >= prog.req) {
    buildProgress[r][c] = null;
    if (mat === 'dirt') ent.dirt -= 1;
    else ent.metal -= 1;

    if (mat === 'dirt') {
      if (piece === 'wall') { grid[r][c] = 4; tileHp[r][c] = 3; tileMaxHp[r][c] = 3; }
      else if (piece === 'window') { grid[r][c] = 5; tileHp[r][c] = 2; tileMaxHp[r][c] = 2; }
      else if (piece === 'floor') { grid[r][c] = 6; dirtFloorSteps[r][c] = 0; }
    } else {
      if (piece === 'wall') { grid[r][c] = 8; tileHp[r][c] = 10; tileMaxHp[r][c] = 10; }
      else if (piece === 'window') { grid[r][c] = 9; tileHp[r][c] = 8; tileMaxHp[r][c] = 8; }
      else if (piece === 'floor') { grid[r][c] = 10; }
    }
  }
}

// ============================================================================
// UTILITY BELT & GRENADES (LMB Quick/0.6s Bounce Aim, RMB Over-Wall Zoom Lob)
// ============================================================================
function isGrenadeItem(item) {
  return item && (item.id === 'smoke' || item.id === 'he' || item.id === 'molly');
}

function throwGrenade(ent, targetX, targetY, overWalls = false) {
  const item = ent.utils[ent.selectedUtilIdx];
  if (!isGrenadeItem(item)) return;

  ent.utils.splice(ent.selectedUtilIdx, 1);
  if (ent.selectedUtilIdx >= ent.utils.length) ent.selectedUtilIdx = Math.max(0, ent.utils.length - 1);

  const dist = Math.hypot(targetX - ent.x, targetY - ent.y);
  const clampedDist = overWalls ? Math.min(680, dist) : Math.min(460, dist);
  const ang = Math.atan2(targetY - ent.y, targetX - ent.x);
  const speed = overWalls ? clampedDist / 0.65 : 540;
  const fuse = overWalls ? 0.65 : 1.15;

  grenades.push({
    type: item.id,
    x: ent.x,
    y: ent.y,
    vx: Math.cos(ang) * speed,
    vy: Math.sin(ang) * speed,
    fuse,
    overWalls,
    owner: ent
  });

  if (ent.isPlayer) renderHotbar();
}

function useNonGrenadeUtil(ent) {
  const item = ent.utils[ent.selectedUtilIdx];
  if (!item || isGrenadeItem(item) || item.id === 'binoculars') return;

  if (item.id === 'ssoda') {
    ent.ssodaTimer = 10.0;
    ent.utils.splice(ent.selectedUtilIdx, 1);
    addFeed('Drank SSoda! Speed & Cooldown boost for 10s!', '#38bdf8');
  } else if (item.id === 'hsoda') {
    ent.hp = Math.min(ent.maxHp, ent.hp + 50);
    ent.utils.splice(ent.selectedUtilIdx, 1);
    addFloatText(ent.x, ent.y - 24, '+50 HP', '#4ade80');
    if (typeof SoundSystem !== 'undefined') SoundSystem.playHeal(ent);
  } else if (item.id === 'superkit') {
    // Revive nearest dead teammate in 0.5s instant use -> 40 HP
    let targetDead = null;
    for (const ally of entities) {
      if (!ally.dead || ally.team !== ent.team || ally.id === ent.id) continue;
      if (Math.hypot(ally.x - ent.x, ally.y - ent.y) <= TILE_SIZE * 1.4) {
        targetDead = ally;
        break;
      }
    }
    if (targetDead) {
      targetDead.dead = false;
      targetDead.reviveProgress = 0;
      targetDead.maxHp = 40;
      targetDead.hp = 40;
      ent.utils.splice(ent.selectedUtilIdx, 1);
      addFeed(`SUPERKit revived ${targetDead.name} at 40 HP!`, '#4ade80');
      if (typeof SoundSystem !== 'undefined') SoundSystem.playHeal(targetDead);
    } else {
      addFeed('Stand next to a dead teammate to use SUPERKit!', '#f87171');
      return;
    }
  }

  if (ent.selectedUtilIdx >= ent.utils.length) {
    ent.selectedUtilIdx = Math.max(0, ent.utils.length - 1);
  }
  if (ent.isPlayer) {
    updateHUD();
    renderHotbar();
  }
}

// ============================================================================
// TASKS & MINIGAMES
// ============================================================================
function getNearbyTask(ent) {
  for (const t of tasks) {
    if (t.completed) continue;
    if (grid[t.row][t.col] !== 0 && grid[t.row][t.col] !== 6 && grid[t.row][t.col] !== 10) continue;
    const tx = (t.col + 0.5) * TILE_SIZE;
    const ty = (t.row + 0.5) * TILE_SIZE;
    if (Math.hypot(ent.x - tx, ent.y - ty) <= TILE_SIZE * 1.15) return t;
  }
  return null;
}

function completeTask(t, ent) {
  if (!t || t.completed) return;
  t.completed = true;
  t.decayTimer = 45 + Math.random() * 25; // Breaks again later for renewable gold!
  ent.metal += 5;
  ent.gold += 3;
  if (ent.isPlayer) {
    addFeed('Task Complete! +5 Metal, +3 Gold!', '#facc15');
    closeTaskModal();
    updateHUD();
  }
}

function openTaskModal(t) {
  activeTask = t;
  const modal = document.getElementById('task-modal');
  const title = document.getElementById('task-title');
  const desc = document.getElementById('task-desc');
  if (!modal) return;

  if (t.type === 'lever') {
    completeTask(t, player);
    return;
  }

  modal.style.display = 'flex';
  if (t.type === 'wires') {
    title.textContent = 'GENERATOR: CONNECT 3 WIRES';
    desc.textContent = 'Drag each left terminal to its matching color on the right.';
    taskWireDrag = -1;
    taskWireConns = [false, false, false];
  } else if (t.type === 'pump') {
    title.textContent = 'PULL GENERATOR: PUMP HANDLE';
    desc.textContent = 'Drag the pump handle down and up 5 times to prime!';
    taskPumpCount = 0;
    taskPumpDown = false;
  }
  renderTaskCanvas();
}

function closeTaskModal() {
  activeTask = null;
  const modal = document.getElementById('task-modal');
  if (modal) modal.style.display = 'none';
}

function renderTaskCanvas() {
  const tc = document.getElementById('task-canvas');
  if (!tc || !activeTask) return;
  const g = tc.getContext('2d');
  g.clearRect(0, 0, tc.width, tc.height);
  g.fillStyle = '#0d0805';
  g.fillRect(0, 0, tc.width, tc.height);

  if (activeTask.type === 'wires') {
    const colors = ['#ef4444', '#38bdf8', '#facc15'];
    const rightOrder = [2, 0, 1];
    for (let i = 0; i < 3; i++) {
      const ly = 42 + i * 62;
      const ry = 42 + rightOrder.indexOf(i) * 62;
      g.fillStyle = colors[i];
      g.fillRect(24, ly - 12, 34, 24);
      g.fillRect(342, ry - 12, 34, 24);
      if (taskWireConns[i]) {
        g.strokeStyle = colors[i];
        g.lineWidth = 7;
        g.beginPath(); g.moveTo(58, ly); g.lineTo(342, ry); g.stroke();
      }
    }
  } else if (activeTask.type === 'pump') {
    g.fillStyle = '#291c11';
    g.fillRect(175, 30, 50, 150);
    const handleY = taskPumpDown ? 145 : 48;
    g.fillStyle = '#e59819';
    g.fillRect(140, handleY, 120, 24);
    g.fillStyle = '#fff';
    g.font = 'bold 16px monospace';
    g.textAlign = 'center';
    g.fillText(`PUMPS: ${taskPumpCount} / 5`, 200, 198);
  }
}

const taskCanvasEl = document.getElementById('task-canvas');
if (taskCanvasEl) {
  taskCanvasEl.addEventListener('mousedown', (e) => {
    if (!activeTask) return;
    const rect = taskCanvasEl.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * taskCanvasEl.width;
    const y = ((e.clientY - rect.top) / rect.height) * taskCanvasEl.height;
    if (activeTask.type === 'wires') {
      for (let i = 0; i < 3; i++) {
        const ly = 42 + i * 62;
        if (x < 85 && Math.abs(y - ly) < 24 && !taskWireConns[i]) taskWireDrag = i;
      }
    } else if (activeTask.type === 'pump') {
      if (!taskPumpDown && y < 105) {
        taskPumpDown = true;
        renderTaskCanvas();
      } else if (taskPumpDown && y >= 105) {
        taskPumpDown = false;
        taskPumpCount++;
        renderTaskCanvas();
        if (taskPumpCount >= 5) completeTask(activeTask, player);
      }
    }
  });

  taskCanvasEl.addEventListener('mouseup', (e) => {
    if (!activeTask || activeTask.type !== 'wires' || taskWireDrag === -1) return;
    const rect = taskCanvasEl.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * taskCanvasEl.width;
    const y = ((e.clientY - rect.top) / rect.height) * taskCanvasEl.height;
    const rightOrder = [2, 0, 1];
    const targetY = 42 + rightOrder.indexOf(taskWireDrag) * 62;
    if (x > 315 && Math.abs(y - targetY) < 28) {
      taskWireConns[taskWireDrag] = true;
      if (taskWireConns.every(Boolean)) completeTask(activeTask, player);
    }
    taskWireDrag = -1;
    renderTaskCanvas();
  });
}

// ============================================================================
// BOT AI (Class-Specific Brains)
// ============================================================================
function updateBotAI(bot, dt) {
  if (bot.dead) return;
  const cfg = CLASSES[bot.classKey];
  bot.botThinkTimer -= dt;

  // Find nearest visible enemy
  let nearestEnemy = null;
  let bestEnemyDist = 560;
  for (const other of entities) {
    if (other.dead || other.team === bot.team) continue;
    const d = Math.hypot(other.x - bot.x, other.y - bot.y);
    if (d < bestEnemyDist && (bot.classKey === 'spotlight' || hasLineOfSight(bot.x, bot.y, other.x, other.y))) {
      bestEnemyDist = d;
      nearestEnemy = other;
    }
  }

  // Medic priority: revive dead teammate within range
  if (bot.classKey === 'medic' && !nearestEnemy) {
    for (const ally of entities) {
      if (!ally.dead || ally.team !== bot.team || ally.id === bot.id) continue;
      const d = Math.hypot(ally.x - bot.x, ally.y - bot.y);
      if (d < 420) {
        bot.angle = Math.atan2(ally.y - bot.y, ally.x - bot.x);
        if (d > TILE_SIZE * 0.9) {
          bot.vx = Math.cos(bot.angle) * cfg.speed;
          bot.vy = Math.sin(bot.angle) * cfg.speed;
        } else {
          bot.vx = 0; bot.vy = 0;
          useHammerOrUltraKit(bot, ally.x, ally.y, dt);
        }
        return;
      }
    }
  }

  // Non-digger bots solve nearby uncovered tasks
  if (bot.classKey !== 'digger' && !nearestEnemy) {
    const nearT = getNearbyTask(bot);
    if (nearT) {
      completeTask(nearT, bot);
    }
  }

  if (nearestEnemy) {
    const rawAng = Math.atan2(nearestEnemy.y - bot.y, nearestEnemy.x - bot.x);
    if (bot.classKey === 'spotlight') {
      // Spotlight bot telegraphs with distance-based shake
      bot.spotlightActive = true;
      bot.botTelegraph += dt;
      const shakeAmt = Math.min(0.22, (bestEnemyDist / 900) * 0.18);
      bot.botShakeOffset = Math.sin(performance.now() * 0.025) * shakeAmt;
      bot.angle = rawAng + bot.botShakeOffset;
      bot.vx = 0; bot.vy = 0;
      if (bot.botTelegraph >= 0.95) {
        fireWeapon(bot);
        bot.botTelegraph = 0;
        bot.spotlightActive = false;
      }
      return;
    }

    bot.angle = rawAng;
    const idealDist = bot.classKey === 'digger' ? 95 : 230;
    if (bestEnemyDist > idealDist) {
      bot.vx = Math.cos(bot.angle) * cfg.speed;
      bot.vy = Math.sin(bot.angle) * cfg.speed;
    } else {
      bot.vx = -Math.sin(bot.angle) * cfg.speed * 0.6;
      bot.vy = Math.cos(bot.angle) * cfg.speed * 0.6;
    }

    if (bot.classKey === 'digger' && bestEnemyDist < 68) {
      useDigTool(bot, nearestEnemy.x, nearestEnemy.y);
    } else {
      fireWeapon(bot);
    }
  } else {
    bot.spotlightActive = false;
    bot.botTelegraph = 0;
    if (bot.botThinkTimer <= 0) {
      bot.botThinkTimer = 0.7 + Math.random() * 0.8;
      const targetX = bot.team === 'blue' ? (COLS - 6) * TILE_SIZE : 6 * TILE_SIZE;
      const targetY = (4 + Math.random() * (ROWS - 8)) * TILE_SIZE;
      bot.botAngle = Math.atan2(targetY - bot.y, targetX - bot.x) + (Math.random() - 0.5) * 1.1;
    }
    bot.angle = bot.botAngle;
    bot.vx = Math.cos(bot.angle) * cfg.speed * 0.85;
    bot.vy = Math.sin(bot.angle) * cfg.speed * 0.85;

    // Dig if blocked by dirt/ore ahead
    const aheadR = Math.floor((bot.y + Math.sin(bot.angle) * 44) / TILE_SIZE);
    const aheadC = Math.floor((bot.x + Math.cos(bot.angle) * 44) / TILE_SIZE);
    if (aheadR > 0 && aheadR < ROWS - 1 && aheadC > 0 && aheadC < COLS - 1) {
      const t = grid[aheadR][aheadC];
      if (t === 1 || t === 2 || t === 4 || t === 5) {
        useDigTool(bot, (aheadC + 0.5) * TILE_SIZE, (aheadR + 0.5) * TILE_SIZE);
      } else if (t === 7 && (bot.dirt > 0 || bot.metal > 0)) {
        // Bridge lava
        useHammerOrUltraKit(bot, (aheadC + 0.5) * TILE_SIZE, (aheadR + 0.5) * TILE_SIZE, dt);
      }
    }
  }
}

// ============================================================================
// MAIN UPDATE LOOP
// ============================================================================
function update(dt) {
  if (!player) return;

  matchTime = Math.max(0, matchTime - dt);

  // Late-game Ore Mineralization & 6-Minute Lava Encroachment (preserving Connor's 3x3 safe zones)
  oreRegenTimer -= dt;
  if (oreRegenTimer <= 0) {
    oreRegenTimer = 24;
    for (let tries = 0; tries < 25; tries++) {
      const rr = 2 + Math.floor(Math.random() * (ROWS - 4));
      const cc = 2 + Math.floor(Math.random() * (COLS - 4));
      if (grid[rr][cc] === 1 && !hiddenLava[rr][cc]) {
        grid[rr][cc] = 2;
        tileHp[rr][cc] = 10;
        tileMaxHp[rr][cc] = 10;
        break;
      }
    }
  }

  // After 6 minutes elapsed (matchTime <= 24 * 60), tunnels slowly encroach with lava from edges
  if (matchTime <= 24 * 60) {
    lavaEncroachTimer -= dt;
    if (lavaEncroachTimer <= 0) {
      lavaEncroachTimer = 11;
      for (let tries = 0; tries < 40; tries++) {
        const rr = 3 + Math.floor(Math.random() * (ROWS - 6));
        const cc = 6 + Math.floor(Math.random() * (COLS - 12));
        if (grid[rr][cc] !== 0) continue;

        // Keep Connor's Workshop 3x3 chambers clear of lava!
        let nearConnor = false;
        if (typeof AttachmentSystem !== 'undefined') {
          for (const w of AttachmentSystem.workshops) {
            if (Math.abs(rr - w.row) <= 1 && Math.abs(cc - w.col) <= 1) {
              nearConnor = true;
              break;
            }
          }
        }
        if (nearConnor) continue;

        // Prefer dead-ends / edges touching solid rock
        let solidNeighbors = 0;
        if (grid[rr - 1][cc] !== 0) solidNeighbors++;
        if (grid[rr + 1][cc] !== 0) solidNeighbors++;
        if (grid[rr][cc - 1] !== 0) solidNeighbors++;
        if (grid[rr][cc + 1] !== 0) solidNeighbors++;
        if (solidNeighbors >= 2) {
          grid[rr][cc] = 7;
          spawnParticles((cc + 0.5) * TILE_SIZE, (rr + 0.5) * TILE_SIZE, '#f97316', 8, 90);
          break;
        }
      }
    }
  }

  // Completed tasks break open again after decay timer
  for (const t of tasks) {
    if (t.completed && t.decayTimer > 0) {
      t.decayTimer -= dt;
      if (t.decayTimer <= 0) {
        t.completed = false;
      }
    }
  }

  // Player Movement & Input
  if (!player.dead) {
    const cfg = CLASSES[player.classKey];
    let ix = 0, iy = 0;
    if (keys['w'] || keys['arrowup']) iy -= 1;
    if (keys['s'] || keys['arrowdown']) iy += 1;
    if (keys['a'] || keys['arrowleft']) ix -= 1;
    if (keys['d'] || keys['arrowright']) ix += 1;

    if (typeof MobileControls !== 'undefined' && MobileControls.enabled) {
      ix += MobileControls.moveX;
      iy += MobileControls.moveY;
    }

    const mag = Math.hypot(ix, iy);
    if (mag > 0) {
      ix /= mag;
      iy /= mag;
    }

    player.sneaking = !!(keys['shift'] || (typeof MobileControls !== 'undefined' && MobileControls.sneakToggle));
    let spd = cfg.speed;
    if (player.ssodaTimer > 0) spd *= 1.38;
    if (player.sneaking) spd *= 0.58;

    player.vx = ix * spd;
    player.vy = iy * spd;

    // Aim angle
    if (typeof MobileControls !== 'undefined' && MobileControls.enabled && MobileControls.aimActive) {
      player.angle = MobileControls.aimAngle;
      mouse.worldX = player.x + Math.cos(player.angle) * 260;
      mouse.worldY = player.y + Math.sin(player.angle) * 260;
    } else {
      mouse.worldX = camera.x + (mouse.x - canvas.width / 2) / camera.zoom;
      mouse.worldY = camera.y + (mouse.y - canvas.height / 2) / camera.zoom;
      player.angle = Math.atan2(mouse.worldY - player.y, mouse.worldX - player.x);
    }

    // RMB Zoom / Spotlight / Binoculars / Over-wall Grenade Lob
    const rmbActive = mouse.rmbDown || (typeof MobileControls !== 'undefined' && MobileControls.enabled && MobileControls.rmbToggle);
    const selUtil = player.utils[player.selectedUtilIdx];

    if (rmbActive && activeSlot === 0 && player.classKey === 'spotlight' && player.spotlightFuel > 0) {
      player.spotlightActive = true;
      player.spotlightFuel = Math.max(0, player.spotlightFuel - dt);
      camera.zoom += (0.62 - camera.zoom) * 0.12;
      if (player.spotlightFuel <= 0) {
        player.spotlightActive = false;
        if (typeof MobileControls !== 'undefined') MobileControls.rmbToggle = false;
      }
    } else if (rmbActive && activeSlot === 3 && selUtil && selUtil.id === 'binoculars') {
      player.spotlightActive = false;
      selUtil.fuel = Math.max(0, (selUtil.fuel ?? 10.0) - dt);
      camera.zoom += (0.58 - camera.zoom) * 0.12;
      if (selUtil.fuel <= 0) {
        // Binoculars shatter & knock you violently backwards!
        player.utils.splice(player.selectedUtilIdx, 1);
        if (player.selectedUtilIdx >= player.utils.length) player.selectedUtilIdx = Math.max(0, player.utils.length - 1);
        player.x -= Math.cos(player.angle) * 44;
        player.y -= Math.sin(player.angle) * 44;
        camera.shake = 10;
        spawnParticles(player.x, player.y, '#38bdf8', 16, 180);
        addFeed('Binoculars shattered! Knocked backwards!', '#38bdf8');
        if (typeof MobileControls !== 'undefined') MobileControls.rmbToggle = false;
        renderHotbar();
      }
    } else if (rmbActive && activeSlot === 3 && isGrenadeItem(selUtil)) {
      // Zoom out to aim grenade over walls
      player.spotlightActive = false;
      camera.zoom += (0.64 - camera.zoom) * 0.12;
    } else {
      player.spotlightActive = false;
      if (!rmbActive && player.classKey === 'spotlight') {
        player.spotlightFuel = Math.min(4.0, player.spotlightFuel + dt * 0.65);
      }
      camera.zoom += (1.0 - camera.zoom) * 0.15;
    }

    // Continuous LMB hold actions
    const lmbActive = mouse.down || (typeof MobileControls !== 'undefined' && MobileControls.enabled && MobileControls.aimActive);
    if (lmbActive && !isModalOpen()) {
      if (activeSlot === 0) fireWeapon(player);
      else if (activeSlot === 1) useDigTool(player, mouse.worldX, mouse.worldY);
      else if (activeSlot === 2) useHammerOrUltraKit(player, mouse.worldX, mouse.worldY, dt);
      else if (activeSlot === 3 && isGrenadeItem(selUtil) && grenadePrimedOnDown) {
        grenadeHoldTime += dt;
      }
    }
  } else {
    player.vx = 0;
    player.vy = 0;
    player.spotlightActive = false;
    camera.zoom += (1.0 - camera.zoom) * 0.15;
  }

  // Update all entities
  for (const ent of entities) {
    if (ent.weaponTimer > 0) ent.weaponTimer -= dt;
    if (ent.toolTimer > 0) ent.toolTimer -= dt;
    if (ent.swingAnim > 0) ent.swingAnim -= dt;
    if (ent.muzzleFlash > 0) ent.muzzleFlash -= dt;
    if (ent.ssodaTimer > 0) ent.ssodaTimer -= dt;

    if (ent.dead) {
      ent.respawnTimer -= dt;
      if (ent.respawnTimer <= 0) {
        const cfg = CLASSES[ent.classKey];
        const sp = getSpawnCoords(ent.team);
        ent.x = sp.x;
        ent.y = sp.y;
        ent.dead = false;
        ent.reviveCount = 0;
        ent.reviveProgress = 0;
        ent.maxHp = cfg.maxHp;
        ent.hp = cfg.maxHp;
      }
      continue;
    }

    if (!ent.isPlayer) {
      updateBotAI(ent, dt);
    }

    moveEntityWithCollisions(ent, dt);

    // Poison damage over time
    if (ent.poisonTimer > 0) {
      ent.poisonTimer -= dt;
      damageEntity(ent, ent.poisonDps * dt, null, true);
    }

    // FyreWreck 5s countdown explosion
    if (ent.fyrewreckTimer > 0) {
      ent.fyrewreckTimer -= dt;
      if (ent.fyrewreckTimer <= 0) {
        spawnParticles(ent.x, ent.y, '#f97316', 24, 240);
        if (typeof SoundSystem !== 'undefined' && player) SoundSystem.playExplosion(ent, player.x, player.y);
        for (const other of entities) {
          if (other.dead) continue;
          if (Math.hypot(other.x - ent.x, other.y - ent.y) <= 135) {
            damageEntity(other, 85, ent.fyrewreckAttacker);
          }
        }
      }
    }

    // Lava & Fragile Dirt Floor hazard checks
    const tr = Math.floor(ent.y / TILE_SIZE);
    const tc = Math.floor(ent.x / TILE_SIZE);
    if (tr >= 0 && tr < ROWS && tc >= 0 && tc < COLS) {
      const tile = grid[tr][tc];
      if (tile === 7) {
        damageEntity(ent, 30 * dt, null, true);
      } else if (tile === 6) {
        // Dirt floor over lava degrades over 30 footsteps
        if (Math.hypot(ent.vx, ent.vy) > 20) {
          dirtFloorSteps[tr][tc] += dt * 4.5;
          if (dirtFloorSteps[tr][tc] >= 30) {
            grid[tr][tc] = 7;
            spawnParticles((tc + 0.5) * TILE_SIZE, (tr + 0.5) * TILE_SIZE, '#f97316', 10, 120);
          }
        }
      }
    }
  }

  // Update Projectiles
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;

    const r = Math.floor(p.y / TILE_SIZE);
    const c = Math.floor(p.x / TILE_SIZE);
    if (p.life <= 0 || blocksBullets(r, c)) {
      if (r > 0 && r < ROWS - 1 && c > 0 && c < COLS - 1) {
        const t = grid[r][c];
        if (t === 4 || t === 5 || t === 8 || t === 9) {
          tileHp[r][c] -= p.dmg * 0.08;
          tileLastHit[r][c] = performance.now();
          if (tileHp[r][c] <= 0) grid[r][c] = 0;
        }
      }
      projectiles.splice(i, 1);
      continue;
    }

    for (const ent of entities) {
      if (ent.dead || ent.id === p.owner.id) continue;
      if (Math.hypot(ent.x - p.x, ent.y - p.y) <= ent.radius + 5) {
        if (p.isMed && ent.team === p.team) {
          if (p.zombifier) {
            ent.maxHp = Math.max(90, ent.maxHp - 5);
            ent.hp = Math.min(ent.hp, ent.maxHp);
            ent.reviveCount = Math.max(1, ent.reviveCount);
            addFloatText(ent.x, ent.y - 22, 'ZOMBIFIED (90 MAX)', '#4ade80');
          } else {
            ent.hp = Math.min(ent.maxHp, ent.hp + 18);
            addFloatText(ent.x, ent.y - 22, '+18 HP', '#38bdf8');
            if (typeof SoundSystem !== 'undefined') SoundSystem.playHeal(ent);
          }
          projectiles.splice(i, 1);
          break;
        } else if (ent.team !== p.team) {
          damageEntity(ent, p.dmg, p.owner);
          if (p.isMed || p.salt) {
            ent.poisonTimer = 4.0;
            ent.poisonDps = 2;
          }
          if (p.zombifier) {
            ent.maxHp = Math.max(30, ent.maxHp - 15);
            ent.hp = Math.min(ent.hp, ent.maxHp);
            ent.reviveCount += 1;
          }
          if (p.fyrewreck) {
            ent.fyrewreckTimer = 5.0;
            ent.fyrewreckAttacker = p.owner;
            addFloatText(ent.x, ent.y - 34, 'FYREWRECK 5s!', '#f97316');
          }
          projectiles.splice(i, 1);
          break;
        }
      }
    }
  }

  // Update Grenades (Wall bouncing unless thrown over walls via RMB)
  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i];
    g.fuse -= dt;
    const nx = g.x + g.vx * dt;
    const ny = g.y + g.vy * dt;

    if (!g.overWalls) {
      const rx = Math.floor(g.y / TILE_SIZE);
      const cx = Math.floor(nx / TILE_SIZE);
      if (isSolidForMovement(rx, cx)) g.vx *= -0.75;
      else g.x = nx;

      const ry = Math.floor(ny / TILE_SIZE);
      const cy = Math.floor(g.x / TILE_SIZE);
      if (isSolidForMovement(ry, cy)) g.vy *= -0.75;
      else g.y = ny;

      g.vx *= 0.96;
      g.vy *= 0.96;
    } else {
      g.x = nx;
      g.y = ny;
    }

    if (g.fuse <= 0) {
      if (g.type === 'smoke') {
        smokes.push({ x: g.x, y: g.y, radius: 145, life: 14.0 });
        spawnParticles(g.x, g.y, '#94a3b8', 18, 130);
      } else if (g.type === 'he') {
        spawnParticles(g.x, g.y, '#f97316', 24, 230);
        if (typeof SoundSystem !== 'undefined') SoundSystem.playExplosion(g, player.x, player.y);
        for (const ent of entities) {
          if (!ent.dead && Math.hypot(ent.x - g.x, ent.y - g.y) <= 135) {
            damageEntity(ent, 70, g.owner);
          }
        }
      } else if (g.type === 'molly') {
        mollies.push({ x: g.x, y: g.y, radius: 115, life: 9.0 });
        spawnParticles(g.x, g.y, '#ef4444', 18, 150);
      }
      grenades.splice(i, 1);
    }
  }

  // Update Smokes & Mollies
  for (let i = smokes.length - 1; i >= 0; i--) {
    smokes[i].life -= dt;
    if (smokes[i].life <= 0) smokes.splice(i, 1);
  }
  for (let i = mollies.length - 1; i >= 0; i--) {
    const m = mollies[i];
    m.life -= dt;
    for (const ent of entities) {
      if (!ent.dead && Math.hypot(ent.x - m.x, ent.y - m.y) <= m.radius) {
        damageEntity(ent, 7 * dt, null, true);
      }
    }
    if (m.life <= 0) mollies.splice(i, 1);
  }

  // Update Rays, Particles & Floating Texts
  for (let i = rays.length - 1; i >= 0; i--) {
    rays[i].life -= dt;
    if (rays[i].life <= 0) rays.splice(i, 1);
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) particles.splice(i, 1);
  }
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y += ft.vy * dt;
    ft.life -= dt;
    if (ft.life <= 0) floatingTexts.splice(i, 1);
  }

  // Smooth Camera Follow + Shake
  camera.x += (player.x - camera.x) * 0.18;
  camera.y += (player.y - camera.y) * 0.18;
  if (camera.shake > 0) camera.shake = Math.max(0, camera.shake - dt * 28);

  if (typeof SoundSystem !== 'undefined') SoundSystem.update(dt);
  updateHUD();
}

// ============================================================================
// RENDERING (Chromebook Aesthetic, Strict Fog of War Occlusion & Hearing Ring)
// ============================================================================
function render() {
  if (!player) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#090604';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const shakeX = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake : 0;
  const shakeY = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake : 0;

  ctx.save();
  ctx.translate(canvas.width / 2 + shakeX, canvas.height / 2 + shakeY);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  // Visible tile bounds
  const halfW = (canvas.width / 2) / camera.zoom + TILE_SIZE;
  const halfH = (canvas.height / 2) / camera.zoom + TILE_SIZE;
  const startC = Math.max(0, Math.floor((camera.x - halfW) / TILE_SIZE));
  const endC = Math.min(COLS - 1, Math.ceil((camera.x + halfW) / TILE_SIZE));
  const startR = Math.max(0, Math.floor((camera.y - halfH) / TILE_SIZE));
  const endR = Math.min(ROWS - 1, Math.ceil((camera.y + halfH) / TILE_SIZE));

  const now = performance.now();

  // 1. Draw Underground Grid Tiles
  for (let r = startR; r <= endR; r++) {
    for (let c = startC; c <= endC; c++) {
      const t = grid[r][c];
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;

      if (t === 0) {
        ctx.fillStyle = '#1c130c';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = '#24180f';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, TILE_SIZE, TILE_SIZE);
      } else if (t === 1) {
        // Dirt
        ctx.fillStyle = '#4a321f';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = '#382516';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 2);
        // Simple Chromebook pebble dots
        ctx.fillStyle = '#362314';
        ctx.fillRect(x + 14, y + 18, 6, 6);
        ctx.fillRect(x + 50, y + 48, 7, 5);
      } else if (t === 2) {
        // Iron Ore (muted gray specks)
        ctx.fillStyle = '#4a321f';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(x + 16, y + 20, 14, 12);
        ctx.fillRect(x + 44, y + 44, 16, 12);
        ctx.fillRect(x + 46, y + 18, 10, 10);
      } else if (t === 3) {
        // Unbreakable Border
        ctx.fillStyle = '#18181b';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = '#27272a';
        ctx.strokeRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      } else if (t === 4) {
        // Placed Dirt Wall
        ctx.fillStyle = '#6b4423';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = '#2b1b0e';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      } else if (t === 5) {
        // Placed Dirt Window
        ctx.fillStyle = '#1c130c';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = '#6b4423';
        ctx.lineWidth = 8;
        ctx.strokeRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
        ctx.fillStyle = 'rgba(147, 197, 253, 0.22)';
        ctx.fillRect(x + 8, y + 8, TILE_SIZE - 16, TILE_SIZE - 16);
      } else if (t === 6) {
        // Fragile Dirt Floor over Lava (fades transparent as steps -> 30)
        const wear = Math.min(1, dirtFloorSteps[r][c] / 30);
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = `rgba(107, 68, 35, ${1 - wear * 0.78})`;
        ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      } else if (t === 7) {
        // Exposed Lava
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = '#facc15';
        const bub = Math.sin(now * 0.006 + r + c) * 4;
        ctx.beginPath();
        ctx.arc(x + 28 + bub, y + 32, 8, 0, Math.PI * 2);
        ctx.arc(x + 54 - bub, y + 52, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (t === 8) {
        // Placed Metal Wall
        ctx.fillStyle = '#475569';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 3, y + 3, TILE_SIZE - 6, TILE_SIZE - 6);
      } else if (t === 9) {
        // Placed Metal Window
        ctx.fillStyle = '#1c130c';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 8;
        ctx.strokeRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
        ctx.fillRect(x + 8, y + 8, TILE_SIZE - 16, TILE_SIZE - 16);
      } else if (t === 10) {
        // Permanent Metal Floor over Lava
        ctx.fillStyle = '#334155';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      }

      // Red damage tint on placed walls/windows when low HP
      if ((t === 4 || t === 5 || t === 8 || t === 9) && tileMaxHp[r][c] > 0) {
        const ratio = tileHp[r][c] / tileMaxHp[r][c];
        if (ratio < 0.7) {
          ctx.fillStyle = `rgba(220, 38, 38, ${(1 - ratio) * 0.48})`;
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        }
      }

      // Block HP bar (resets & vanishes after 1.2s of inactivity)
      if (tileHp[r][c] > 0 && tileHp[r][c] < tileMaxHp[r][c]) {
        if (now - tileLastHit[r][c] > 1200) {
          tileHp[r][c] = tileMaxHp[r][c];
        } else {
          const bw = TILE_SIZE - 16;
          const pct = Math.max(0, tileHp[r][c] / tileMaxHp[r][c]);
          ctx.fillStyle = '#000';
          ctx.fillRect(x + 8, y + 8, bw, 8);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(x + 9, y + 9, (bw - 2) * pct, 6);
        }
      }

      // Manual Hammer construction progress indicator
      const prog = buildProgress[r][c];
      if (prog) {
        ctx.strokeStyle = '#facc15';
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 6, y + 6, TILE_SIZE - 12, TILE_SIZE - 12);
        ctx.setLineDash([]);
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${prog.clicks}/${prog.req}`, x + TILE_SIZE / 2, y + TILE_SIZE / 2 + 4);
      }
    }
  }

  // Draw Spawn Levin Pads
  const blueSpX = 3.5 * TILE_SIZE;
  const blueSpY = (Math.floor(ROWS / 2) + 0.5) * TILE_SIZE;
  const redSpX = (COLS - 3.5) * TILE_SIZE;
  const redSpY = blueSpY;
  for (const sp of [{ x: blueSpX, y: blueSpY, c: '#38bdf8' }, { x: redSpX, y: redSpY, c: '#f87171' }]) {
    ctx.strokeStyle = sp.c;
    ctx.lineWidth = 2;
    ctx.strokeRect(sp.x - 24, sp.y - 24, 48, 48);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('LEVIN [G]', sp.x, sp.y + 34);
  }

  // Draw Uncovered Tasks
  for (const t of tasks) {
    if (grid[t.row][t.col] !== 0 && grid[t.row][t.col] !== 6 && grid[t.row][t.col] !== 10) continue;
    const tx = (t.col + 0.5) * TILE_SIZE;
    const ty = (t.row + 0.5) * TILE_SIZE;
    ctx.fillStyle = t.completed ? '#14532d' : '#78350f';
    ctx.fillRect(tx - 20, ty - 20, 40, 40);
    ctx.strokeStyle = t.completed ? '#4ade80' : '#facc15';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(tx - 20, ty - 20, 40, 40);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(t.completed ? 'OK' : `${t.type.toUpperCase()} [F]`, tx, ty + 4);
  }

  // Draw Connor's Workshops (buried arcane cracks + uncovered portal pads)
  if (typeof AttachmentSystem !== 'undefined') {
    AttachmentSystem.renderWorkshops(ctx, grid, TILE_SIZE);
  }

  // Draw Active Mollies
  for (const m of mollies) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.32)';
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Draw Players & Bots (BEFORE Fog of War + Strict Line-of-Sight Occlusion!)
  const inSpotlightXray = player.spotlightActive && !isInsideSmoke(player.x, player.y);

  for (const ent of entities) {
    // STRICT FOG OF WAR OCCLUSION: Never render enemies outside LoS unless Spotlight X-Ray is active
    if (!ent.isPlayer && ent.team !== player.team) {
      if (!inSpotlightXray) {
        const dist = Math.hypot(ent.x - player.x, ent.y - player.y);
        const maxSight = CLASSES[player.classKey].visionRange;
        if (dist > maxSight || !hasLineOfSight(player.x, player.y, ent.x, ent.y)) {
          continue;
        }
      } else if (isInsideSmoke(ent.x, ent.y)) {
        // Smoke Nades block even SP-07 Spotlight X-Ray!
        continue;
      }
    }

    ctx.save();
    ctx.translate(ent.x, ent.y);

    if (ent.dead) {
      // Dead body marker
      ctx.fillStyle = 'rgba(127, 29, 29, 0.85)';
      ctx.beginPath();
      ctx.arc(0, 0, ent.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#fecaca';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`DEAD ${ent.respawnTimer.toFixed(1)}s`, 0, -24);

      if (ent.reviveProgress > 0) {
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(-20, 22, 40 * (ent.reviveProgress / 2.0), 5);
      }
      ctx.restore();
      continue;
    }

    // Classic Chromebook Circle Body (turns progressively greener when resurrected!)
    let bodyFill = ent.team === 'blue' ? '#1d4ed8' : '#b91c1c';
    if (ent.reviveCount > 0) {
      const greenShift = Math.min(220, 110 + ent.reviveCount * 35);
      bodyFill = `rgb(35, ${greenShift}, 55)`;
    }

    ctx.fillStyle = bodyFill;
    ctx.beginPath();
    ctx.arc(0, 0, ent.radius, 0, Math.PI * 2);
    ctx.fill();

    // Class color ring
    ctx.strokeStyle = CLASSES[ent.classKey].color;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Aiming pointer line
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(ent.angle) * (ent.radius + 8), Math.sin(ent.angle) * (ent.radius + 8));
    ctx.stroke();

    // Swinging Shovel/Hammer arc
    if (ent.swingAnim > 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, ent.radius + 16, ent.angle - 0.8, ent.angle + 0.8);
      ctx.stroke();
    }

    // Name & HP bar above head
    ctx.fillStyle = '#e7dfd5';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(ent.name, 0, -28);

    const hpPct = Math.max(0, ent.hp / ent.maxHp);
    ctx.fillStyle = '#000';
    ctx.fillRect(-18, -24, 36, 5);
    ctx.fillStyle = ent.team === 'blue' ? '#4ade80' : '#f87171';
    ctx.fillRect(-17, -23, 34 * hpPct, 3);

    if (ent.fyrewreckTimer > 0) {
      ctx.fillStyle = '#f97316';
      ctx.fillText(`BOMB ${ent.fyrewreckTimer.toFixed(1)}s`, 0, 30);
    }

    ctx.restore();
  }

  // Draw Projectiles & Grenades
  for (const p of projectiles) {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const g of grenades) {
    ctx.fillStyle = g.type === 'smoke' ? '#94a3b8' : (g.type === 'he' ? '#f97316' : '#ef4444');
    ctx.beginPath();
    ctx.arc(g.x, g.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Raycast Polygon Fog of War (Skipped when Spotlight X-Ray is active outside smoke)
  if (!inSpotlightXray) {
    const sightDist = isInsideSmoke(player.x, player.y) ? 55 : CLASSES[player.classKey].visionRange;
    const rayCount = 140;
    const pts = [];
    for (let i = 0; i < rayCount; i++) {
      const a = (i / rayCount) * Math.PI * 2;
      pts.push(castVisionRay(player.x, player.y, a, sightDist));
    }

    ctx.save();
    ctx.fillStyle = 'rgba(6, 4, 3, 0.94)';
    ctx.beginPath();
    ctx.rect(camera.x - halfW - 100, camera.y - halfH - 100, halfW * 2 + 200, halfH * 2 + 200);
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = pts.length - 1; i >= 1; i--) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.closePath();
    ctx.fill('evenodd');
    ctx.restore();
  }

  // Draw Smoke Clouds on top of Fog
  for (const s of smokes) {
    ctx.fillStyle = 'rgba(148, 163, 184, 0.88)';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. SP-07 Crisp White Aim Line & Overhead Spotlight Circle (No Flashlight Cone)
  if (!player.dead && activeSlot === 0 && player.classKey === 'spotlight') {
    const lineEndX = player.x + Math.cos(player.angle) * 1250;
    const lineEndY = player.y + Math.sin(player.angle) * 1250;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(lineEndX, lineEndY);
    ctx.stroke();
    ctx.restore();
  }

  // Draw active Spotlight ground circles for all Spotlights (warning enemies!)
  for (const ent of entities) {
    if (ent.dead || !ent.spotlightActive) continue;
    const tx = ent.isPlayer ? mouse.worldX : ent.x + Math.cos(ent.angle) * 320;
    const ty = ent.isPlayer ? mouse.worldY : ent.y + Math.sin(ent.angle) * 320;
    if (isInsideSmoke(tx, ty)) continue;

    ctx.save();
    const grad = ctx.createRadialGradient(tx, ty, 6, tx, ty, 68);
    grad.addColorStop(0, 'rgba(254, 249, 195, 0.55)');
    grad.addColorStop(0.7, 'rgba(250, 204, 21, 0.24)');
    grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(tx, ty, 68, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tx, ty, 68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Grenade Aim Preview (0.6s LMB wall-bounce line or RMB over-wall landing circle)
  const selUtil = player.utils[player.selectedUtilIdx];
  const rmbActive = mouse.rmbDown || (typeof MobileControls !== 'undefined' && MobileControls.enabled && MobileControls.rmbToggle);
  if (!player.dead && activeSlot === 3 && isGrenadeItem(selUtil)) {
    if (rmbActive) {
      ctx.strokeStyle = '#facc15';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mouse.worldX, mouse.worldY, 45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (grenadePrimedOnDown && grenadeHoldTime >= 0.6) {
      // Simulate bounce trajectory
      let sx = player.x, sy = player.y;
      let svx = Math.cos(player.angle) * 540;
      let svy = Math.sin(player.angle) * 540;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      for (let step = 0; step < 36; step++) {
        const dtS = 0.03;
        const nx = sx + svx * dtS;
        const ny = sy + svy * dtS;
        if (isSolidForMovement(Math.floor(sy / TILE_SIZE), Math.floor(nx / TILE_SIZE))) svx *= -0.75;
        else sx = nx;
        if (isSolidForMovement(Math.floor(ny / TILE_SIZE), Math.floor(sx / TILE_SIZE))) svy *= -0.75;
        else sy = ny;
        svx *= 0.96; svy *= 0.96;
        ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }
  }

  // Draw SP-07 Beam Trails, Particles & Floating Texts
  for (const r of rays) {
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = Math.max(0, r.life / 0.28);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(r.x1, r.y1);
    ctx.lineTo(r.x2, r.y2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  for (const pt of particles) {
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }

  for (const ft of floatingTexts) {
    ctx.fillStyle = ft.color;
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(ft.text, ft.x, ft.y);
  }

  ctx.restore();

  // 5. Screen-Space Overlays: Fortnite-Style Radial Hearing Aid Ring & Binoculars Countdown
  if (typeof SoundSystem !== 'undefined' && player && !player.dead) {
    SoundSystem.renderHearingRing(ctx, canvas.width / 2, canvas.height / 2, !!player.hasHearingAid);
  }

  // Lower-center countdown bar ONLY when Binoculars are equipped in Slot [4]
  if (!player.dead && activeSlot === 3 && selUtil && selUtil.id === 'binoculars') {
    const fuel = selUtil.fuel ?? 10.0;
    const bw = 180;
    const bx = canvas.width / 2 - bw / 2;
    const by = canvas.height / 2 + 64;
    ctx.fillStyle = 'rgba(13, 8, 5, 0.85)';
    ctx.fillRect(bx - 4, by - 4, bw + 8, 22);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(bx, by, bw * (fuel / 10.0), 14);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`BINOCULARS: ${fuel.toFixed(1)}s`, canvas.width / 2, by + 11);
  }
}

function gameLoop(now) {
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;

  if (gameRunning) {
    update(dt);
    render();
  }
  requestAnimationFrame(gameLoop);
}

// ============================================================================
// HUD, HOTBAR, HAMMER MENU & MODAL INTERACTIONS
// ============================================================================
function isModalOpen() {
  return (
    (typeof ShopSystem !== 'undefined' && ShopSystem.isOpen()) ||
    (typeof AttachmentSystem !== 'undefined' && AttachmentSystem.isOpen()) ||
    !!activeTask
  );
}

function updateHUD() {
  if (!player) return;
  const cfg = CLASSES[player.classKey];
  document.getElementById('hud-class').textContent = cfg.name;
  document.getElementById('hud-class').style.color = cfg.color;

  const hpBar = document.getElementById('hp-bar');
  hpBar.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;

  document.getElementById('res-dirt').textContent = player.dirt;
  document.getElementById('res-metal').textContent = player.metal;
  document.getElementById('res-gold').textContent = player.gold;

  const mins = Math.floor(matchTime / 60);
  const secs = Math.floor(matchTime % 60);
  document.getElementById('match-timer').textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const fuelPill = document.getElementById('spotlight-fuel-pill');
  if (player.classKey === 'spotlight') {
    fuelPill.style.display = 'inline-flex';
    document.getElementById('spotlight-fuel').textContent = player.spotlightFuel.toFixed(1);
  } else {
    fuelPill.style.display = 'none';
  }

  const ssodaPill = document.getElementById('ssoda-pill');
  if (player.ssodaTimer > 0) {
    ssodaPill.style.display = 'inline-flex';
    document.getElementById('ssoda-sec').textContent = player.ssodaTimer.toFixed(1);
  } else {
    ssodaPill.style.display = 'none';
  }

  const modPill = document.getElementById('mod-pill');
  if (player.attachment) {
    modPill.style.display = 'inline-flex';
    const ch = player.attachment.charges > 0 ? ` (${player.attachment.charges})` : '';
    document.getElementById('hud-mod').textContent = `${player.attachment.name}${ch}`;
  } else {
    modPill.style.display = 'none';
  }

  const hearingPill = document.getElementById('hearing-pill');
  if (hearingPill) {
    hearingPill.style.display = player.hasHearingAid ? 'inline-flex' : 'none';
  }

  const banner = document.getElementById('respawn-banner');
  if (player.dead) {
    banner.style.display = 'block';
    document.getElementById('respawn-sec').textContent = Math.max(0, player.respawnTimer).toFixed(1);
  } else {
    banner.style.display = 'none';
  }
}

function renderHotbar() {
  if (!player) return;
  const cfg = CLASSES[player.classKey];
  const hb = document.getElementById('hotbar');
  hb.innerHTML = '';

  const curUtil = player.utils[player.selectedUtilIdx];
  const utilTitle = curUtil ? curUtil.name : 'Empty Belt';
  const utilSub = player.utils.length > 0 ? `[${player.selectedUtilIdx + 1}/${player.utils.length}] Press E` : 'Buy at Levin [G]';

  const slots = [
    { key: '[1]', name: cfg.weaponName, sub: cfg.weaponSub },
    { key: '[2]', name: cfg.toolName, sub: cfg.toolSub },
    { key: '[3]', name: cfg.hammerName, sub: cfg.hammerSub },
    { key: '[4]', name: utilTitle, sub: utilSub }
  ];

  slots.forEach((s, idx) => {
    const el = document.createElement('div');
    el.className = `slot ${activeSlot === idx ? 'active' : ''}`;
    el.innerHTML = `<div class="key">${s.key}</div><div class="name">${s.name}</div><div class="sub">${s.sub}</div>`;
    el.onclick = () => selectSlot(idx);
    hb.appendChild(el);
  });

  const hm = document.getElementById('hammer-menu');
  hm.style.display = (activeSlot === 2 && player.classKey !== 'medic') ? 'flex' : 'none';
}

function selectSlot(idx) {
  activeSlot = idx;
  renderHotbar();
  renderHammerMenu();
}

function renderHammerMenu() {
  if (!player) return;
  const cfg = CLASSES[player.classKey];
  const hm = document.getElementById('hammer-menu');
  if (!hm) return;

  hm.innerHTML = `
    <div class="mat-tabs">
      <button class="mat-tab ${buildMaterial === 'dirt' ? 'active' : ''}" ${!cfg.canBuildDirt ? 'disabled' : ''} onclick="setBuildMat('dirt')">DIRT (${player.dirt})</button>
      <button class="mat-tab ${buildMaterial === 'metal' ? 'active' : ''}" ${!cfg.canBuildMetal ? 'disabled' : ''} onclick="setBuildMat('metal')">METAL (${player.metal})</button>
    </div>
    <div class="piece-row">
      <button class="build-opt ${buildPiece === 'wall' ? 'active' : ''}" onclick="setBuildPiece('wall')">Wall (${cfg.buildClicks.wall})</button>
      <button class="build-opt ${buildPiece === 'window' ? 'active' : ''}" onclick="setBuildPiece('window')">Window (${cfg.buildClicks.window})</button>
      <button class="build-opt ${buildPiece === 'floor' ? 'active' : ''}" onclick="setBuildPiece('floor')">Floor (${cfg.buildClicks.floor})</button>
    </div>
  `;
}

function setBuildMat(m) {
  buildMaterial = m;
  renderHammerMenu();
}

function setBuildPiece(p) {
  buildPiece = p;
  renderHammerMenu();
}

function triggerInteractAction() {
  if (!player || player.dead) return;
  if (activeTask) {
    closeTaskModal();
    return;
  }
  if (typeof AttachmentSystem !== 'undefined' && AttachmentSystem.isOpen()) {
    AttachmentSystem.close();
    return;
  }

  // Check Connor's Workshop first
  if (typeof AttachmentSystem !== 'undefined') {
    const ws = AttachmentSystem.getNearbyWorkshop(player, grid, TILE_SIZE);
    if (ws) {
      AttachmentSystem.open(player, (att) => {
        addFeed(`Forged ${att.name} at Connor's Workshop!`, '#c084fc');
        updateHUD();
      });
      return;
    }
  }

  // Check nearby Task
  const t = getNearbyTask(player);
  if (t) {
    openTaskModal(t);
  }
}

function triggerShopAction() {
  if (!player || player.dead || typeof ShopSystem === 'undefined') return;
  if (ShopSystem.isOpen()) {
    ShopSystem.close();
    return;
  }
  const spawnTeam = isNearAnySpawn(player);
  if (!spawnTeam) {
    addFeed('Walk near Blue or Red spawn to trade with Levin!', '#facc15');
    return;
  }
  ShopSystem.open(player, spawnTeam !== player.team, () => {
    updateHUD();
    renderHotbar();
  });
}

function closeShopModal() {
  if (typeof ShopSystem !== 'undefined') ShopSystem.close();
}

function cycleUtilAction() {
  if (!player || player.utils.length === 0) return;
  player.selectedUtilIdx = (player.selectedUtilIdx + 1) % player.utils.length;
  renderHotbar();
}

// ============================================================================
// KEYBOARD & MOUSE LISTENERS
// ============================================================================
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys[k] = true;

  if (!gameRunning || !player) return;
  if (k === '1') selectSlot(0);
  else if (k === '2') selectSlot(1);
  else if (k === '3') selectSlot(2);
  else if (k === '4') selectSlot(3);
  else if (k === 'e') cycleUtilAction();
  else if (k === 'f') triggerInteractAction();
  else if (k === 'g') triggerShopAction();
  else if (k === 'c') openClassSelect();
  else if (k === 'm' && typeof MobileControls !== 'undefined') MobileControls.toggle();
  else if (k === 'q' && activeSlot === 2) {
    const cfg = CLASSES[player.classKey];
    if (buildMaterial === 'dirt' && cfg.canBuildMetal) setBuildMat('metal');
    else if (buildMaterial === 'metal' && cfg.canBuildDirt) setBuildMat('dirt');
  } else if (k === 'r' && activeSlot === 2) {
    const order = ['wall', 'window', 'floor'];
    setBuildPiece(order[(order.indexOf(buildPiece) + 1) % order.length]);
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = e.clientX - rect.left;
  mouse.y = e.clientY - rect.top;
});

canvas.addEventListener('mousedown', (e) => {
  if (!gameRunning || !player || player.dead || isModalOpen()) return;
  if (e.button === 0) {
    mouse.down = true;
    const selUtil = player.utils[player.selectedUtilIdx];
    if (activeSlot === 3 && selUtil) {
      if (isGrenadeItem(selUtil)) {
        grenadePrimedOnDown = true;
        grenadeHoldTime = 0;
      } else {
        grenadePrimedOnDown = false;
        useNonGrenadeUtil(player);
      }
    }
  } else if (e.button === 2) {
    mouse.rmbDown = true;
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) {
    if (gameRunning && player && !player.dead && activeSlot === 3 && grenadePrimedOnDown) {
      const selUtil = player.utils[player.selectedUtilIdx];
      if (isGrenadeItem(selUtil)) {
        throwGrenade(player, mouse.worldX, mouse.worldY, mouse.rmbDown);
      }
    }
    mouse.down = false;
    grenadePrimedOnDown = false;
    grenadeHoldTime = 0;
  } else if (e.button === 2) {
    mouse.rmbDown = false;
  }
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
