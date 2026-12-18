let state = {
  modeKey: "training", isLocal: false, botProfile: null, customBotConfig: null,
  botElo: 100, maxRounds: 3, currentRound: 1,
  playerScore: 0, botScore: 0, playerPoints: 15, botPoints: 15,
  mods: { trainer: false, rapid: false, infinite: false },
  phase: "buy", buySide: "player", turn: "player", turnCount: 1,
  walls: [], tileColors: [], pieces: [],
  playerRosterHistory: [], botRosterHistory: [],
  roundStats: { player: { pawnsReachedEndCount: 0, earlyRookKillsCount: 0 }, bot: { pawnsReachedEndCount: 0, earlyRookKillsCount: 0 } },
  selectedShopType: "pawn", selectedPieceId: null, spectatedPieceId: null,
  validMoves: [], lastMove: null, deathMarker: null, zoomLevel: 1.35,
  arrows: [], highlights: [], rightDragStart: null, rightDragCurrent: null,
  undoStack: [], rapidSeconds: 60, rapidTimerId: null, botTimeoutId: null
};

let activeMobileGameTab = "board";
let activeMobileEditorTab = "board";

function isMobileLayout() {
  return window.innerWidth <= 820;
}

function switchMobileGameTab(tab) {
  activeMobileGameTab = tab;
  const boardPane = document.getElementById("pane-board");
  const menuPane = document.getElementById("pane-menu");
  const btnBoard = document.getElementById("tab-btn-board");
  const btnMenu = document.getElementById("tab-btn-menu");
  if (!boardPane || !menuPane) return;

  if (!isMobileLayout()) {
    boardPane.classList.remove("mobile-hidden");
    menuPane.classList.remove("mobile-hidden");
    return;
  }

  if (tab === "board") {
    boardPane.classList.remove("mobile-hidden");
    menuPane.classList.add("mobile-hidden");
    btnBoard?.classList.add("active");
    btnMenu?.classList.remove("active");
  } else {
    boardPane.classList.add("mobile-hidden");
    menuPane.classList.remove("mobile-hidden");
    btnMenu?.classList.add("active");
    btnBoard?.classList.remove("active");
  }
}

function switchMobileEditorTab(tab) {
  activeMobileEditorTab = tab;
  const boardPane = document.getElementById("editor-board-pane");
  const toolsPane = document.getElementById("editor-tools-pane");
  const btnBoard = document.getElementById("ed-tab-board");
  const btnTools = document.getElementById("ed-tab-tools");
  if (!boardPane || !toolsPane) return;

  if (!isMobileLayout()) {
    boardPane.classList.remove("mobile-hidden");
    toolsPane.classList.remove("mobile-hidden");
    return;
  }

  if (tab === "board") {
    boardPane.classList.remove("mobile-hidden");
    toolsPane.classList.add("mobile-hidden");
    btnBoard?.classList.add("active");
    btnTools?.classList.remove("active");
  } else {
    boardPane.classList.add("mobile-hidden");
    toolsPane.classList.remove("mobile-hidden");
    btnTools?.classList.add("active");
    btnBoard?.classList.remove("active");
  }
}

window.addEventListener("resize", () => {
  switchMobileGameTab(activeMobileGameTab);
  switchMobileEditorTab(activeMobileEditorTab);
});

function syncModifierUI() {
  const mods = getActiveModifiers();
  document.getElementById("mod-card-trainer").classList.toggle("active", mods.trainer);
  document.getElementById("mod-card-rapid").classList.toggle("active", mods.rapid);
  document.getElementById("mod-card-infinite").classList.toggle("active", mods.infinite);
  refreshMenuEloDisplay();
}

function refreshMenuEloDisplay() {
  const elo = getPlayerElo();
  const mods = getActiveModifiers();
  const mult = getEloMultiplier(mods);
  document.getElementById("menu-player-elo").textContent = elo;
  document.getElementById("menu-elo-mult").textContent = mods.trainer ? "Trainer: 0x Elo" : `${mult}x Elo`;
  ["training", "casual", "competitive"].forEach(k => {
    const gain = calculateModeEloGain(k, elo, mods);
    document.getElementById(`elo-gain-${k}`).textContent = gain === 0 ? "0 Elo" : `+${gain} Elo`;
  });
  if (typeof renderCustomBotsRoster === "function") renderCustomBotsRoster();
}

function clearTimers() {
  if (state.rapidTimerId) { clearInterval(state.rapidTimerId); state.rapidTimerId = null; }
  if (state.botTimeoutId) { clearTimeout(state.botTimeoutId); state.botTimeoutId = null; }
}

function startGame(modeKey) {
  clearTimers();
  const cfg = MODES[modeKey];
  const mods = getActiveModifiers();
  const elo = cfg.minElo === cfg.maxElo ? cfg.minElo : Math.floor(Math.random() * (cfg.maxElo - cfg.minElo + 1)) + cfg.minElo;

  state = {
    modeKey, isLocal: cfg.isLocal, botProfile: null, customBotConfig: null,
    botElo: elo, maxRounds: cfg.rounds, currentRound: 1,
    playerScore: 0, botScore: 0, playerPoints: 15, botPoints: 15, mods,
    phase: "buy", buySide: "player", turn: "player", turnCount: 1,
    walls: [], tileColors: [], pieces: [],
    playerRosterHistory: [], botRosterHistory: [],
    roundStats: { player: { pawnsReachedEndCount: 0, earlyRookKillsCount: 0 }, bot: { pawnsReachedEndCount: 0, earlyRookKillsCount: 0 } },
    selectedShopType: "pawn", selectedPieceId: null, spectatedPieceId: null,
    validMoves: [], lastMove: null, deathMarker: null, zoomLevel: cfg.isLocal ? 1.0 : 1.35,
    arrows: [], highlights: [], rightDragStart: null, rightDragCurrent: null,
    undoStack: [], rapidSeconds: 60, rapidTimerId: null, botTimeoutId: null
  };

  document.getElementById("menu-screen").style.display = "none";
  document.getElementById("editor-screen").style.display = "none";
  document.getElementById("game-screen").style.display = "flex";
  document.getElementById("hud-bar").style.display = "flex";
  document.getElementById("btn-zoom").textContent = state.zoomLevel > 1 ? "🔍 Zoom: Tactical (1.35x)" : "🗺️ Zoom: Full Map (1.0x)";
  setupRound();
}

function returnToMenu() {
  clearTimers();
  document.getElementById("menu-screen").style.display = "block";
  document.getElementById("editor-screen").style.display = "none";
  document.getElementById("game-screen").style.display = "none";
  document.getElementById("hud-bar").style.display = "none";
  document.getElementById("modal-overlay").style.display = "none";
  refreshMenuEloDisplay();
}

