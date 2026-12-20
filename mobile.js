// ============================================================================
// mobile.js - Horizontal Mobile Touch Controls (Dual Joysticks & Action Pads)
// ============================================================================

const MobileControls = {
  enabled: false,
  moveVec: { x: 0, y: 0 },
  aimActive: false,
  aimVec: { x: 1, y: 0 },
  aimDist: 0,
  rmbToggled: false,
  sneakToggled: false,
  leftTouchId: null,
  rightTouchId: null,
  leftOrigin: { x: 0, y: 0 },
  rightOrigin: { x: 0, y: 0 },

  init() {
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const isSmallScreen = window.innerWidth <= 960;
    this.enabled = isTouch || isSmallScreen;

    const layer = document.getElementById('mobile-controls');
    if (!layer) return;

    // Allow manual toggle button or automatic touch detection
    this.syncVisibility();
    this.bindJoystickEvents();
  },

  toggle() {
    this.enabled = !this.enabled;
    this.rmbToggled = false;
    this.sneakToggled = false;
    this.moveVec = { x: 0, y: 0 };
    this.aimActive = false;
    this.syncVisibility();
  },

  syncVisibility() {
    const layer = document.getElementById('mobile-controls');
    const toggleBtn = document.getElementById('btn-mobile-toggle');
    if (layer) {
      layer.style.display = this.enabled ? 'block' : 'none';
    }
    if (toggleBtn) {
      toggleBtn.textContent = this.enabled ? '[M] Mobile: ON' : '[M] Mobile: OFF';
    }
  },

  bindJoystickEvents() {
    const leftZone = document.getElementById('joy-left-zone');
    const leftKnob = document.getElementById('joy-left-knob');
    const rightZone = document.getElementById('joy-right-zone');
    const rightKnob = document.getElementById('joy-right-knob');

    if (!leftZone || !rightZone) return;

    const maxRadius = 46;

    // Left Joystick: Movement
    leftZone.addEventListener('touchstart', e => {
      e.preventDefault();
      if (this.leftTouchId !== null) return;
      const t = e.changedTouches[0];
      this.leftTouchId = t.identifier;
      const rect = leftZone.getBoundingClientRect();
      this.leftOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      this.updateLeftKnob(t.clientX, t.clientY, leftKnob, maxRadius);
    }, { passive: false });

    leftZone.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.leftTouchId) {
          this.updateLeftKnob(t.clientX, t.clientY, leftKnob, maxRadius);
        }
      }
    }, { passive: false });

    const resetLeft = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.leftTouchId) {
          this.leftTouchId = null;
          this.moveVec = { x: 0, y: 0 };
          if (leftKnob) leftKnob.style.transform = 'translate(-50%, -50%)';
        }
      }
    };
    leftZone.addEventListener('touchend', resetLeft);
    leftZone.addEventListener('touchcancel', resetLeft);

    // Right Joystick: Drag to Aim + Hold to Fire / Prime Grenade
    rightZone.addEventListener('touchstart', e => {
      e.preventDefault();
      if (this.rightTouchId !== null) return;
      const t = e.changedTouches[0];
      this.rightTouchId = t.identifier;
      const rect = rightZone.getBoundingClientRect();
      this.rightOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      this.aimActive = true;
      this.updateRightKnob(t.clientX, t.clientY, rightKnob, maxRadius);

      if (typeof onMobileFireDown === 'function') onMobileFireDown();
    }, { passive: false });

    rightZone.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.rightTouchId) {
          this.updateRightKnob(t.clientX, t.clientY, rightKnob, maxRadius);
        }
      }
    }, { passive: false });

    const resetRight = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.rightTouchId) {
          this.rightTouchId = null;
          this.aimActive = false;
          if (rightKnob) rightKnob.style.transform = 'translate(-50%, -50%)';
          if (typeof onMobileFireUp === 'function') onMobileFireUp();
        }
      }
    };
    rightZone.addEventListener('touchend', resetRight);
    rightZone.addEventListener('touchcancel', resetRight);
  },

  updateLeftKnob(cx, cy, knob, maxR) {
    const dx = cx - this.leftOrigin.x;
    const dy = cy - this.leftOrigin.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const ang = Math.atan2(dy, dx);

    const kx = Math.cos(ang) * clamped;
    const ky = Math.sin(ang) * clamped;
    if (knob) knob.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;

    if (dist > 8) {
      this.moveVec = { x: Math.cos(ang) * (clamped / maxR), y: Math.sin(ang) * (clamped / maxR) };
    } else {
      this.moveVec = { x: 0, y: 0 };
    }
  },

  updateRightKnob(cx, cy, knob, maxR) {
    const dx = cx - this.rightOrigin.x;
    const dy = cy - this.rightOrigin.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const ang = Math.atan2(dy, dx);

    const kx = Math.cos(ang) * clamped;
    const ky = Math.sin(ang) * clamped;
    if (knob) knob.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;

    if (dist > 6) {
      this.aimVec = { x: Math.cos(ang), y: Math.sin(ang) };
      this.aimDist = clamped / maxR;
    }
  },

  toggleRmb() {
    this.rmbToggled = !this.rmbToggled;
    const btn = document.getElementById('m-btn-rmb');
    if (btn) btn.classList.toggle('active-toggle', this.rmbToggled);
  },

  toggleSneak() {
    this.sneakToggled = !this.sneakToggled;
    const btn = document.getElementById('m-btn-sneak');
    if (btn) btn.classList.toggle('active-toggle', this.sneakToggled);
  }
};
