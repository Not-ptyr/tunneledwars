// ============================================================================
// sfx.js - Procedural Web Audio SFX & Fortnite-Style Radial Hearing Aid Ring
// ============================================================================

const SoundSystem = {
  ctx: null,
  cues: [], // { type: 'heal'|'shot'|'hurt'|'move', symbol, color, sourceEnt, x, y, life, maxLife }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  },

  getVolume(sx, sy, listenerX, listenerY, maxDist = 900) {
    const dist = Math.hypot(sx - listenerX, sy - listenerY);
    if (dist >= maxDist) return 0;
    return Math.max(0, 1 - dist / maxDist);
  },

  addCue(type, symbol, color, sourceEnt, x, y, duration = 1.15) {
    // Update existing cue from the same live entity & category so wedges smoothly track movement
    if (sourceEnt) {
      const existing = this.cues.find(c => c.sourceEnt === sourceEnt && c.type === type);
      if (existing) {
        existing.x = sourceEnt.x;
        existing.y = sourceEnt.y;
        existing.life = duration;
        existing.maxLife = duration;
        return;
      }
    }

    this.cues.push({
      type,
      symbol,
      color,
      sourceEnt: sourceEnt || null,
      x,
      y,
      life: duration,
      maxLife: duration
    });
  },

  // --------------------------------------------------------------------------
  // Procedural Sound Effects + Hearing Aid Radial Cues (Self-Filtered)
  // --------------------------------------------------------------------------

  playGunshot(weaponName, sourceEnt, sx, sy, listenerX, listenerY) {
    this.ensureContext();
    const vol = this.getVolume(sx, sy, listenerX, listenerY, 1050);

    // Never show your own gunshots on the Hearing Aid ring
    if ((!sourceEnt || !sourceEnt.isPlayer) && vol > 0.02) {
      this.addCue('shot', '!', '#ef4444', sourceEnt, sx, sy, 1.0);
    }

    if (!this.ctx || vol <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (weaponName === 'SP-07') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.28);
      gain.gain.setValueAtTime(0.26 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.31);
    } else if (weaponName === 'Shotty') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.22);
      gain.gain.setValueAtTime(0.28 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (weaponName === 'Tec-9') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(380, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.08);
      gain.gain.setValueAtTime(0.16 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.10);
    } else {
      // Mediqualizer pneumatic dart
      osc.type = 'sine';
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.11);
      gain.gain.setValueAtTime(0.15 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    }
  },

  playPlayerHurt(px, py) {
    this.ensureContext();
    // Red '-' damage pulse on the Hearing Aid ring when YOU take damage
    this.addCue('hurt', '-', '#ef4444', null, px, py, 0.85);

    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.linearRampToValueAtTime(85, now + 0.14);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  },

  playDig(sourceEnt, sx, sy, isMetal, isEnemy, listenerX, listenerY) {
    this.ensureContext();
    const vol = this.getVolume(sx, sy, listenerX, listenerY, 760);

    // Blue '!' for enemy digging blocks (ignores your own digging)
    if (isEnemy && (!sourceEnt || !sourceEnt.isPlayer) && vol > 0.02) {
      this.addCue('move', '!', '#38bdf8', sourceEnt, sx, sy, 0.95);
    }

    if (!this.ctx || vol <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isMetal ? 'triangle' : 'square';
    osc.frequency.setValueAtTime(isMetal ? 820 : 145, now);
    osc.frequency.exponentialRampToValueAtTime(isMetal ? 410 : 60, now + 0.08);
    gain.gain.setValueAtTime((isMetal ? 0.16 : 0.14) * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.10);
  },

  playFootstep(sourceEnt, sx, sy, listenerX, listenerY) {
    this.ensureContext();
    const vol = this.getVolume(sx, sy, listenerX, listenerY, 580);

    // Blue '!' for allies or enemies walking/running without Shift (ignores your own footsteps)
    if ((!sourceEnt || !sourceEnt.isPlayer) && vol > 0.04) {
      this.addCue('move', '!', '#38bdf8', sourceEnt, sx, sy, 0.75);
    }

    if (!this.ctx || vol <= 0.02) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.045);
    gain.gain.setValueAtTime(0.07 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  },

  playHealOrRevive(kind, sourceEnt, sx, sy, listenerX, listenerY) {
    this.ensureContext();
    const vol = this.getVolume(sx, sy, listenerX, listenerY, 950);

    // Green '+' for SUPERKit, ULTRAKit, and HSoda (ignores self-drink clutter if desired, tracks others)
    if ((!sourceEnt || !sourceEnt.isPlayer) && vol > 0.02) {
      this.addCue('heal', '+', '#22c55e', sourceEnt, sx, sy, 1.35);
    }

    if (!this.ctx || vol <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const baseFreq = kind === 'superkit' ? 520 : (kind === 'ultrakit' ? 440 : 360);
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.65, now + 0.24);
    gain.gain.setValueAtTime(0.18 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);
  },

  update(dt) {
    for (let i = this.cues.length - 1; i >= 0; i--) {
      const c = this.cues[i];
      // Continuously track live entity position as they move
      if (c.sourceEnt && !c.sourceEnt.dead) {
        c.x = c.sourceEnt.x;
        c.y = c.sourceEnt.y;
      }
      c.life -= dt;
      if (c.life <= 0) {
        this.cues.splice(i, 1);
      }
    }
  },

  // Render Fortnite-style radial visualize-sound-effects ring around the player
  renderRadialRing(ctx, listener, hasHearingAid) {
    if (!hasHearingAid || !listener || listener.dead) return;

    const ringRadius = 78;
    ctx.save();

    // Subtle circular tracking ring around the player
    ctx.strokeStyle = 'rgba(231, 223, 213, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(listener.x, listener.y, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    for (const c of this.cues) {
      const alpha = Math.max(0, Math.min(1, c.life / c.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;

      if (c.type === 'hurt') {
        // Red '-' damage pulse around the inner rim when you take damage
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(listener.x, listener.y, ringRadius - 6, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 16px Courier New';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('-', listener.x, listener.y - ringRadius - 14);
      } else {
        // Directional arc wedge pointing toward the live sound source
        const angle = Math.atan2(c.y - listener.y, c.x - listener.x);
        const arcSpread = 0.28;

        ctx.strokeStyle = c.color;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(listener.x, listener.y, ringRadius, angle - arcSpread, angle + arcSpread);
        ctx.stroke();

        // Symbol badge ('+' or '!') seated right outside the directional arc
        const badgeDist = ringRadius + 15;
        const bx = listener.x + Math.cos(angle) * badgeDist;
        const by = listener.y + Math.sin(angle) * badgeDist;

        ctx.fillStyle = 'rgba(9, 6, 4, 0.85)';
        ctx.beginPath();
        ctx.arc(bx, by, 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = c.color;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = c.color;
        ctx.font = 'bold 13px Courier New';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(c.symbol, bx, by + 0.5);
      }

      ctx.restore();
    }

    ctx.restore();
  }
};