function buildRandomWallsMatrix() {
  const walls = Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(false));
  const numStructures = 7 + Math.floor(Math.random() * 5);
  for (let i = 0; i < numStructures; i++) {
    const r = 2 + Math.floor(Math.random() * 4);
    const c = 1 + Math.floor(Math.random() * (BOARD_SIZE - 2));
    const shape = Math.floor(Math.random() * 3);
    const coords = shape === 0 ? [[r, c], [r, Math.min(BOARD_SIZE - 2, c + 1)]]
                 : shape === 1 ? [[r, c], [Math.min(5, r + 1), c]]
                 : [[r, c], [r, Math.min(BOARD_SIZE - 2, c + 1)], [Math.min(5, r + 1), c]];
    for (const [wr, wc] of coords) {
      walls[wr][wc] = true;
      walls[BOARD_SIZE - 1 - wr][BOARD_SIZE - 1 - wc] = true;
    }
  }
  for (let r = 2; r <= 9; r++) { walls[r][0] = false; walls[r][BOARD_SIZE - 1] = false; }
  return walls;
}

function generateMap() {
  if (customMap.enabled) {
    state.walls = customMap.walls.map(row => [...row]);
    state.tileColors = customMap.tileColors.map(row => [...row]);
  } else {
    state.walls = buildRandomWallsMatrix();
    state.tileColors = Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null));
  }
}

function setupRound() {
  clearTimers();
  generateMap();
  state.phase = "buy";
  state.buySide = "player";
  state.turn = "player";
  state.turnCount = 1;
  state.pieces = [];
  state.playerRosterHistory = [];
  state.botRosterHistory = [];
  state.roundStats = { player: { pawnsReachedEndCount: 0, earlyRookKillsCount: 0 }, bot: { pawnsReachedEndCount: 0, earlyRookKillsCount: 0 } };
  state.selectedPieceId = null;
  state.spectatedPieceId = null;
  state.validMoves = [];
  state.lastMove = null;
  state.deathMarker = null;
  state.arrows = [];
  state.highlights = [];
  state.undoStack = [];
  state.rapidSeconds = 60;
  state.selectedShopType = "pawn";

  document.getElementById("buy-panel").style.display = "flex";
  document.getElementById("combat-panel").style.display = "none";
  document.getElementById("combat-log").innerHTML = "";
  document.getElementById("trainer-feedback-banner").style.display = "none";
  document.getElementById("btn-trainer-undo").style.display = state.mods.trainer ? "block" : "none";

  const tabMenuBtn = document.getElementById("tab-btn-menu");
  if (tabMenuBtn) tabMenuBtn.textContent = "🛒 Buy Menu";
  switchMobileGameTab("menu");

  const clockEl = document.getElementById("hud-clock");
  if (state.mods.rapid) {
    clockEl.style.display = "inline-block";
    updateClockDisplay();
  } else {
    clockEl.style.display = "none";
  }

  if (state.isLocal) {
    document.getElementById("phase-text").textContent = "P1 BUY PHASE: Deploy 5 pieces";
    document.getElementById("buy-panel-heading").textContent = "🛒 P1 Buy Menu (Deploy 5)";
    addLog(`Round ${state.currentRound} • Local 1v1 (Full Map • No Perks).`, "log-sys");
  } else {
    const botLabel = state.customBotConfig ? `${state.customBotConfig.name} (${state.botElo} Elo)` : `Bot: ${state.botElo} Elo`;
    document.getElementById("phase-text").textContent = "BUY PHASE: Deploy all 5 pieces";
    document.getElementById("buy-panel-heading").textContent = "🛒 Buy Menu (Must Deploy 5)";
    addLog(`Round ${state.currentRound} • ${botLabel}.`, "log-sys");
  }

  updateHUD();
  renderShop();
  renderBoard();
  renderArrows();
  focusCameraOn(BOARD_SIZE - 2, BOARD_SIZE / 2);
}

function getActiveBuyPoints() { return state.buySide === "player" ? state.playerPoints : state.botPoints; }
function setActiveBuyPoints(v) { if (state.buySide === "player") state.playerPoints = v; else state.botPoints = v; }

function updateBuyTierSign() {
  const sign = document.getElementById("buy-tier-sign");
  if (!sign) return;
  const sidePieces = state.pieces.filter(p => p.owner === state.buySide);
  const spent = sidePieces.reduce((sum, p) => sum + PIECE_DEFS[p.type].cost, 0);

  sign.className = "buy-tier-sign";
  if (spent === 0) {
    sign.classList.add("tier-full-eco");
    sign.textContent = `FULL ECO: ${spent} pts Spent`;
  } else if (spent <= 3) {
    sign.classList.add("tier-eco");
    sign.textContent = `ECO: ${spent} pts Spent`;
  } else if (spent <= 9) {
    sign.classList.add("tier-force");
    sign.textContent = `FORCE BUY: ${spent} pts Spent`;
  } else {
    sign.classList.add("tier-full-buy");
    sign.textContent = `FULL BUY: ${spent} pts Spent`;
  }
}

function renderShop() {
  const shopGrid = document.getElementById("shop-grid");
  shopGrid.innerHTML = "";
  const sidePieces = state.pieces.filter(p => p.owner === state.buySide);
  const atMax = sidePieces.length >= REQUIRED_PIECES;
  const budget = getActiveBuyPoints();

  Object.entries(PIECE_DEFS).forEach(([type, def]) => {
    const disabled = atMax || budget < def.cost;
    const item = document.createElement("div");
    item.className = `shop-item ${state.selectedShopType === type && !disabled ? "active-buy" : ""} ${disabled ? "disabled" : ""}`;
    item.onclick = () => {
      if (!disabled) {
        state.selectedShopType = type;
        renderShop();
        if (isMobileLayout()) switchMobileGameTab("board");
      }
    };
    item.innerHTML = `
      <div class="shop-info">
        <div class="shop-icon">${def.symbol}</div>
        <div>
          <div class="shop-name">${def.name}</div>
          <div class="shop-desc">${state.isLocal ? def.noPerkDesc : def.desc}</div>
        </div>
      </div>
      <div class="shop-cost">${def.cost === 0 ? "FREE (0)" : def.cost + " PTS"}</div>
    `;
    shopGrid.appendChild(item);
  });

  updateBuyTierSign();

  const rosterBar = document.getElementById("roster-bar");
  rosterBar.innerHTML = "";
  sidePieces.forEach(p => {
    const def = PIECE_DEFS[p.type];
    const chip = document.createElement("div");
    chip.className = "roster-chip";
    chip.innerHTML = `<span>${def.symbol} ${def.name}</span> <button onclick="refundPiece('${p.id}')">×</button>`;
    rosterBar.appendChild(chip);
  });

  document.getElementById("roster-count").textContent = `${sidePieces.length} / ${REQUIRED_PIECES}`;
  const readyBtn = document.getElementById("btn-ready");
  if (sidePieces.length < REQUIRED_PIECES) {
    readyBtn.disabled = true;
    readyBtn.textContent = `Deploy ${REQUIRED_PIECES - sidePieces.length} More`;
  } else {
    readyBtn.disabled = false;
    readyBtn.textContent = (state.isLocal && state.buySide === "player") ? "Lock In P1 → P2 Buy" : "Lock In & Start (5/5)";
  }
}

