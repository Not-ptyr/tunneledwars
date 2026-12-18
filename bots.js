const CUSTOM_BOTS = {
  mitten: {
    id: "mitten",
    name: "Mitten",
    elo: 1,
    rounds: 5,
    quote: "Simple as that.. (Meow.)",
    baseEloReward: 120,
    capElo: 2000
  },
  ptyr: {
    id: "ptyr",
    name: "Ptyr",
    elo: 400,
    rounds: 7,
    quote: "I made the game. I'll win the game.",
    baseEloReward: 85,
    capElo: 1400,
    dialogues: {
      start: [
        "always bet on arch defense",
        "forcebuying is my trait :D",
        "good luck! have fun..",
        "you're about to get beamed.",
        "have fun, just like always.",
        "queen xray perk is OP",
        "knight isnt meta, idk why it's good, can jump over walls."
      ],
      kill: [
        "And then I sacrifice my {piece}!",
        "gottem!",
        "there we go..",
        "Simple as that. (not meow)",
        "mitten is the best bot, he outskills even the creator",
        "{target} eliminated.. moving onto the next one.",
        "are you shaking? i am. it's cold.. brrr...",
        "beams your {target}",
        "more pressure on you."
      ],
      death: [
        "in order to win, you must sacrifice. so i'm basically winning",
        "you may think you're winning, but honestly, are you?",
        "oh, is that the Fungal Cricket {piece} Burger capture strategy?",
        "the Fungal Cricket {piece} Burger capture strategy is not a real thing, actually"
      ],
      roundWin: [
        "see? im better!",
        "you atleast put up a fight, i guess.",
        "you can always play the trainer mode against me, hah!"
      ],
      roundLoss: [
        "fine, gonna have to go full eco next round",
        "that wasn't supposed to happen..",
        "i wont let you win again..",
        "im a god when I have the queen.."
      ],
      idle: [
        "am i more funny or edgy? i want to make it fun.",
        "silence before the storm..",
        "careful..",
        "you're plotting something, aren't you?"
      ]
    }
  }
};

let lastBotLine = "";
function botSay(event, vars = {}, chance = 1.0) {
  if (Math.random() > chance) return;
  const bot = typeof state !== "undefined" ? state.customBotConfig : null;
  const lines = bot?.dialogues?.[event];
  if (!lines || lines.length === 0) return;

  const pool = lines.length > 1 ? lines.filter(l => l !== lastBotLine) : lines;
  let text = pool[Math.floor(Math.random() * pool.length)];
  lastBotLine = text;

  for (const [key, val] of Object.entries(vars)) {
    text = text.replaceAll(`{${key}}`, val);
  }
  addLog(`💬 ${bot.name}: "${text}"`, "log-sys");
}

// Automatically hook into executeMove & endRound once game.js loads
window.addEventListener("DOMContentLoaded", () => {
  if (typeof window.executeMove === "function" && !window._botDialogueHooked) {
    window._botDialogueHooked = true;
    const origExecuteMove = window.executeMove;
    window.executeMove = function(piece, move, isRapidBotMove = false) {
      const targetBefore = getPieceAt(move.r, move.c);
      const attackerName = PIECE_DEFS[piece.type].name;
      const targetName = targetBefore ? PIECE_DEFS[targetBefore.type].name : "";
      const attackerOwner = piece.owner;
      const targetOwner = targetBefore ? targetBefore.owner : null;

      origExecuteMove(piece, move, isRapidBotMove);

      if (targetBefore) {
        if (attackerOwner === "bot") {
          botSay("kill", { piece: attackerName, target: targetName });
        } else if (targetOwner === "bot") {
          botSay("death", { piece: targetName, target: attackerName });
        }
      } else if (attackerOwner === "bot") {
        botSay("idle", {}, 0.35);
      }
    };
  }

  if (typeof window.endRound === "function" && !window._botEndRoundHooked) {
    window._botEndRoundHooked = true;
    const origEndRound = window.endRound;
    window.endRound = function(result) {
      origEndRound(result);
      if (result === "loss") botSay("roundWin");
      else if (result === "win") botSay("roundLoss");
    };
  }
});

