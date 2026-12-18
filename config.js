const BOARD_SIZE = 12;
const REQUIRED_PIECES = 5;
const ELO_STORAGE_KEY = "cshess_device_elo_v1";

const PIECE_DEFS = {
  pawn: { name: "Pawn", cost: 0, symbol: "♟", desc: "1-tile cross (+) move. 1-tile diagonal (×) attack. Candle vision (2).", noPerkDesc: "1-tile cross (+) move. 1-tile diagonal (×) attack.", vision: 2 },
  knight: { name: "Knight", cost: 1, symbol: "♞", desc: "Scout: High vision (7) & jumps over walls anytime with L-moves.", noPerkDesc: "Standard L-moves (no wall-jump perk).", vision: 7 },
  king: { name: "King", cost: 2, symbol: "♚", desc: "1-tile all directions. Perkless piece—sneaky corner defense.", noPerkDesc: "1-tile in all 8 directions. Perkless.", vision: 4 },
  rook: { name: "Rook", cost: 3, symbol: "♜", desc: "Straight corridors & corners. Blocked by walls. Normal vision.", noPerkDesc: "Straight corridors & corners.", vision: 5 },
  bishop: { name: "Bishop", cost: 7, symbol: "♝", desc: "Diagonal angles. Perk: Reduces enemy vision across the map while alive!", noPerkDesc: "Diagonal angles. Perks disabled.", vision: 5 },
  queen: { name: "Queen", cost: 18, symbol: "♛", desc: "Full straight & diagonal range. Perk: Sees EVERYTHING (X-Ray)!", noPerkDesc: "Full straight & diagonal range. Perks disabled.", vision: 99 }
};

const MODES = {
  training: { label: "Training", rounds: 3, minElo: 100, maxElo: 100, isLocal: false, baseElo: 20, capElo: 600 },
  casual: { label: "Casual", rounds: 7, minElo: 200, maxElo: 200, isLocal: false, baseElo: 40, capElo: 900 },
  competitive: { label: "Competitive", rounds: 12, minElo: 250, maxElo: 300, isLocal: false, baseElo: 65, capElo: 1100 },
  local: { label: "Local 1v1", rounds: 7, minElo: 0, maxElo: 0, isLocal: true, baseElo: 0, capElo: 0 }
};

function getPlayerElo() {
  try {
    const saved = parseInt(localStorage.getItem(ELO_STORAGE_KEY), 10);
    return Number.isFinite(saved) && saved >= 100 ? saved : 150;
  } catch (e) { return 150; }
}

function savePlayerElo(newElo) {
  const clamped = Math.max(100, Math.round(newElo));
  try { localStorage.setItem(ELO_STORAGE_KEY, String(clamped)); } catch (e) {}
  if (typeof refreshMenuEloDisplay === "function") refreshMenuEloDisplay();
  return clamped;
}

function getActiveModifiers() {
  return {
    trainer: document.getElementById("opt-trainer").checked,
    rapid: document.getElementById("opt-rapid").checked,
    infinite: document.getElementById("opt-infinite").checked
  };
}

function getEloMultiplier(mods = getActiveModifiers()) {
  if (mods.trainer) return 0;
  let mult = 1;
  if (mods.rapid) mult *= 3;
  if (mods.infinite) mult *= 1.5;
  return mult;
}

function calculateModeEloGain(modeKey, currentElo = getPlayerElo(), mods = getActiveModifiers()) {
  const cfg = MODES[modeKey];
  if (!cfg || cfg.isLocal) return 0;
  const mult = getEloMultiplier(mods);
  if (mult === 0) return 0;

  let scaledBase = 1;
  if (currentElo < cfg.capElo) {
    const progress = Math.max(0, (currentElo - 150) / (cfg.capElo - 150));
    scaledBase = Math.max(1, Math.round(cfg.baseElo - (cfg.baseElo - 1) * progress));
  }
  return Math.max(1, Math.round(scaledBase * mult));
}

// Rational Elo Loss:
// - Trainer mode: 0 Elo lost
// - Losing to stronger opponents (like Mitten 1 Elo / high-Elo bots) hurts way less than losing to weak bots
// - Higher player rating = higher stakes when losing to lower-rated bots
function calculateEloLoss(modeKey, opponentElo, currentElo = getPlayerElo(), mods = getActiveModifiers(), customBot = null) {
  const cfg = MODES[modeKey];
  if (!cfg || cfg.isLocal) return 0;
  const mult = getEloMultiplier(mods);
  if (mult === 0) return 0;

  // Mitten (1 Elo) is a perfection boss: tiny symbolic loss (-2 base) since she's practically unbeatable
  if (customBot && customBot.id === "mitten") {
    return Math.max(1, Math.round(2 * Math.min(2, mult)));
  }

  const baseGain = customBot ? customBot.baseEloReward : cfg.baseElo;
  const ratingGap = currentElo - opponentElo;

  let baseLoss;
  if (ratingGap <= -100) {
    // Lost to a much stronger opponent: forgiving loss (~25% of base reward)
    baseLoss = Math.max(2, Math.round(baseGain * 0.25));
  } else if (ratingGap < 0) {
    // Lost to a moderately stronger opponent: (~45% of base reward)
    baseLoss = Math.max(4, Math.round(baseGain * 0.45));
  } else {
    // Lost to an equal or weaker opponent: scales up with rating gap
    const upsetPenalty = Math.min(35, Math.round(ratingGap / 20));
    baseLoss = Math.round(baseGain * 0.65) + upsetPenalty;
  }

  // Modifiers (Rapid / Infinite) raise stakes slightly (capped at 1.5x so Rapid doesn't wipe out your rating)
  const lossMult = mult > 1 ? 1.5 : 1.0;
  return Math.max(1, Math.round(baseLoss * lossMult));
}