function deployBuyPiece(r, c) {
  if (state.phase !== "buy") return;
  if (state.buySide === "player" && r < BOARD_SIZE - 2) return addLog("Deploy P1 pieces in the blue bottom rows!", "log-sys");
  if (state.buySide === "bot" && r > 1) return addLog("Deploy P2 pieces in the orange top rows!", "log-sys");
  if (state.walls[r][c] || getPieceAt(r, c)) return;

  const sidePieces = state.pieces.filter(p => p.owner === state.buySide);
  if (sidePieces.length >= REQUIRED_PIECES) return;

  const def = PIECE_DEFS[state.selectedShopType];
  const budget = getActiveBuyPoints();
  if (!def || budget < def.cost) return;

  setActiveBuyPoints(budget - def.cost);
  const np = { id: (state.buySide === "player" ? "p_" : "b_") + Math.random().toString(36).slice(2, 8), owner: state.buySide, type: state.selectedShopType, r, c, reachedEnd: false };
  state.pieces.push(np);
  state.spectatedPieceId = np.id;
  if (getActiveBuyPoints() < PIECE_DEFS[state.selectedShopType].cost) state.selectedShopType = "pawn";

  updateHUD(); renderShop(); renderBoard();
  if (isMobileLayout() && state.pieces.filter(p => p.owner === state.buySide).length >= REQUIRED_PIECES) {
    switchMobileGameTab("menu");
  }
}

function refundPiece(id) {
  if (state.phase !== "buy") return;
  const idx = state.pieces.findIndex(p => p.id === id && p.owner === state.buySide);
  if (idx !== -1) {
    setActiveBuyPoints(getActiveBuyPoints() + PIECE_DEFS[state.pieces[idx].type].cost);
    state.pieces.splice(idx, 1);
    updateHUD(); renderShop(); renderBoard();
  }
}

function clearPurchases() {
  if (state.phase !== "buy") return;
  const sidePieces = state.pieces.filter(p => p.owner === state.buySide);
  setActiveBuyPoints(getActiveBuyPoints() + sidePieces.reduce((s, p) => s + PIECE_DEFS[p.type].cost, 0));
  state.pieces = state.pieces.filter(p => p.owner !== state.buySide);
  updateHUD(); renderShop(); renderBoard();
}

function confirmBuyPhase() {
  const sidePieces = state.pieces.filter(p => p.owner === state.buySide);
  if (sidePieces.length < REQUIRED_PIECES) return;

  if (state.isLocal && state.buySide === "player") {
    state.buySide = "bot";
    state.selectedShopType = "pawn";
    document.getElementById("phase-text").textContent = "P2 BUY PHASE: Deploy 5 pieces (Top Rows)";
    document.getElementById("buy-panel-heading").textContent = "🛒 P2 Buy Menu (Deploy 5)";
    addLog("Player 1 locked in! Player 2: Buy & deploy 5 pieces.", "log-sys");
    updateHUD(); renderShop(); renderBoard(); focusCameraOn(1, BOARD_SIZE / 2);
    switchMobileGameTab("menu");
    return;
  }

  if (!state.isLocal) botBuyPhase();

  const p1Pieces = state.pieces.filter(p => p.owner === "player");
  const p2Pieces = state.pieces.filter(p => p.owner === "bot");
  state.playerRosterHistory = p1Pieces.map(p => ({ id: p.id, type: p.type, alive: true, deathR: null, deathC: null }));
  state.botRosterHistory = p2Pieces.map(p => ({ id: p.id, type: p.type, alive: true, deathR: null, deathC: null }));
  state.spectatedPieceId = p1Pieces[0].id;
  clearAnnotations();

  state.phase = "play";
  state.turn = "player";
  document.getElementById("buy-panel").style.display = "none";
  document.getElementById("combat-panel").style.display = "flex";
  document.getElementById("phase-text").textContent = state.mods.rapid ? "RAPID LIVE: Unlimited Moves!" : "LIVE ROUND: Eliminate Enemy Squad";
  document.getElementById("turn-indicator").textContent = state.isLocal ? "P1 TURN (BLUE)" : "YOUR TURN";
  document.getElementById("turn-indicator").style.color = "var(--accent-green)";

  const tabMenuBtn = document.getElementById("tab-btn-menu");
  if (tabMenuBtn) tabMenuBtn.textContent = "🎯 Squad & Status";
  switchMobileGameTab("board");

  if (state.mods.rapid) startRapidClockAndBotLoop();

  addLog(state.mods.rapid ? "⚡ RAPID LIVE! 1:00 clock (+5s/move). Move freely while bot thinks!" : "Round LIVE!", "log-sys");
  updateHUD(); updateVisionBanner(); renderSquadQuickBar(); renderBoard(); updateCameraToSpectated();
}

function updateClockDisplay() {
  const el = document.getElementById("hud-clock");
  if (!el) return;
  const s = Math.max(0, state.rapidSeconds);
  const mins = String(Math.floor(s / 60)).padStart(2, "0");
  const secs = String(s % 60).padStart(2, "0");
  el.textContent = `⏱️ ${mins}:${secs}`;
  el.style.color = s <= 12 ? "var(--accent-red)" : "var(--accent-green)";
}

function startRapidClockAndBotLoop() {
  clearTimers();
  state.rapidTimerId = setInterval(() => {
    if (state.phase !== "play") return;
    state.rapidSeconds--;
    updateClockDisplay();
    if (state.rapidSeconds <= 0) {
      addLog("⏱️ TIME EXPIRED! You flagged on the Rapid clock.", "log-kill");
      endRound("loss");
    }
  }, 1000);

  if (!state.isLocal) scheduleRapidBotMove();
}

function scheduleRapidBotMove() {
  if (state.phase !== "play" || !state.mods.rapid || state.isLocal) return;
  const delayMs = 3000 + Math.floor(Math.random() * 7001);
  state.botTimeoutId = setTimeout(() => {
    if (state.phase !== "play") return;
    botTakeTurn(true);
    if (state.phase === "play") scheduleRapidBotMove();
  }, delayMs);
}

function saveTrainerSnapshot() {
  if (!state.mods.trainer) return;
  state.undoStack.push(JSON.stringify({
    pieces: state.pieces,
    playerRosterHistory: state.playerRosterHistory,
    botRosterHistory: state.botRosterHistory,
    roundStats: state.roundStats,
    turnCount: state.turnCount,
    spectatedPieceId: state.spectatedPieceId,
    lastMove: state.lastMove
  }));
  if (state.undoStack.length > 25) state.undoStack.shift();
}