// Debug Spectator X-Ray: Strictly blocked in Local/Online Multiplayer; works ONLY against AI bots
let debugXrayActive = false;
window.addEventListener("keydown", e => {
  if (
    (e.key === "x" || e.key === "X") &&
    !debugXrayActive &&
    typeof state !== "undefined" &&
    state.phase === "play" &&
    !state.isLocal &&
    !state.isOnline
  ) {
    debugXrayActive = true;
    const origVis = window.computeVisibility;
    window._origComputeVisibility = origVis;
    window.computeVisibility = function(owner) {
      if (owner === "player" && debugXrayActive && !state.isLocal && !state.isOnline) {
        return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(true));
      }
      return origVis(owner);
    };
    renderBoard();
    addLog("👁️ [DEBUG X-RAY ON] Holding X to inspect bot setup.", "log-sys");
  }
});

window.addEventListener("keyup", e => {
  if ((e.key === "x" || e.key === "X") && debugXrayActive) {
    debugXrayActive = false;
    if (window._origComputeVisibility) {
      window.computeVisibility = window._origComputeVisibility;
    }
    if (typeof state !== "undefined" && state.phase === "play") {
      renderBoard();
    }
  }
});

function renderCustomBotsRoster() {
  const container = document.getElementById("custom-bots-list");
  if (!container) return;
  container.innerHTML = "";

  const elo = getPlayerElo();
  const mult = getEloMultiplier();

  Object.values(CUSTOM_BOTS).forEach(bot => {
    let gain = 0;
    if (mult > 0) {
      let base = 1;
      if (elo < bot.capElo) {
        const progress = Math.max(0, (elo - 150) / (bot.capElo - 150));
        base = Math.max(1, Math.round(bot.baseEloReward - (bot.baseEloReward - 1) * progress));
      }
      gain = Math.max(1, Math.round(base * mult));
    }

    const card = document.createElement("div");
    card.className = "mode-card";
    card.style.minWidth = "210px";
    card.style.flexShrink = "0";
    card.onclick = () => startCustomBotMatch(bot.id);
    card.innerHTML = `
      <div>
        <span class="mode-badge badge-comp">Custom Bot • ${bot.elo} Elo</span>
        <h3>${bot.name}</h3>
        <p style="font-size:0.7rem; color:var(--text-muted); font-style:italic; margin-bottom:4px;">"${bot.quote}"</p>
        <ul class="mode-details">
          <li>• <strong>Rounds:</strong> ${bot.rounds} Rounds</li>
          <li>• <strong>Reward:</strong> <span style="color:var(--accent-gold); font-weight:700;">${gain === 0 ? "0 Elo" : "+" + gain + " Elo"}</span></li>
        </ul>
      </div>
      <div class="btn">Challenge ${bot.name}</div>
    `;
    container.appendChild(card);
  });
}

function startCustomBotMatch(botId) {
  const bot = CUSTOM_BOTS[botId];
  if (!bot) return;
  startGame("competitive");
  state.botProfile = bot.id;
  state.botElo = bot.elo;
  state.maxRounds = bot.rounds;
  state.customBotConfig = bot;
  updateHUD();
  addLog(`⚔️ Challenging ${bot.name} (${bot.elo} Elo): "${bot.quote}"`, "log-sys");
}

function getOpenBotSpawnSlots(preferredRows = [1, 0]) {
  const slots = [];
  for (const r of preferredRows) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (!state.walls[r][c] && !getPieceAt(r, c)) slots.push([r, c]);
    }
  }
  return slots;
}

