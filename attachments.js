// ============================================================================
// attachments.js - Connor's Workshop, Skeleton Wizard & Gun Attachments
// ============================================================================

const ATTACHMENTS = [
  {
    id: 'cowsneck',
    name: "Cow's Neck",
    allowedClasses: ['medic', 'builder'],
    gunLabel: 'Mediqualizer / Tec-9',
    metalCost: 6,
    goldCost: 3,
    charges: -1, // Permanent on current life
    desc: '+6 DMG, -0.08s cooldown on firerate! "A mere improvement..."'
  },
  {
    id: 'slugs',
    name: 'Slugs',
    allowedClasses: ['digger'],
    gunLabel: 'Shotty',
    metalCost: 4,
    goldCost: 1,
    charges: 18,
    desc: '+6 more pellets with +2 DMG each. Applies for next 18 shots. "Strong, Expendable."'
  },
  {
    id: 'zombifier',
    name: 'Zombifier',
    allowedClasses: ['medic'],
    gunLabel: 'Mediqualizer',
    metalCost: 1,
    goldCost: 2,
    charges: 6,
    desc: '6 DMG, slowly drains enemy Max HP & turns them undead (6 shots). "NOT TO BE APPLIED TO TEAMMATES" (drains allies down to 90 HP).'
  },
  {
    id: 'fyrewreck',
    name: '"FyreWreck" Rounds',
    allowedClasses: ['spotlight', 'digger', 'builder', 'medic'],
    gunLabel: 'All Guns',
    metalCost: 12,
    goldCost: 3,
    charges: 4,
    desc: 'Wounds for 10 DMG; target ticks for 5s then explodes for 85 AoE DMG! "Watch them betray their teammates.."'
  },
  {
    id: 'salt',
    name: 'Salt',
    allowedClasses: ['spotlight', 'digger', 'builder'],
    gunLabel: 'Non-Mediqualizer Guns',
    metalCost: 18,
    goldCost: 5,
    charges: 45,
    desc: '"To add salt to the wound.." Adds Mediqualizer poison to any non-Mediqualizer gun for 45 shots.'
  }
];