function undoTrainerMove() {
  if (!state.mods.trainer || state.phase !== "play") return;
  if (state.undoStack.length === 0) {
    addLog("Trainer: No moves left to undo!", "log-sys");
    return;
  }
  if (state.botTimeoutId && !state.mods.rapid) {
    clearTimeout(state.botTimeoutId);
    state.botTimeoutId = null;
  }
  const snap = JSON.parse(state.undoStack.pop());
  state.pieces = snap.pieces;
  state.playerRosterHistory = snap.playerRosterHistory;
  state.botRosterHistory = snap.botRosterHistory;
  state.roundStats = snap.roundStats;
  state.turnCount = snap.turnCount;
  state.spectatedPieceId = snap.spectatedPieceId;
  state.lastMove = snap.lastMove;
  state.selectedPieceId = null;
  state.validMoves = [];
  state.turn = "player";

  document.getElementById("turn-indicator").textContent = state.isLocal ? "P1 TURN (BLUE)" : "YOUR TURN";
  document.getElementById("turn-indicator").style.color = "var(--accent-green)";
  document.getElementById("move-counter").textContent = `Turn ${state.turnCount}`;

  const fb = document.getElementById("trainer-feedback-banner");
  fb.style.display = "block";
  fb.style.color = "var(--accent-ct)";
  fb.style.borderColor = "rgba(88,166,255,0.5)";
  fb.style.background = "rgba(88,166,255,0.12)";
  fb.textContent = "↩️ Move Undone! Try another angle.";

  addLog("↩️ Trainer: Rewound last move.", "log-sys");
  updateVisionBanner(); renderSquadQuickBar(); renderBoard(); updateCameraToSpectated();
}

function evaluateTrainerMove(piece, target, destR, destC) {
  if (!state.mods.trainer) return;
  const fb = document.getElementById("trainer-feedback-banner");
  fb.style.display = "block";

  const threatenedAfter = isSquareDefendedBySide(destR, destC, piece.owner === "player" ? "bot" : "player");
  const pieceCost = PIECE_DEFS[piece.type].cost;
  const targetCost = target ? PIECE_DEFS[target.type].cost : -1;

  if (target && (!threatenedAfter || targetCost >= pieceCost)) {
    fb.style.color = "var(--accent-green)";
    fb.style.borderColor = "rgba(63,185,80,0.55)";
    fb.style.background = "rgba(63,185,80,0.14)";
    fb.textContent = `👍 GOOD MOVE! Clean capture on enemy ${PIECE_DEFS[target.type].name}!`;
  } else if (threatenedAfter && pieceCost >= 2) {
    fb.style.color = "var(--accent-red)";
    fb.style.borderColor = "rgba(248,81,73,0.55)";
    fb.style.background = "rgba(248,81,73,0.14)";
    fb.textContent = `👎 MISTAKE / BLUNDER! Your ${PIECE_DEFS[piece.type].name} is exposed to capture!`;
  } else if (!threatenedAfter) {
    fb.style.color = "var(--accent-green)";
    fb.style.borderColor = "rgba(63,185,80,0.55)";
    fb.style.background = "rgba(63,185,80,0.14)";
    fb.textContent = `👍 GOOD MOVE! Safe tactical repositioning.`;
  } else {
    fb.style.color = "var(--accent-t)";
    fb.style.borderColor = "rgba(240,136,62,0.55)";
    fb.style.background = "rgba(240,136,62,0.14)";
    fb.textContent = `👎 RISKY MOVE! Enemy has eyes on that square.`;
  }
}

document.getElementById("viewport").addEventListener("mousedown", (e) => {
  if (e.button === 1 && state.mods.trainer && state.phase === "play") {
    e.preventDefault();
    undoTrainerMove();
  }
});

function computeVisibility(owner) {
  const visible = Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(false));
  if (state.isLocal) {
    for (let r = 0; r < BOARD_SIZE; r++) for (let c = 0; c < BOARD_SIZE; c++) visible[r][c] = true;
    return visible;
  }
  const myPieces = state.pieces.filter(p => p.owner === owner);
  if (myPieces.length === 0) return visible;
  if (myPieces.some(p => p.type === "queen")) {
    for (let r = 0; r < BOARD_SIZE; r++) for (let c = 0; c < BOARD_SIZE; c++) visible[r][c] = true;
    return visible;
  }
  const opp = owner === "player" ? "bot" : "player";
  const oppBishops = state.pieces.filter(p => p.owner === opp && p.type === "bishop").length;
  const reduction = oppBishops > 0 ? Math.min(2, oppBishops) : 0;

  for (const p of myPieces) {
    visible[p.r][p.c] = true;
    const range = Math.max(1, PIECE_DEFS[p.type].vision - reduction);
    for (let dr = -range; dr <= range; dr++) {
      for (let dc = -range; dc <= range; dc++) {
        const tr = p.r + dr, tc = p.c + dc;
        if (!inBounds(tr, tc) || Math.hypot(dr, dc) > range + 0.4) continue;
        if (hasLineOfSight(p.r, p.c, tr, tc)) visible[tr][tc] = true;
      }
    }
  }
  return visible;
}

function hasLineOfSight(r0, c0, r1, c1) {
  let dr = Math.abs(r1 - r0), dc = Math.abs(c1 - c0);
  let sr = r0 < r1 ? 1 : -1, sc = c0 < c1 ? 1 : -1, err = dc - dr, cr = r0, cc = c0;
  while (true) {
    if (cr === r1 && cc === c1) return true;
    if (!(cr === r0 && cc === c0) && state.walls[cr][cc]) return false;
    let e2 = 2 * err;
    if (e2 > -dr) { err -= dr; cc += sc; }
    if (e2 < dc) { err += dc; cr += sr; }
  }
}

function updateVisionBanner() {
  const banner = document.getElementById("vision-status-banner");
  if (!banner) return;
  if (state.isLocal) {
    banner.style.display = "block"; banner.style.color = "#d2a8ff"; banner.style.borderColor = "rgba(210,168,255,0.5)"; banner.style.background = "rgba(210,168,255,0.14)";
    banner.textContent = "👥 LOCAL 1v1: Full Map Visible • Perks Disabled";
    return;
  }
  const myQueen = state.pieces.some(p => p.owner === "player" && p.type === "queen");
  const enemyBishops = state.pieces.filter(p => p.owner === "bot" && p.type === "bishop").length;
  if (myQueen) {
    banner.style.display = "block"; banner.style.color = "#3fb950"; banner.style.borderColor = "rgba(63,185,80,0.5)"; banner.style.background = "rgba(63,185,80,0.14)";
    banner.textContent = "👑 QUEEN X-RAY ACTIVE: Full Map Vision!";
  } else if (enemyBishops > 0) {
    banner.style.display = "block"; banner.style.color = "#d2a8ff"; banner.style.borderColor = "rgba(210,168,255,0.5)"; banner.style.background = "rgba(210,168,255,0.14)";
    banner.textContent = "♝ ENEMY BISHOP JAMMING: Squad vision reduced!";
  } else {
    banner.style.display = "none";
  }
}