function placeBotPieceAt(type, r, c) {
  if (!inBounds(r, c) || state.walls[r][c] || getPieceAt(r, c)) return false;
  state.pieces.push({
    id: "b_" + Math.random().toString(36).slice(2, 8),
    owner: "bot",
    type,
    r,
    c,
    reachedEnd: false
  });
  return true;
}

function mittenBuyAndDeploy() {
  let budget = state.botPoints;
  let placed = 0;

  const tryPlace = (type, candidates) => {
    if (placed >= REQUIRED_PIECES || budget < PIECE_DEFS[type].cost) return false;
    for (const [r, c] of candidates) {
      if (placeBotPieceAt(type, r, c)) {
        budget -= PIECE_DEFS[type].cost;
        placed++;
        return true;
      }
    }
    return false;
  };

  const openCols = [];
  for (let c = 0; c < BOARD_SIZE; c++) {
    if (!state.walls[0][c] && !state.walls[1][c] && !state.walls[2][c]) openCols.push(c);
  }
  const midCols = [5, 6, 4, 7, 3, 8, 2, 9];

  if (budget >= 25) {
    tryPlace("queen", midCols.map(c => [1, c]).concat(getOpenBotSpawnSlots([1, 0])));
    tryPlace("bishop", midCols.map(c => [1, c]).concat(getOpenBotSpawnSlots([1, 0])));
  } else if (budget >= 18) {
    tryPlace("queen", midCols.map(c => [1, c]).concat(getOpenBotSpawnSlots([1, 0])));
  } else if (budget >= 14) {
    tryPlace("bishop", midCols.map(c => [1, c]).concat(getOpenBotSpawnSlots([1, 0])));
    tryPlace("bishop", midCols.map(c => [0, c]).concat(getOpenBotSpawnSlots([1, 0])));
  } else if (budget >= 7) {
    tryPlace("bishop", midCols.map(c => [1, c]).concat(getOpenBotSpawnSlots([1, 0])));
  }

  while (placed < REQUIRED_PIECES) {
    if (budget >= 3 && openCols.length > 0) {
      const col = openCols.shift();
      if (tryPlace("rook", [[1, col], [0, col]])) continue;
    }
    if (budget >= 3 && tryPlace("rook", getOpenBotSpawnSlots([1, 0]))) continue;
    if (budget >= 2 && tryPlace("king", getOpenBotSpawnSlots([1, 0]))) continue;
    if (budget >= 1 && tryPlace("knight", getOpenBotSpawnSlots([1, 0]))) continue;
    if (!tryPlace("pawn", getOpenBotSpawnSlots([1, 0]))) break;
  }

  state.botPoints = budget;
}