const AttachmentSystem = {
  workshops: [],

  generateWorkshops(rows, cols, grid, hiddenLava) {
    this.workshops = [];
    // Place in reachable 4 corners + 1 random underground spot, buried under Dirt
    const spots = [
      { r: 2, c: 2 },
      { r: 2, c: cols - 3 },
      { r: rows - 3, c: 2 },
      { r: rows - 3, c: cols - 3 }
    ];

    let randR = Math.floor(rows / 2) + (Math.random() < 0.5 ? -4 : 4);
    let randC = Math.floor(cols / 2) + (Math.random() < 0.5 ? -5 : 5);
    randR = Math.max(4, Math.min(rows - 5, randR));
    randC = Math.max(6, Math.min(cols - 7, randC));
    spots.push({ r: randR, c: randC });

    spots.forEach((pt, idx) => {
      this.workshops.push({
        id: idx,
        row: pt.r,
        col: pt.c
      });
      if (grid && grid[pt.r]) {
        // Bury under Dirt (1) so players dig out Connor's entrance
        grid[pt.r][pt.c] = 1;
      }
      if (hiddenLava && hiddenLava[pt.r]) {
        hiddenLava[pt.r][pt.c] = false;
      }
    });
  },

  isWorkshopTile(r, c) {
    return this.workshops.some(w => w.row === r && w.col === c);
  },

  getNearbyWorkshop(player, grid, tileSize) {
    if (!player) return null;
    for (const w of this.workshops) {
      // Must be dug out first (grid === 0 or floor === 5/6)
      const tile = grid && grid[w.row] ? grid[w.row][w.col] : 1;
      if (tile !== 0 && tile !== 5 && tile !== 6) continue;
      const wx = (w.col + 0.5) * tileSize;
      const wy = (w.row + 0.5) * tileSize;
      if (Math.hypot(player.x - wx, player.y - wy) <= tileSize * 1.45) {
        return w;
      }
    }
    return null;
  },

  renderWorkshops(ctx, grid, tileSize) {
    const pulse = 0.55 + Math.sin(performance.now() * 0.005) * 0.35;
    for (const w of this.workshops) {
      const tile = grid && grid[w.row] ? grid[w.row][w.col] : 1;
      const x = w.col * tileSize;
      const y = w.row * tileSize;
      const cx = x + tileSize * 0.5;
      const cy = y + tileSize * 0.5;

      if (tile === 0 || tile === 5 || tile === 6) {
        // Uncovered Connor's Workshop portal pad
        ctx.fillStyle = '#1b1026';
        ctx.fillRect(x + 6, y + 6, tileSize - 12, tileSize - 12);

        ctx.strokeStyle = `rgba(192, 132, 252, ${pulse})`;
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 8, y + 8, tileSize - 16, tileSize - 16);

        ctx.beginPath();
        ctx.arc(cx, cy, tileSize * 0.24, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#e9d5ff';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText("CONNOR [F]", cx, y + tileSize - 11);
      } else {
        // Buried entrance: glowing purple arcane cracks so players know to dig here!
        ctx.save();
        ctx.strokeStyle = `rgba(192, 132, 252, ${pulse})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cx - 14, cy - 10);
        ctx.lineTo(cx - 2, cy - 3);
        ctx.lineTo(cx + 12, cy - 12);
        ctx.moveTo(cx - 2, cy - 3);
        ctx.lineTo(cx + 4, cy + 13);
        ctx.stroke();

        ctx.fillStyle = `rgba(216, 180, 254, ${pulse})`;
        ctx.beginPath();
        ctx.arc(cx - 2, cy - 3, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  },

  drawConnorAvatar() {
    const c = document.getElementById('connor-canvas');
    if (!c) return;
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);

    g.fillStyle = '#190f24';
    g.fillRect(0, 0, 140, 140);

    // Purple Wizard Robe
    g.fillStyle = '#581c87';
    g.beginPath();
    g.moveTo(32, 140);
    g.lineTo(48, 92);
    g.lineTo(92, 92);
    g.lineTo(108, 140);
    g.closePath();
    g.fill();

    // Robe Gold Trim
    g.strokeStyle = '#facc15';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(70, 92);
    g.lineTo(70, 140);
    g.stroke();

    // Skeleton Skull
    g.fillStyle = '#e5e7eb';
    g.beginPath();
    g.arc(70, 68, 20, 0, Math.PI * 2);
    g.fill();
    g.fillRect(58, 78, 24, 14);

    // Jaw Teeth
    g.fillStyle = '#111827';
    g.fillRect(62, 85, 3, 6);
    g.fillRect(68, 85, 3, 6);
    g.fillRect(74, 85, 3, 6);

    // Glowing Eye Sockets
    g.fillStyle = '#090d16';
    g.beginPath();
    g.arc(62, 66, 5, 0, Math.PI * 2);
    g.arc(78, 66, 5, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = '#c084fc';
    g.beginPath();
    g.arc(62, 66, 2.2, 0, Math.PI * 2);
    g.arc(78, 66, 2.2, 0, Math.PI * 2);
    g.fill();

    // Wizard Hat Brim & Cone
    g.fillStyle = '#6b21a8';
    g.fillRect(38, 48, 64, 6);
    g.beginPath();
    g.moveTo(46, 48);
    g.lineTo(74, 10);
    g.lineTo(94, 48);
    g.closePath();
    g.fill();

    // Staff Orb
    g.strokeStyle = '#78350f';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(116, 140);
    g.lineTo(116, 44);
    g.stroke();

    g.fillStyle = '#a855f7';
    g.beginPath();
    g.arc(116, 38, 8, 0, Math.PI * 2);
    g.fill();
  },

  drawGunPreview(playerObj) {
    const c = document.getElementById('gun-preview-canvas');
    const lbl = document.getElementById('ws-gun-label');
    if (!c || !playerObj) return;
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);

    // Blueprint grid lines
    g.fillStyle = '#0c0812';
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = 'rgba(168, 85, 247, 0.16)';
    g.lineWidth = 1;
    for (let x = 0; x < c.width; x += 15) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, c.height); g.stroke();
    }
    for (let y = 0; y < c.height; y += 15) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(c.width, y); g.stroke();
    }

    const cls = playerObj.classKey;
    const mod = playerObj.attachment ? playerObj.attachment.id : null;
    let gunName = 'SP-07 SNIPER';

    g.save();
    g.translate(35, 50);

    if (cls === 'spotlight') {
      gunName = 'SP-07 SPOTLIGHT RIFLE';
      // Stock & Receiver
      g.fillStyle = '#475569';
      g.fillRect(0, -4, 55, 12);
      // Long Barrel
      g.fillStyle = '#94a3b8';
      g.fillRect(55, -2, 78, 6);
      // Spotlight Scope
      g.fillStyle = '#fbbf24';
      g.fillRect(25, -14, 34, 8);
    } else if (cls === 'digger') {
      gunName = 'HEAVY SHOTTY';
      // Wooden Pump & Stock
      g.fillStyle = '#92400e';
      g.fillRect(0, -3, 35, 13);
      g.fillRect(55, 3, 32, 8);
      // Thick Barrel
      g.fillStyle = '#64748b';
      g.fillRect(35, -6, 75, 10);
    } else if (cls === 'builder') {
      gunName = 'TEC-9 SMG';
      // Compact Receiver & Shroud
      g.fillStyle = '#334155';
      g.fillRect(20, -6, 68, 13);
      // Grip & Extended Mag
      g.fillStyle = '#1e293b';
      g.fillRect(26, 7, 11, 20);
      g.fillRect(54, 7, 10, 26);
    } else {
      gunName = 'MEDIQUALIZER DART GUN';
      // Sleek Cyan Body
      g.fillStyle = '#0284c7';
      g.fillRect(15, -5, 65, 12);
      // Glass Chemical Vial
      g.fillStyle = mod === 'zombifier' ? '#4ade80' : '#38bdf8';
      g.fillRect(32, -12, 28, 6);
      // Needle Barrel
      g.fillStyle = '#e2e8f0';
      g.fillRect(80, -1, 26, 3);
    }

    // Visual Attachment Overlay on Gun Blueprint
    if (mod === 'cowsneck') {
      g.fillStyle = '#f97316';
      g.fillRect(88, -6, 18, 12);
    } else if (mod === 'slugs') {
      g.fillStyle = '#ef4444';
      g.fillRect(42, 10, 8, 14);
      g.fillRect(53, 10, 8, 14);
    } else if (mod === 'zombifier') {
      g.fillStyle = '#22c55e';
      g.beginPath(); g.arc(50, -10, 7, 0, Math.PI * 2); g.fill();
    } else if (mod === 'fyrewreck') {
      g.fillStyle = '#ef4444';
      g.beginPath(); g.arc(96, 6, 8, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#facc15';
      g.fillRect(94, -5, 4, 5);
    } else if (mod === 'salt') {
      g.fillStyle = '#f8fafc';
      g.fillRect(45, -15, 14, 9);
    }

    g.restore();

    if (lbl) {
      const modText = playerObj.attachment
        ? ` [${playerObj.attachment.name}${playerObj.attachment.charges > 0 ? ` (${playerObj.attachment.charges})` : ''}]`
        : ' [STOCK]';
      lbl.textContent = gunName + modText;
    }
  },

  open(playerObj, onCraftCallback) {
    const modal = document.getElementById('workshop-modal');
    if (!modal || !playerObj) return;
    modal.style.display = 'flex';
    this.drawConnorAvatar();
    this.drawGunPreview(playerObj);
    this.renderItems(playerObj, onCraftCallback);
  },

  close() {
    const modal = document.getElementById('workshop-modal');
    if (modal) modal.style.display = 'none';
  },

  isOpen() {
    const modal = document.getElementById('workshop-modal');
    return modal && modal.style.display === 'flex';
  },

  renderItems(playerObj, onCraftCallback) {
    const container = document.getElementById('ws-items');
    const metalSpan = document.getElementById('ws-metal');
    const goldSpan = document.getElementById('ws-gold');
    if (!container || !playerObj) return;

    metalSpan.textContent = playerObj.metal;
    goldSpan.textContent = playerObj.gold;
    container.innerHTML = '';

    ATTACHMENTS.forEach(att => {
      const compatible = att.allowedClasses.includes(playerObj.classKey);
      const canAfford = playerObj.metal >= att.metalCost && playerObj.gold >= att.goldCost;
      const alreadyEquipped = playerObj.attachment && playerObj.attachment.id === att.id;

      const card = document.createElement('div');
      card.className = 'shop-card';
      card.style.borderColor = compatible ? '#581c87' : '#292524';

      card.innerHTML = `
        <div class="shop-card-head">
          <span style="color:${compatible ? '#e9d5ff' : '#78716c'};">${att.name}</span>
          <span class="shop-price" style="border-color:#9333ea; color:#e9d5ff;">${att.metalCost}M + ${att.goldCost}g</span>
        </div>
        <div class="shop-desc">${att.desc}</div>
        <button class="shop-buy" style="background:${compatible ? '#a855f7' : '#3f3126'}; color:#fff;" ${(!compatible || !canAfford) ? 'disabled' : ''}>
          ${!compatible ? `ONLY: ${att.gunLabel.toUpperCase()}` : (!canAfford ? 'NEED METAL & GOLD' : (alreadyEquipped ? 'RE-APPLY MOD' : 'FORGE ATTACHMENT'))}
        </button>
      `;

      const btn = card.querySelector('button');
      btn.onclick = () => {
        if (!compatible || playerObj.metal < att.metalCost || playerObj.gold < att.goldCost) return;
        playerObj.metal -= att.metalCost;
        playerObj.gold -= att.goldCost;
        playerObj.attachment = {
          id: att.id,
          name: att.name,
          charges: att.charges
        };
        this.drawGunPreview(playerObj);
        this.renderItems(playerObj, onCraftCallback);
        if (typeof onCraftCallback === 'function') onCraftCallback(att);
      };

      container.appendChild(card);
    });
  }
};