function getValidMoves(piece) {
  const moves = [];
  const { r, c, type, owner } = piece;
  const slide = dirs => {
    for (const [dr, dc] of dirs) {
      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc)) {
        if (state.walls[nr][nc]) break;
        const occ = getPieceAt(nr, nc);
        if (!occ) moves.push({ r: nr, c: nc, isCapture: false });
        else { if (occ.owner !== owner) moves.push({ r: nr, c: nc, isCapture: true }); break; }
        nr += dr; nc += dc;
      }
    }
  };

  if (type === "pawn") {
    for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      const nr = r + dr, nc = c + dc;
      if (inBounds(nr, nc) && !state.walls[nr][nc] && !getPieceAt(nr, nc)) moves.push({ r: nr, c: nc, isCapture: false });
    }
    for (const [dr, dc] of [[-1,-1],[-1,1],[1,-1],[1,1]]) {
      const nr = r + dr, nc = c + dc;
      if (!inBounds(nr, nc) || state.walls[nr][nc]) continue;
      const occ = getPieceAt(nr, nc);
      if (occ && occ.owner !== owner) moves.push({ r: nr, c: nc, isCapture: true });
    }
  } else if (type === "rook") slide([[-1,0],[1,0],[0,-1],[0,1]]);
  else if (type === "bishop") slide([[-1,-1],[-1,1],[1,-1],[1,1]]);
  else if (type === "queen") slide([[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]);
  else if (type === "knight") {
    for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
      const nr = r + dr, nc = c + dc;
      if (!inBounds(nr, nc) || state.walls[nr][nc]) continue;
      if (state.isLocal && isKnightJumpBlockedByWall(r, c, nr, nc)) continue;
      const occ = getPieceAt(nr, nc);
      if (!occ || occ.owner !== owner) moves.push({ r: nr, c: nc, isCapture: !!occ });
    }
  } else if (type === "king") {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr, nc = c + dc;
        if (!inBounds(nr, nc) || state.walls[nr][nc]) continue;
        const occ = getPieceAt(nr, nc);
        if (!occ || occ.owner !== owner) moves.push({ r: nr, c: nc, isCapture: !!occ });
      }
    }
  }
  return moves;
}

function isKnightJumpBlockedByWall(r0, c0, r1, c1) {
  const dr = r1 - r0, dc = c1 - c0, sr = Math.sign(dr), sc = Math.sign(dc);
  if (Math.abs(dr) === 2) {
    return !((!state.walls[r0 + sr][c0] && !state.walls[r0 + 2 * sr][c0]) || (!state.walls[r0][c0 + sc] && !state.walls[r0 + sr][c0 + sc]));
  }
  return !((!state.walls[r0][c0 + sc] && !state.walls[r0][c0 + 2 * sc]) || (!state.walls[r0 + sr][c0] && !state.walls[r0 + sr][c0 + sc]));
}

function selectAndSpectatePiece(pieceId) {
  const activeOwner = state.isLocal ? state.turn : "player";
  const piece = state.pieces.find(p => p.id === pieceId && p.owner === activeOwner);
  if (!piece) return;
  state.selectedPieceId = piece.id;
  state.spectatedPieceId = piece.id;
  state.deathMarker = null;
  state.validMoves = state.phase === "play" ? getValidMoves(piece) : [];
  const def = PIECE_DEFS[piece.type];
  document.getElementById("selected-piece-info").innerHTML = `<strong>${def.symbol} ${def.name}</strong><br>${state.isLocal ? def.noPerkDesc : def.desc}`;
  renderSquadQuickBar(); renderBoard(); updateCameraToSpectated();
  if (isMobileLayout()) switchMobileGameTab("board");
}

function handleCellClick(r, c) {
  if (state.arrows.length > 0 || state.highlights.length > 0) clearAnnotations();
  if (state.phase === "buy") return deployBuyPiece(r, c);
  if (state.phase !== "play") return;
  if (!state.isLocal && !state.mods.rapid && state.turn !== "player") return;

  const move = state.validMoves.find(m => m.r === r && m.c === c);
  if (move && state.selectedPieceId) {
    const piece = state.pieces.find(p => p.id === state.selectedPieceId);
    if (piece) executeMove(piece, move);
    return;
  }

  const clicked = getPieceAt(r, c);
  const controllable = state.isLocal ? state.turn : "player";
  if (clicked && clicked.owner === controllable) selectAndSpectatePiece(clicked.id);
  else { state.selectedPieceId = null; state.validMoves = []; renderBoard(); }
}