function ptyrBuyAndDeploy() {
  let budget = state.botPoints;
  let placed = 0;

  const tryPlace = (type, candidates) => {
    if (placed >= REQUIRED_PIECES || budget < PIECE_DEFS[type].cost) return false;
    for (const [r, c] of candidates) {
      if (placeBotPieceAt(type, r, c)) {
        budget -= PIECE_DEFS[type].cost;
        placed++;
        return true;
      }
    }
    return false;
  };

  const openCols = [];
  for (let c = 0; c < BOARD_SIZE; c++) {
    if (!state.walls[0][c] && !state.walls[1][c] && !state.walls[2][c]) openCols.push(c);
  }
  const midCols = [5, 6, 4, 7, 3, 8];

  if (budget >= 26) {
    const mid = midCols.find(c => !state.walls[1][c] && !state.walls[0][c]) ?? 5;
    tryPlace("queen", [[1, mid], [0, mid], ...getOpenBotSpawnSlots([1, 0])]);
    tryPlace("bishop", [[1, mid - 1], [1, mid + 1], [0, mid - 1], [0, mid + 1], ...getOpenBotSpawnSlots([1, 0])]);
    if (budget >= 3 && openCols.length >= 2) {
      tryPlace("rook", [[1, openCols[0]], [1, openCols[openCols.length - 1]]]);
    }
    while (placed < REQUIRED_PIECES) {
      const filler = budget >= 7 && openCols.length >= 2 ? "bishop" : budget >= 3 ? "rook" : budget >= 2 ? "king" : "pawn";
      if (!tryPlace(filler, getOpenBotSpawnSlots([1, 0]))) break;
    }
  } else if (budget >= 18) {
    tryPlace("queen", midCols.map(c => [1, c]).concat(getOpenBotSpawnSlots([1, 0])));
    if (budget >= 7) tryPlace("bishop", midCols.map(c => [1, c]).concat(getOpenBotSpawnSlots([1, 0])));
    while (placed < REQUIRED_PIECES) {
      const filler = budget >= 3 ? "rook" : budget >= 2 ? "king" : "pawn";
      if (!tryPlace(filler, getOpenBotSpawnSlots([1, 0]))) break;
    }
  } else if (budget >= 4) {
    const leftSide = [0, 1, 2, 3].find(c => !state.walls[1][c] && !state.walls[2][c]) ?? ([0, 1, 2, 3].find(c => !state.walls[1][c]) ?? 0);
    const rightSide = [11, 10, 9, 8].find(c => !state.walls[1][c] && !state.walls[2][c]) ?? ([11, 10, 9, 8].find(c => !state.walls[1][c]) ?? 11);

    if (tryPlace("rook", [[1, leftSide], [0, leftSide]])) {
      tryPlace("pawn", [[0, leftSide + 1], [0, Math.max(0, leftSide - 1)], [1, leftSide + 1]]);
    }
    if (tryPlace("rook", [[1, rightSide], [0, rightSide]])) {
      tryPlace("pawn", [[0, rightSide - 1], [0, Math.min(11, rightSide + 1)], [1, rightSide - 1]]);
    }

    const bishopLane = midCols.find(c => !state.walls[1][c] && !state.walls[2][c + 1] && !state.walls[2][c - 1]);
    if (budget >= 7 && bishopLane !== undefined) {
      tryPlace("bishop", [[1, bishopLane], [0, bishopLane]]);
    } else if (budget >= 2) {
      tryPlace("king", midCols.map(c => [1, c]).concat(getOpenBotSpawnSlots([1, 0])));
    }

    while (placed < REQUIRED_PIECES) {
      const next = budget >= 3 ? "rook" : budget >= 2 ? "king" : "pawn";
      if (!tryPlace(next, getOpenBotSpawnSlots([1, 0]))) break;
    }
  } else if (budget >= 2) {
    const baseCol = midCols.find(c => !state.walls[1][c]) ?? 5;
    tryPlace("king", [[1, baseCol], [0, baseCol], ...getOpenBotSpawnSlots([1, 0])]);
    tryPlace("pawn", [[1, baseCol + 1], [1, baseCol - 1], [0, baseCol + 1], [0, baseCol - 1]]);
    while (placed < REQUIRED_PIECES) {
      if (!tryPlace("pawn", getOpenBotSpawnSlots([1, 0]))) break;
    }
  } else {
    const leftOpen = [0, 1, 2, 3, 4, 5].filter(c => !state.walls[1][c] && !state.walls[2][c]).length;
    const rightOpen = [6, 7, 8, 9, 10, 11].filter(c => !state.walls[1][c] && !state.walls[2][c]).length;
    const triCols = leftOpen >= rightOpen ? [2, 3, 4] : [7, 8, 9];
    const duoCols = leftOpen >= rightOpen ? [8, 9] : [2, 3];

    tryPlace("pawn", [[1, triCols[0]], [0, triCols[0]]]);
    tryPlace("pawn", [[0, triCols[1]], [1, triCols[1]]]);
    tryPlace("pawn", [[1, triCols[2]], [0, triCols[2]]]);
    tryPlace("pawn", [[1, duoCols[0]], [0, duoCols[0]]]);
    tryPlace("pawn", [[0, duoCols[1]], [1, duoCols[1]]]);

    while (placed < REQUIRED_PIECES) {
      if (!tryPlace("pawn", getOpenBotSpawnSlots([1, 0]))) break;
    }
  }

  state.botPoints = budget;
}

function botBuyPhase() {
  if (state.botProfile === "mitten") {
    mittenBuyAndDeploy();
    botSay("start");
    return;
  }
  if (state.botProfile === "ptyr") {
    ptyrBuyAndDeploy();
    botSay("start");
    return;
  }

  let budget = state.botPoints;
  const bought = [];
  const types = ["queen", "bishop", "rook", "king", "knight", "pawn"];

  while (bought.length < REQUIRED_PIECES) {
    const affordable = types.filter(t => PIECE_DEFS[t].cost <= budget);
    let pick = affordable[Math.floor(Math.random() * affordable.length)];
    if (state.botElo >= 200 && budget >= 7 && Math.random() < 0.55) {
      pick = budget >= 18 ? "queen" : "bishop";
    } else if (budget >= 3 && Math.random() < 0.5) {
      pick = "rook";
    }
    bought.push(pick);
    budget -= PIECE_DEFS[pick].cost;
  }

  state.botPoints = budget;
  const slots = getOpenBotSpawnSlots([1, 0]).sort(() => Math.random() - 0.5);
  bought.forEach((type, i) => {
    if (i < slots.length) placeBotPieceAt(type, slots[i][0], slots[i][1]);
  });
  botSay("start");
}

function evaluateBoardForSide(owner, visGrid) {
  let score = 0;
  const opp = owner === "bot" ? "player" : "bot";
  const isAggressivePtyr = owner === "bot" && state.botProfile === "ptyr";

  for (const p of state.pieces) {
    const val = (PIECE_DEFS[p.type].cost + 2) * 10;
    if (p.owner === owner) {
      score += val;
      if (isSquareDefendedBySide(p.r, p.c, owner)) score += isAggressivePtyr ? 1.5 : 3;
      if (isSquareDefendedBySide(p.r, p.c, opp)) score -= val * (isAggressivePtyr ? 0.25 : 0.45);
      if (isAggressivePtyr) {
        score += p.r * (p.type === "pawn" ? 2.4 : 1.6);
      }
    } else if (!visGrid || visGrid[p.r][p.c]) {
      score -= val * (isAggressivePtyr ? 1.35 : 1.0);
    }
  }
  return score;
}

function mittenMinimaxEvaluate() {
  let score = 0;
  for (const p of state.pieces) {
    const baseVal = (PIECE_DEFS[p.type].cost + 3) * 15;
    const mobility = getValidMoves(p).length * 1.4;
    const centerBonus = (12 - (Math.abs(5.5 - p.r) + Math.abs(5.5 - p.c))) * 0.9;
    const defended = isSquareDefendedBySide(p.r, p.c, p.owner) ? 6 : 0;
    const total = baseVal + mobility + centerBonus + defended;
    score += p.owner === "bot" ? total : -total;
  }
  return score;
}