function executeMove(piece, move, isRapidBotMove = false) {
  if (piece.owner === "player") saveTrainerSnapshot();

  const target = getPieceAt(move.r, move.c);
  const fromR = piece.r, fromC = piece.c;

  if (target) {
    state.pieces = state.pieces.filter(p => p.id !== target.id);
    if (piece.type === "rook" && state.turnCount <= 3) state.roundStats[piece.owner].earlyRookKillsCount++;
    const hist = (target.owner === "player" ? state.playerRosterHistory : state.botRosterHistory).find(h => h.id === target.id);
    if (hist) { hist.alive = false; hist.deathR = target.r; hist.deathC = target.c; }
    if (target.owner === "player" || state.isLocal) {
      state.deathMarker = { r: target.r, c: target.c };
      if (state.spectatedPieceId === target.id) {
        const nextAlive = state.pieces.find(p => p.owner === target.owner);
        state.spectatedPieceId = nextAlive ? nextAlive.id : null;
      }
    }
    const kLbl = state.isLocal ? (piece.owner === "player" ? "P1's" : "P2's") : (piece.owner === "player" ? "Your" : "Enemy");
    const vLbl = state.isLocal ? (target.owner === "player" ? "P1's" : "P2's") : (target.owner === "player" ? "your" : "enemy");
    addLog(`💥 ${kLbl} ${PIECE_DEFS[piece.type].name} captured ${vLbl} ${PIECE_DEFS[target.type].name}!`, "log-kill");
  }

  piece.r = move.r;
  piece.c = move.c;

  if (piece.type === "pawn" && !piece.reachedEnd) {
    if (piece.owner === "player" && move.r === 0) { piece.reachedEnd = true; state.roundStats.player.pawnsReachedEndCount++; }
    else if (piece.owner === "bot" && move.r === BOARD_SIZE - 1) { piece.reachedEnd = true; state.roundStats.bot.pawnsReachedEndCount++; }
  }

  if (piece.owner === "player") {
    evaluateTrainerMove(piece, target, move.r, move.c);
    if (state.mods.rapid) {
      state.rapidSeconds += 5;
      updateClockDisplay();
    }
  }

  if (piece.owner === "player" || state.isLocal) {
    state.spectatedPieceId = piece.id;
    state.deathMarker = null;
    state.lastMove = { fromR, fromC, toR: move.r, toC: move.c };
  } else {
    state.lastMove = null;
  }

  if (state.mods.rapid && isRapidBotMove && state.selectedPieceId) {
    const stillAlive = state.pieces.find(p => p.id === state.selectedPieceId);
    state.validMoves = stillAlive ? getValidMoves(stillAlive) : [];
    if (!stillAlive) state.selectedPieceId = null;
  } else {
    state.selectedPieceId = null;
    state.validMoves = [];
  }

  updateVisionBanner(); renderSquadQuickBar(); renderBoard(); updateCameraToSpectated();
  if (checkRoundEnd()) return;

  if (state.mods.rapid && !state.isLocal) {
    if (piece.owner === "player") {
      state.turnCount++;
      document.getElementById("move-counter").textContent = `Moves: ${state.turnCount}`;
    }
    return;
  }

  if (state.turn === "player") {
    state.turn = "bot";
    if (state.isLocal) {
      document.getElementById("turn-indicator").textContent = "P2 TURN (ORANGE)";
      document.getElementById("turn-indicator").style.color = "var(--accent-t)";
      renderSquadQuickBar();
    } else {
      document.getElementById("turn-indicator").textContent = "BOT THINKING...";
      document.getElementById("turn-indicator").style.color = "var(--accent-t)";
      state.botTimeoutId = setTimeout(() => botTakeTurn(false), 480);
    }
  } else {
    state.turn = "player";
    state.turnCount++;
    document.getElementById("turn-indicator").textContent = state.isLocal ? "P1 TURN (BLUE)" : "YOUR TURN";
    document.getElementById("turn-indicator").style.color = "var(--accent-green)";
    document.getElementById("move-counter").textContent = `Turn ${state.turnCount}`;
    if (state.isLocal) renderSquadQuickBar();
  }
}

function isSquareDefendedBySide(targetR, targetC, attackerOwner) {
  for (const pp of state.pieces.filter(p => p.owner === attackerOwner)) {
    if (pp.r === targetR && pp.c === targetC) continue;
    if (pp.type === "pawn") {
      if (Math.abs(pp.r - targetR) === 1 && Math.abs(pp.c - targetC) === 1) return true;
      continue;
    }
    if (getValidMoves(pp).some(m => m.r === targetR && m.c === targetC)) return true;
  }
  return false;
}

function setupRightClickAnnotations() {
  const grid = document.getElementById("board-grid");
  grid.addEventListener("mousedown", e => {
    if (e.button !== 2) return;
    const cell = e.target.closest(".cell"); if (!cell) return;
    state.rightDragStart = { r: +cell.dataset.r, c: +cell.dataset.c };
    state.rightDragCurrent = { ...state.rightDragStart };
    renderArrows();
  });
  grid.addEventListener("mousemove", e => {
    if (!state.rightDragStart) return;
    const cell = e.target.closest(".cell"); if (!cell) return;
    state.rightDragCurrent = { r: +cell.dataset.r, c: +cell.dataset.c };
    renderArrows();
  });
  window.addEventListener("mouseup", e => {
    if (e.button !== 2 || !state.rightDragStart) return;
    const s = state.rightDragStart, end = state.rightDragCurrent || s;
    if (s.r === end.r && s.c === end.c) {
      if (state.arrows.length > 0) state.arrows.pop();
      else {
        const idx = state.highlights.findIndex(h => h.r === s.r && h.c === s.c);
        if (idx !== -1) state.highlights.splice(idx, 1); else state.highlights.push({ r: s.r, c: s.c });
        renderBoard();
      }
    } else {
      const idx = state.arrows.findIndex(a => a.fromR === s.r && a.fromC === s.c && a.toR === end.r && a.toC === end.c);
      if (idx !== -1) state.arrows.splice(idx, 1);
      else state.arrows.push({ fromR: s.r, fromC: s.c, toR: end.r, toC: end.c });
    }
    state.rightDragStart = null; state.rightDragCurrent = null; renderArrows();
  });
}

function clearAnnotations() {
  state.arrows = []; state.highlights = []; state.rightDragStart = null; state.rightDragCurrent = null;
  renderBoard(); renderArrows();
}

function renderArrows() {
  const svg = document.getElementById("arrow-overlay"); if (!svg) return;
  svg.innerHTML = "";
  const list = [...state.arrows];
  if (state.rightDragStart && state.rightDragCurrent && (state.rightDragStart.r !== state.rightDragCurrent.r || state.rightDragStart.c !== state.rightDragCurrent.c)) {
    list.push({ fromR: state.rightDragStart.r, fromC: state.rightDragStart.c, toR: state.rightDragCurrent.r, toC: state.rightDragCurrent.c, preview: true });
  }
  for (const a of list) {
    const x1 = a.fromC * 100 + 50, y1 = a.fromR * 100 + 50, x2 = a.toC * 100 + 50, y2 = a.toR * 100 + 50;
    const ang = Math.atan2(y2 - y1, x2 - x1);
    if (Math.hypot(x2 - x1, y2 - y1) < 10) continue;
    const color = a.preview ? "rgba(255,170,0,0.55)" : "rgba(255,170,0,0.82)";
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", x1); line.setAttribute("y1", y1);
    line.setAttribute("x2", x2 - Math.cos(ang) * 27); line.setAttribute("y2", y2 - Math.sin(ang) * 27);
    line.setAttribute("stroke", color); line.setAttribute("stroke-width", "18"); line.setAttribute("stroke-linecap", "round");
    svg.appendChild(line);

    const poly = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    poly.setAttribute("points", `${x2},${y2} ${x2 - 36 * Math.cos(ang - Math.PI / 6)},${y2 - 36 * Math.sin(ang - Math.PI / 6)} ${x2 - 36 * Math.cos(ang + Math.PI / 6)},${y2 - 36 * Math.sin(ang + Math.PI / 6)}`);
    poly.setAttribute("fill", color);
    svg.appendChild(poly);
  }
}