function mittenMinimax(depth, alpha, beta, maximizingBot) {
  const botAlive = state.pieces.filter(p => p.owner === "bot");
  const playerAlive = state.pieces.filter(p => p.owner === "player");
  if (botAlive.length === 0) return -99999 - depth * 100;
  if (playerAlive.length === 0) return 99999 + depth * 100;
  if (depth === 0) return mittenMinimaxEvaluate();

  const sidePieces = maximizingBot ? botAlive : playerAlive;
  const candidates = [];
  for (const p of sidePieces) {
    for (const m of getValidMoves(p)) {
      const target = getPieceAt(m.r, m.c);
      const orderHint = target ? (PIECE_DEFS[target.type].cost + 5) * 20 : 0;
      candidates.push({ piece: p, move: m, target, orderHint });
    }
  }

  if (candidates.length === 0) return mittenMinimaxEvaluate();
  candidates.sort((a, b) => b.orderHint - a.orderHint);
  const branchLimit = depth >= 3 ? 16 : 12;
  const pruned = candidates.slice(0, branchLimit);

  if (maximizingBot) {
    let maxEval = -Infinity;
    for (const act of pruned) {
      const origR = act.piece.r, origC = act.piece.c;
      if (act.target) state.pieces = state.pieces.filter(x => x.id !== act.target.id);
      act.piece.r = act.move.r;
      act.piece.c = act.move.c;

      const ev = mittenMinimax(depth - 1, alpha, beta, false);

      act.piece.r = origR;
      act.piece.c = origC;
      if (act.target) state.pieces.push(act.target);

      if (ev > maxEval) maxEval = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const act of pruned) {
      const origR = act.piece.r, origC = act.piece.c;
      if (act.target) state.pieces = state.pieces.filter(x => x.id !== act.target.id);
      act.piece.r = act.move.r;
      act.piece.c = act.move.c;

      const ev = mittenMinimax(depth - 1, alpha, beta, true);

      act.piece.r = origR;
      act.piece.c = origC;
      if (act.target) state.pieces.push(act.target);

      if (ev < minEval) minEval = ev;
      if (ev < beta) beta = ev;
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

function chooseMittenPerfectMove() {
  const botPieces = state.pieces.filter(p => p.owner === "bot");
  let allMoves = [];
  for (const p of botPieces) {
    for (const m of getValidMoves(p)) {
      const target = getPieceAt(m.r, m.c);
      const orderHint = target ? (PIECE_DEFS[target.type].cost + 5) * 20 : 0;
      allMoves.push({ piece: p, move: m, target, orderHint });
    }
  }
  if (allMoves.length === 0) return null;
  allMoves.sort((a, b) => b.orderHint - a.orderHint);

  let bestScore = -Infinity;
  let bestAction = allMoves[0];
  let alpha = -Infinity;
  const beta = Infinity;

  for (const act of allMoves) {
    const origR = act.piece.r, origC = act.piece.c;
    if (act.target) state.pieces = state.pieces.filter(x => x.id !== act.target.id);
    act.piece.r = act.move.r;
    act.piece.c = act.move.c;

    const score = mittenMinimax(3, alpha, beta, false);

    act.piece.r = origR;
    act.piece.c = origC;
    if (act.target) state.pieces.push(act.target);

    if (score > bestScore) {
      bestScore = score;
      bestAction = act;
    }
    if (score > alpha) alpha = score;
  }
  return bestAction;
}

function ptyrLookaheadScore(piece, move, botVis) {
  const origR = piece.r, origC = piece.c;
  const captured = getPieceAt(move.r, move.c);
  const canSeeTarget = captured ? botVis[captured.r][captured.c] : false;

  if (captured && canSeeTarget) {
    state.pieces = state.pieces.filter(p => p.id !== captured.id);
  }
  piece.r = move.r;
  piece.c = move.c;

  let evalScore = evaluateBoardForSide("bot", botVis);

  if (captured && canSeeTarget) {
    evalScore += 32 + (PIECE_DEFS[captured.type].cost + 2) * 6;
  }

  const advanceDelta = move.r - origR;
  evalScore += advanceDelta * 4.5 + move.r * 1.4;

  const visiblePlayers = state.pieces.filter(p => p.owner === "player" && botVis[p.r][p.c]);
  for (const pp of visiblePlayers) {
    const dist = Math.hypot(move.r - pp.r, move.c - pp.c);
    evalScore += Math.max(0, 10 - dist) * 1.8;
  }

  let worstPlayerReply = 0;
  for (const pp of visiblePlayers) {
    for (const pm of getValidMoves(pp)) {
      const victim = getPieceAt(pm.r, pm.c);
      if (victim && victim.owner === "bot") {
        const loss = (PIECE_DEFS[victim.type].cost + 3) * 8;
        if (loss > worstPlayerReply) worstPlayerReply = loss;
      }
    }
  }
  evalScore -= worstPlayerReply * 0.55;

  let followUpBonus = 0;
  for (const nm of getValidMoves(piece)) {
    const nextTarget = getPieceAt(nm.r, nm.c);
    if (nextTarget && nextTarget.owner === "player" && botVis[nextTarget.r][nextTarget.c]) {
      followUpBonus += (PIECE_DEFS[nextTarget.type].cost + 2) * 6;
    }
  }
  evalScore += followUpBonus;

  piece.r = origR;
  piece.c = origC;
  if (captured && canSeeTarget) state.pieces.push(captured);

  const hasQueen = state.pieces.some(p => p.owner === "bot" && p.type === "queen");
  if (hasQueen && (piece.type === "queen" || piece.type === "bishop") && !captured) {
    const partner = state.pieces.find(p => p.owner === "bot" && p.id !== piece.id && (p.type === "queen" || p.type === "bishop"));
    if (partner && Math.hypot(move.r - partner.r, move.c - partner.c) <= 3.0) {
      evalScore += 6;
    }
  }

  if (Math.random() < 0.14) evalScore -= 24;
  return evalScore + (Math.random() * 2.5);
}

function botTakeTurn(isRapid = false) {
  if (state.phase !== "play") return;
  if (!isRapid && (state.turn !== "bot" || state.isLocal)) return;

  const botPieces = state.pieces.filter(p => p.owner === "bot");
  if (botPieces.length === 0) return;

  if (state.botProfile === "mitten") {
    const perfectAct = chooseMittenPerfectMove();
    if (!perfectAct) {
      if (!isRapid) endRound("tie");
      return;
    }
    executeMove(perfectAct.piece, perfectAct.move, isRapid);
    return;
  }

  const botVis = computeVisibility("bot");
  let actions = [];
  for (const p of botPieces) {
    for (const m of getValidMoves(p)) {
      if (state.botProfile === "ptyr") {
        actions.push({ piece: p, move: m, score: ptyrLookaheadScore(p, m, botVis) });
        continue;
      }

      const target = getPieceAt(m.r, m.c);
      const canSee = target ? botVis[target.r][target.c] : false;
      const jitter = state.botElo <= 120 ? 6 : state.botElo <= 210 ? 3.5 : 1.5;
      let score = Math.random() * jitter;

      if (target && canSee) {
        const tVal = PIECE_DEFS[target.type].cost + 4;
        const aVal = PIECE_DEFS[p.type].cost + 2;
        const defended = isSquareDefendedBySide(m.r, m.c, "player");
        if (!defended) score += 50 + tVal * 3;
        else if (tVal >= aVal) score += 25 + (tVal - aVal) * 2;
        else score += state.botElo <= 120 ? 4 : -15;
      }

      if (isSquareDefendedBySide(m.r, m.c, "player") && (!target || !canSee)) {
        score -= state.botElo <= 120 ? 18 : 30;
      }
      if (isSquareDefendedBySide(p.r, p.c, "player") && !isSquareDefendedBySide(m.r, m.c, "player")) {
        score += (PIECE_DEFS[p.type].cost + 3) * (state.botElo / 80);
      }

      score += (12 - (Math.abs(5.5 - m.r) + Math.abs(5.5 - m.c))) * 0.45;
      actions.push({ piece: p, move: m, score });
    }
  }

  if (actions.length === 0) {
    if (!isRapid) endRound("tie");
    return;
  }

  actions.sort((a, b) => b.score - a.score);
  let chosen = actions[0];
  if (chosen.score < 45 && state.botProfile !== "ptyr") {
    const pool = state.botElo <= 120 ? Math.min(3, actions.length) : state.botElo <= 210 ? Math.min(2, actions.length) : 1;
    chosen = actions[Math.floor(Math.random() * pool)];
  }
  executeMove(chosen.piece, chosen.move, isRapid);
}