function calculateSideAfterRoundRewards(owner, outcome) {
  const rewards = [];
  const alive = state.pieces.filter(p => p.owner === owner);
  const stats = state.roundStats[owner];
  if (stats.pawnsReachedEndCount > 0) rewards.push({ title: "Pawn Got To The Other Side", quote: '"why pawn no promot ):"', stacks: stats.pawnsReachedEndCount, pts: 2 * stats.pawnsReachedEndCount });
  const queens = alive.filter(p => p.type === "queen").length;
  if (queens > 0) rewards.push({ title: "Queen SURVIVED!", quote: '"Count this as a refund.."', stacks: queens, pts: 5 * queens });
  const kings = alive.filter(p => p.type === "king").length;
  if (kings > 0) rewards.push({ title: "Not Checkmate", quote: '"Count this as another refund. Your king survived!"', stacks: kings, pts: kings });
  if (stats.earlyRookKillsCount > 0) rewards.push({ title: "Early Attacker", quote: '"Into The Fire. Rook kill in first 3 moves."', stacks: stats.earlyRookKillsCount, pts: 2 * stats.earlyRookKillsCount });
  const oppBishops = state.pieces.filter(p => p.owner === (owner === "player" ? "bot" : "player") && p.type === "bishop").length;
  if (!state.isLocal && (outcome === "win" || outcome === "tie") && oppBishops > 0) rewards.push({ title: "Blindness", quote: '"That bishop was a PAIN. TIE or WIN vs bishop."', stacks: oppBishops, pts: oppBishops });
  return rewards;
}

function checkRoundEnd() {
  const pAlive = state.pieces.filter(p => p.owner === "player").length;
  const bAlive = state.pieces.filter(p => p.owner === "bot").length;
  if (bAlive === 0 && pAlive === 0) { endRound("tie"); return true; }
  if (bAlive === 0) { endRound("win"); return true; }
  if (pAlive === 0) { endRound("loss"); return true; }
  if (!state.mods.infinite && state.turnCount > 35) { endRound("tie"); return true; }
  return false;
}

function offerDraw() { if (state.phase === "play") endRound("tie"); }
function forfeitRound() { if (state.phase === "play") endRound(state.isLocal && state.turn === "bot" ? "win" : "loss"); }

function endRound(result) {
  clearTimers();
  state.phase = "over";

  const p1Base = result === "win" ? 10 : result === "loss" ? 3 : 6;
  const p2Base = result === "win" ? 3 : result === "loss" ? 10 : 6;
  const p1Rew = calculateSideAfterRoundRewards("player", result);
  const p2Rew = calculateSideAfterRoundRewards("bot", result === "win" ? "loss" : result === "loss" ? "win" : "tie");
  const p1Bonus = p1Rew.reduce((s, r) => s + r.pts, 0);
  const p2Bonus = p2Rew.reduce((s, r) => s + r.pts, 0);

  if (result === "win") state.playerScore++;
  else if (result === "loss") state.botScore++;

  state.playerPoints += p1Base + p1Bonus;
  state.botPoints += p2Base + p2Bonus;
  updateHUD();

  const winTarget = Math.floor(state.maxRounds / 2) + 1;
  const matchFinished = state.playerScore >= winTarget || state.botScore >= winTarget || state.currentRound >= state.maxRounds;

  const mTitle = document.getElementById("modal-title");
  const mDesc = document.getElementById("modal-desc");
  const mRewards = document.getElementById("modal-rewards-list");
  const mBtn = document.getElementById("modal-btn");

  mRewards.innerHTML = "";
  const list = state.isLocal ? [...p1Rew.map(r => ({ ...r, title: `[P1] ${r.title}` })), ...p2Rew.map(r => ({ ...r, title: `[P2] ${r.title}` }))] : p1Rew;
  if (list.length > 0) {
    mRewards.style.display = "flex";
    list.forEach(r => {
      const row = document.createElement("div");
      row.className = "reward-row";
      row.innerHTML = `<div><div class="reward-title">🏅 ${r.title}${r.stacks > 1 ? ` (×${r.stacks})` : ""}</div><div class="reward-quote">${r.quote}</div></div><div class="reward-pts">+${r.pts} PTS</div>`;
      mRewards.appendChild(row);
    });
  } else {
    mRewards.style.display = "none";
  }

  if (matchFinished) {
    const playerWonMatch = state.playerScore > state.botScore;
    const botWonMatch = state.botScore > state.playerScore;
    let eloNote = "";
    if (!state.isLocal) {
      const curElo = getPlayerElo();
      if (playerWonMatch) {
        const gain = state.customBotConfig
          ? calculateCustomBotEloGain(state.customBotConfig, curElo, state.mods)
          : calculateModeEloGain(state.modeKey, curElo, state.mods);
        const updatedElo = savePlayerElo(curElo + gain);
        eloNote = gain > 0
          ? ` | 🏆 +${gain} Elo! (New Rating: ${updatedElo} Elo)`
          : ` | 🎓 Trainer Mode: 0 Elo gained (${curElo} Elo)`;
      } else if (botWonMatch) {
        const loss = calculateMatchEloLoss(curElo, state.botElo, state.modeKey, state.customBotConfig, state.mods);
        if (state.mods.trainer) {
          eloNote = ` | 🎓 Trainer Mode: 0 Elo lost (${curElo} Elo)`;
        } else if (loss > 0) {
          const updatedElo = savePlayerElo(curElo - loss);
          eloNote = ` | 📉 -${loss} Elo (New Rating: ${updatedElo} Elo)`;
        } else {
          eloNote = ` | Rating protected at floor (${curElo} Elo)`;
        }
      } else {
        eloNote = ` | Match Drawn: Rating unchanged (${curElo} Elo)`;
      }
    }

    mTitle.textContent = playerWonMatch ? (state.isLocal ? "PLAYER 1 WINS MATCH!" : "VICTORY! MATCH WON!") : (botWonMatch ? (state.isLocal ? "PLAYER 2 WINS MATCH!" : "DEFEAT! BOT WINS MATCH") : "MATCH TIED!");
    mDesc.textContent = `Final Score: ${state.playerScore} - ${state.botScore}${eloNote}`;
    mBtn.textContent = "Return to Mode Select";
    mBtn.onclick = returnToMenu;
  } else {
    mTitle.textContent = result === "win" ? `ROUND WON! (+${p1Base + p1Bonus} PTS)` : result === "loss" ? `ROUND LOST (+${p1Base + p1Bonus} PTS)` : `TACTICAL TIE (+${p1Base + p1Bonus} PTS)`;
    mDesc.textContent = `Base: +${p1Base} pts${p1Bonus > 0 ? ` + ${p1Bonus} bonus` : ""} (Total: ${state.playerPoints} pts).`;
    mBtn.textContent = `Proceed to Round ${state.currentRound + 1} Buy Phase`;
    mBtn.onclick = nextRound;
  }
  document.getElementById("modal-overlay").style.display = "flex";
}

function nextRound() {
  document.getElementById("modal-overlay").style.display = "none";
  state.currentRound++;
  setupRound();
}

function renderSquadQuickBar() {
  const bar = document.getElementById("squad-quick-bar"); if (!bar) return;
  bar.innerHTML = "";
  const roster = (state.isLocal ? state.turn : "player") === "player" ? state.playerRosterHistory : state.botRosterHistory;
  roster.forEach(item => {
    const def = PIECE_DEFS[item.type];
    const btn = document.createElement("button");
    if (item.alive) {
      btn.className = `squad-btn ${state.spectatedPieceId === item.id ? "active" : ""}`;
      btn.innerHTML = `${def.symbol} ${def.name}`;
      btn.onclick = () => selectAndSpectatePiece(item.id);
    } else {
      btn.className = "squad-btn dead";
      btn.innerHTML = `${def.symbol} MIA`;
      btn.onclick = () => {
        if (item.deathR !== null) {
          state.deathMarker = { r: item.deathR, c: item.deathC };
          renderBoard(); focusCameraOn(item.deathR, item.deathC);
          if (isMobileLayout()) switchMobileGameTab("board");
        }
      };
    }
    bar.appendChild(btn);
  });
}

function renderBoard() {
  const grid = document.getElementById("board-grid");
  grid.innerHTML = "";
  const playerVis = state.phase === "buy" ? null : computeVisibility("player");

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const cell = document.createElement("div");
      cell.className = `cell ${(r + c) % 2 === 0 ? "light" : "dark"}`;
      cell.dataset.r = r; cell.dataset.c = c;
      if (state.highlights.some(h => h.r === r && h.c === c)) cell.classList.add("right-highlight");

      if (state.walls[r][c]) {
        cell.classList.add("wall");
        if (state.tileColors[r]?.[c]) cell.style.backgroundColor = state.tileColors[r][c];
      } else {
        if (state.tileColors[r]?.[c]) cell.style.backgroundColor = state.tileColors[r][c];
        const isVis = state.isLocal ? true : (state.phase === "buy" ? r >= BOARD_SIZE - 4 : playerVis[r][c]);
        if (!isVis) cell.classList.add("fog");
        if (state.phase === "buy") {
          if (state.buySide === "player" && r >= BOARD_SIZE - 2) cell.classList.add("spawn-zone");
          else if (state.buySide === "bot" && r <= 1) cell.classList.add("bot-spawn-zone");
        }
        if (state.lastMove && isVis && ((state.lastMove.fromR === r && state.lastMove.fromC === c) || (state.lastMove.toR === r && state.lastMove.toC === c))) cell.classList.add("last-move");
        if (state.deathMarker && state.deathMarker.r === r && state.deathMarker.c === c) cell.classList.add("death-marker");

        const vm = state.validMoves.find(m => m.r === r && m.c === c);
        if (vm) cell.classList.add(vm.isCapture ? "valid-capture" : "valid-move");

        const piece = getPieceAt(r, c);
        if (piece) {
          if (piece.id === state.selectedPieceId) cell.classList.add("selected");
          else if (piece.id === state.spectatedPieceId && state.phase === "play") cell.classList.add("spectated");
          const hideP1 = state.isLocal && state.phase === "buy" && state.buySide === "bot" && piece.owner === "player";
          if (!hideP1 && (piece.owner === "player" || isVis || state.isLocal)) {
            const pEl = document.createElement("div");
            pEl.className = `piece ${piece.owner}`;
            pEl.textContent = PIECE_DEFS[piece.type].symbol;
            cell.appendChild(pEl);
          }
        }
      }
      cell.onclick = () => handleCellClick(r, c);
      grid.appendChild(cell);
    }
  }
}

function toggleZoom() {
  state.zoomLevel = state.zoomLevel > 1 ? 1.0 : 1.35;
  document.getElementById("btn-zoom").textContent = state.zoomLevel > 1 ? "🔍 Zoom: Tactical (1.35x)" : "🗺️ Zoom: Full Map (1.0x)";
  updateCameraToSpectated();
}

function cycleSpectatePiece() {
  const myPieces = state.pieces.filter(p => p.owner === (state.isLocal ? state.turn : "player"));
  if (myPieces.length === 0) return;
  const idx = myPieces.findIndex(p => p.id === state.spectatedPieceId);
  selectAndSpectatePiece(myPieces[(idx + 1) % myPieces.length].id);
}

function updateCameraToSpectated() {
  const layer = document.getElementById("board-transform-layer");
  if (state.zoomLevel === 1.0) { layer.style.transform = "scale(1) translate(0%, 0%)"; return; }
  const myPieces = state.pieces.filter(p => p.owner === (state.isLocal ? state.turn : "player"));
  if (myPieces.length === 0) return focusCameraOn(BOARD_SIZE - 2, BOARD_SIZE / 2);
  const spec = myPieces.find(p => p.id === state.spectatedPieceId) || myPieces[0];
  state.spectatedPieceId = spec.id;
  focusCameraOn(spec.r, spec.c);
}

function focusCameraOn(r, c) {
  const layer = document.getElementById("board-transform-layer");
  if (state.zoomLevel === 1.0) { layer.style.transform = "scale(1) translate(0%, 0%)"; return; }
  const sx = Math.max(-13, Math.min(13, ((5.5 - c) / BOARD_SIZE) * 45));
  const sy = Math.max(-13, Math.min(13, ((5.5 - r) / BOARD_SIZE) * 45));
  layer.style.transform = `scale(${state.zoomLevel}) translate(${sx}%, ${sy}%)`;
}

function inBounds(r, c) { return r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE; }
function getPieceAt(r, c) { return state.pieces.find(p => p.r === r && p.c === c); }

function updateHUD() {
  const cfg = MODES[state.modeKey];
  document.getElementById("hud-round").textContent = `Round ${state.currentRound} / ${state.maxRounds}`;
  if (state.isLocal) {
    document.getElementById("hud-mode").textContent = "Local 1v1";
    document.getElementById("hud-p-score").textContent = `P1: ${state.playerScore}`;
    document.getElementById("hud-b-score").textContent = `P2: ${state.botScore}`;
    document.getElementById("hud-points").textContent = `💰 P1: ${state.playerPoints} | P2: ${state.botPoints}`;
  } else {
    const oppTitle = state.customBotConfig ? `${state.customBotConfig.name} (${state.botElo})` : `${cfg.label} (${state.botElo} Elo)`;
    document.getElementById("hud-mode").textContent = oppTitle;
    document.getElementById("hud-p-score").textContent = `YOU (${getPlayerElo()}): ${state.playerScore}`;
    document.getElementById("hud-b-score").textContent = `${state.customBotConfig ? state.customBotConfig.name.toUpperCase() : "BOT"}: ${state.botScore}`;
    document.getElementById("hud-points").textContent = `💰 ${state.playerPoints} PTS`;
  }
}

function addLog(msg, cls = "") {
  const box = document.getElementById("combat-log");
  if (!box) return;
  const entry = document.createElement("div");
  entry.className = `log-entry ${cls}`;
  entry.textContent = msg;
  box.prepend(entry);
  while (box.children.length > 3) {
    box.removeChild(box.lastElementChild);
  }
}

setupRightClickAnnotations();
refreshMenuEloDisplay();
