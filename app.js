(function () {
  'use strict';

  const STORAGE_KEY = 'tactical_1v1_custom_config_v1';
  const MAG_SIZE = 30;
  const RELOAD_TIME = 1.15;
  const FIRE_COOLDOWN = 0.14;
  const DASH_COOLDOWN = 1.25;
  const DASH_DURATION = 0.16;

  const DEFAULT_CONFIG = {
    roomCode: '1V1-842',
    winRounds: 5,
    arenaTheme: 'bunker',
    ammoMode: 'unlimited',
    rivalSkill: 'tactical',
    soundEnabled: true
  };

  const ARENA_THEMES = {
    bunker: {
      floorA: '#0b1220',
      floorB: '#0f172a',
      gridColor: 'rgba(148, 163, 184, 0.07)',
      wallFill: '#1e293b',
      wallStroke: '#38bdf8',
      accentGlow: 'rgba(56, 189, 248, 0.16)'
    },
    courtyard: {
      floorA: '#0d151a',
      floorB: '#132029',
      gridColor: 'rgba(94, 234, 212, 0.06)',
      wallFill: '#1f2d36',
      wallStroke: '#2dd4bf',
      accentGlow: 'rgba(45, 212, 191, 0.15)'
    },
    outpost: {
      floorA: '#17110d',
      floorB: '#211812',
      gridColor: 'rgba(251, 146, 60, 0.07)',
      wallFill: '#2c2019',
      wallStroke: '#fb923c',
      accentGlow: 'rgba(251, 146, 60, 0.16)'
    }
  };

  const RIVAL_PROFILES = {
    casual: { speed: 155, fireRate: 0.42, accuracy: 0.76, reaction: 0.35 },
    tactical: { speed: 205, fireRate: 0.24, accuracy: 0.89, reaction: 0.18 },
    pro: { speed: 250, fireRate: 0.16, accuracy: 0.95, reaction: 0.10 }
  };

  const canvas = document.getElementById('gameCanvas');
  const arenaContainer = document.getElementById('arenaContainer');

  if (!canvas || !arenaContainer) {
    console.error('Missing required element: #gameCanvas or #arenaContainer');
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    console.error('Failed to initialize 2D context on #gameCanvas');
    return;
  }

  const dom = {
    p1HpText: document.getElementById('p1HpText'),
    p1HpFill: document.getElementById('p1HpFill'),
    p1AmmoText: document.getElementById('p1AmmoText'),
    reloadStatus: document.getElementById('reloadStatus'),
    p2HpText: document.getElementById('p2HpText'),
    p2HpFill: document.getElementById('p2HpFill'),
    modeBadge: document.getElementById('modeBadge'),
    hudRoomCode: document.getElementById('hudRoomCode'),
    lobbyRoomCode: document.getElementById('lobbyRoomCode'),
    p1Score: document.getElementById('p1Score'),
    p2Score: document.getElementById('p2Score'),
    roundNumber: document.getElementById('roundNumber'),
    soundToggleBtn: document.getElementById('soundToggleBtn'),
    soundIconOn: document.getElementById('soundIconOn'),
    soundIconOff: document.getElementById('soundIconOff'),
    openLobbyBtn: document.getElementById('openLobbyBtn'),
    lobbyOverlay: document.getElementById('lobbyOverlay'),
    winRoundsSelect: document.getElementById('winRoundsSelect'),
    arenaThemeSelect: document.getElementById('arenaThemeSelect'),
    ammoModeSelect: document.getElementById('ammoModeSelect'),
    rivalSkillSelect: document.getElementById('rivalSkillSelect'),
    newRoomCodeBtn: document.getElementById('newRoomCodeBtn'),
    startMatchBtn: document.getElementById('startMatchBtn'),
    roundBanner: document.getElementById('roundBanner'),
    bannerSubtitle: document.getElementById('bannerSubtitle'),
    bannerTitle: document.getElementById('bannerTitle'),
    nextRoundBtn: document.getElementById('nextRoundBtn'),
    moveStickZone: document.getElementById('moveStickZone'),
    moveStickKnob: document.getElementById('moveStickKnob'),
    dashBtn: document.getElementById('dashBtn'),
    reloadBtn: document.getElementById('reloadBtn'),
    fireBtn: document.getElementById('fireBtn')
  };

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }

    unlock() {
      if (!this.enabled) return;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    playShot(isPlayer) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isPlayer ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(isPlayer ? 520 : 390, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.085);
    }

    playHit() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.11);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    playRoundEnd(victory) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = victory ? [440, 554.37, 659.25] : [330, 277.18, 220];
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.09);
        gain.gain.setValueAtTime(0.1, now + idx * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.18);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + idx * 0.09);
        osc.stop(now + idx * 0.09 + 0.19);
      });
    }
  }

  function loadConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_CONFIG };
      return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    } catch (_) {
      return { ...DEFAULT_CONFIG };
    }
  }

  function saveConfig(cfg) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function generateRoomCode() {
    const num = Math.floor(100 + Math.random() * 899);
    return `1V1-${num}`;
  }

  const state = {
    phase: 'LOBBY',
    config: loadConfig(),
    width: 800,
    height: 500,
    round: 1,
    p1Score: 0,
    p2Score: 0,
    lastRoundWinner: null,
    player: {
      x: 160,
      y: 250,
      radius: 18,
      speed: 225,
      hp: 100,
      maxHp: 100,
      ammo: MAG_SIZE,
      reloading: false,
      reloadTimer: 0,
      fireTimer: 0,
      dashTimer: 0,
      dashCooldownTimer: 0,
      aimAngle: 0,
      color: '#38bdf8'
    },
    rival: {
      x: 640,
      y: 250,
      radius: 18,
      hp: 100,
      maxHp: 100,
      fireTimer: 0.3,
      strafeDir: 1,
      strafeTimer: 0.8,
      aimAngle: Math.PI,
      color: '#f97316'
    },
    bullets: [],
    particles: [],
    obstacles: [],
    ambientDots: [],
    keys: new Set(),
    pointer: {
      x: 400,
      y: 250,
      firing: false,
      activeStick: false,
      stickId: null,
      moveX: 0,
      moveY: 0
    },
    lastTime: 0,
    elapsed: 0
  };

  const sound = new SoundEngine();
  sound.enabled = state.config.soundEnabled;

  function syncSoundUi() {
    if (sound.enabled) {
      dom.soundIconOn.classList.remove('hidden');
      dom.soundIconOff.classList.add('hidden');
    } else {
      dom.soundIconOn.classList.add('hidden');
      dom.soundIconOff.classList.remove('hidden');
    }
  }

  function syncLobbyInputs() {
    dom.winRoundsSelect.value = String(state.config.winRounds);
    dom.arenaThemeSelect.value = state.config.arenaTheme;
    dom.ammoModeSelect.value = state.config.ammoMode;
    dom.rivalSkillSelect.value = state.config.rivalSkill;
    dom.hudRoomCode.textContent = state.config.roomCode;
    dom.lobbyRoomCode.textContent = state.config.roomCode;
    dom.modeBadge.textContent =
      state.config.ammoMode === 'unlimited' ? 'UNLIMITED AMMO' : 'LIMITED AMMO';
  }

  function syncHud() {
    const p1Pct = Math.max(0, (state.player.hp / state.player.maxHp) * 100);
    const p2Pct = Math.max(0, (state.rival.hp / state.rival.maxHp) * 100);

    dom.p1HpText.textContent = String(Math.ceil(Math.max(0, state.player.hp)));
    dom.p2HpText.textContent = String(Math.ceil(Math.max(0, state.rival.hp)));
    dom.p1HpFill.style.width = `${p1Pct}%`;
    dom.p2HpFill.style.width = `${p2Pct}%`;

    dom.p1Score.textContent = String(state.p1Score);
    dom.p2Score.textContent = String(state.p2Score);
    dom.roundNumber.textContent = String(state.round);

    if (state.config.ammoMode === 'unlimited') {
      dom.p1AmmoText.textContent = 'INF / INF';
      dom.reloadStatus.textContent = 'UNLIMITED';
      dom.reloadStatus.classList.remove('reloading');
    } else {
      dom.p1AmmoText.textContent = `${state.player.ammo} / ${MAG_SIZE}`;
      if (state.player.reloading) {
        dom.reloadStatus.textContent = 'RELOADING';
        dom.reloadStatus.classList.add('reloading');
      } else {
        dom.reloadStatus.textContent = state.player.ammo === 0 ? 'EMPTY [R]' : 'READY';
        dom.reloadStatus.classList.remove('reloading');
      }
    }
  }

  function buildObstacles() {
    const w = state.width;
    const h = state.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const blockW = Math.max(46, Math.min(76, w * 0.08));
    const blockH = Math.max(46, Math.min(76, h * 0.13));

    state.obstacles = [
      { x: cx - blockW * 0.5, y: cy - blockH * 0.5, w: blockW, h: blockH },
      { x: w * 0.28 - blockW * 0.5, y: h * 0.26 - blockH * 0.5, w: blockW * 0.85, h: blockH * 0.85 },
      { x: w * 0.28 - blockW * 0.5, y: h * 0.74 - blockH * 0.5, w: blockW * 0.85, h: blockH * 0.85 },
      { x: w * 0.72 - blockW * 0.5, y: h * 0.26 - blockH * 0.5, w: blockW * 0.85, h: blockH * 0.85 },
      { x: w * 0.72 - blockW * 0.5, y: h * 0.74 - blockH * 0.5, w: blockW * 0.85, h: blockH * 0.85 }
    ];
  }

  function buildAmbientDots() {
    state.ambientDots = [];
    for (let i = 0; i < 28; i += 1) {
      state.ambientDots.push({
        x: Math.random() * state.width,
        y: Math.random() * state.height,
        r: 1.2 + Math.random() * 2.2,
        vx: (Math.random() - 0.5) * 14,
        vy: (Math.random() - 0.5) * 14,
        alpha: 0.12 + Math.random() * 0.22
      });
    }
  }

  function resizeCanvas() {
    const rect = arenaContainer.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = Math.max(320, Math.floor(rect.width));
    state.height = Math.max(340, Math.floor(rect.height));

    canvas.width = Math.floor(state.width * dpr);
    canvas.height = Math.floor(state.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    buildObstacles();
    if (state.ambientDots.length === 0) {
      buildAmbientDots();
    }
    clampEntityToArena(state.player);
    clampEntityToArena(state.rival);
  }

  function clampEntityToArena(ent) {
    const pad = ent.radius + 14;
    ent.x = Math.max(pad, Math.min(state.width - pad, ent.x));
    ent.y = Math.max(pad, Math.min(state.height - pad, ent.y));
  }

  function resolveObstacleCollision(ent) {
    clampEntityToArena(ent);
    for (let i = 0; i < state.obstacles.length; i += 1) {
      const box = state.obstacles[i];
      const closestX = Math.max(box.x, Math.min(ent.x, box.x + box.w));
      const closestY = Math.max(box.y, Math.min(ent.y, box.y + box.h));
      const dx = ent.x - closestX;
      const dy = ent.y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < ent.radius * ent.radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = ent.radius - dist;
        ent.x += (dx / dist) * overlap;
        ent.y += (dy / dist) * overlap;
      }
    }
  }

  function pointHitsObstacle(x, y) {
    for (let i = 0; i < state.obstacles.length; i += 1) {
      const box = state.obstacles[i];
      if (x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) {
        return true;
      }
    }
    return false;
  }

  function resetRoundPositions() {
    state.player.x = Math.max(60, state.width * 0.14);
    state.player.y = state.height * 0.5;
    state.player.hp = state.player.maxHp;
    state.player.ammo = MAG_SIZE;
    state.player.reloading = false;
    state.player.reloadTimer = 0;
    state.player.fireTimer = 0;
    state.player.dashTimer = 0;
    state.player.dashCooldownTimer = 0;

    state.rival.x = Math.min(state.width - 60, state.width * 0.86);
    state.rival.y = state.height * 0.5;
    state.rival.hp = state.rival.maxHp;
    state.rival.fireTimer = 0.35;
    state.rival.strafeDir = Math.random() > 0.5 ? 1 : -1;

    state.bullets = [];
    syncHud();
  }

  function startNewMatch() {
    sound.unlock();
    state.round = 1;
    state.p1Score = 0;
    state.p2Score = 0;
    state.lastRoundWinner = null;
    state.particles = [];
    resetRoundPositions();
    state.phase = 'PLAYING';
    dom.lobbyOverlay.classList.add('hidden');
    dom.roundBanner.classList.add('hidden');
    syncHud();
  }

  function spawnBurst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 55 + Math.random() * 190;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.25 + Math.random() * 0.25,
        maxLife: 0.5,
        size: 2.5 + Math.random() * 3.5,
        color
      });
    }
  }

  function triggerReload() {
    if (state.config.ammoMode === 'unlimited') return;
    if (state.player.reloading || state.player.ammo >= MAG_SIZE) return;
    state.player.reloading = true;
    state.player.reloadTimer = RELOAD_TIME;
    syncHud();
  }

  function triggerDash() {
    if (state.phase !== 'PLAYING') return;
    if (state.player.dashCooldownTimer > 0) return;
    state.player.dashTimer = DASH_DURATION;
    state.player.dashCooldownTimer = DASH_COOLDOWN;
    spawnBurst(state.player.x, state.player.y, '#38bdf8', 8);
  }

  function fireBullet(owner, angle, speed, damage, color) {
    const muzzleX = owner.x + Math.cos(angle) * (owner.radius + 8);
    const muzzleY = owner.y + Math.sin(angle) * (owner.radius + 8);
    state.bullets.push({
      owner,
      x: muzzleX,
      y: muzzleY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 4.5,
      damage,
      color,
      life: 1.4
    });
  }

  function updatePlayer(dt) {
    const p = state.player;
    if (p.fireTimer > 0) p.fireTimer -= dt;
    if (p.dashCooldownTimer > 0) p.dashCooldownTimer -= dt;

    if (p.reloading) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        p.reloading = false;
        p.ammo = MAG_SIZE;
        syncHud();
      }
    }

    let moveX = state.pointer.moveX;
    let moveY = state.pointer.moveY;

    if (state.keys.has('KeyW') || state.keys.has('ArrowUp')) moveY -= 1;
    if (state.keys.has('KeyS') || state.keys.has('ArrowDown')) moveY += 1;
    if (state.keys.has('KeyA') || state.keys.has('ArrowLeft')) moveX -= 1;
    if (state.keys.has('KeyD') || state.keys.has('ArrowRight')) moveX += 1;

    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }

    let speed = p.speed;
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      speed = p.speed * 2.4;
      if (Math.hypot(moveX, moveY) < 0.1) {
        moveX = Math.cos(p.aimAngle);
        moveY = Math.sin(p.aimAngle);
      }
    }

    p.x += moveX * speed * dt;
    p.y += moveY * speed * dt;
    resolveObstacleCollision(p);

    const dxAim = state.pointer.x - p.x;
    const dyAim = state.pointer.y - p.y;
    if (Math.hypot(dxAim, dyAim) > 4) {
      p.aimAngle = Math.atan2(dyAim, dxAim);
    }

    const wantsFire = state.pointer.firing || state.keys.has('Space');
    if (wantsFire && p.fireTimer <= 0 && !p.reloading) {
      if (state.config.ammoMode === 'limited') {
        if (p.ammo <= 0) {
          triggerReload();
          return;
        }
        p.ammo -= 1;
        syncHud();
      }
      p.fireTimer = FIRE_COOLDOWN;
      fireBullet(p, p.aimAngle, 640, 18, '#38bdf8');
      sound.playShot(true);
    }
  }

  function updateRival(dt) {
    const r = state.rival;
    const p = state.player;
    const profile = RIVAL_PROFILES[state.config.rivalSkill] || RIVAL_PROFILES.tactical;

    r.strafeTimer -= dt;
    if (r.strafeTimer <= 0) {
      r.strafeDir *= -1;
      r.strafeTimer = 0.65 + Math.random() * 0.9;
    }

    const toPlayerX = p.x - r.x;
    const toPlayerY = p.y - r.y;
    const dist = Math.hypot(toPlayerX, toPlayerY) || 1;
    const dirX = toPlayerX / dist;
    const dirY = toPlayerY / dist;
    const perpX = -dirY * r.strafeDir;
    const perpY = dirX * r.strafeDir;

    let moveX = perpX * 0.78;
    let moveY = perpY * 0.78;
    if (dist > 310) {
      moveX += dirX * 0.55;
      moveY += dirY * 0.55;
    } else if (dist < 145) {
      moveX -= dirX * 0.45;
      moveY -= dirY * 0.45;
    }

    const mLen = Math.hypot(moveX, moveY) || 1;
    r.x += (moveX / mLen) * profile.speed * dt;
    r.y += (moveY / mLen) * profile.speed * dt;
    resolveObstacleCollision(r);

    const spread = (1 - profile.accuracy) * 0.45;
    const jitter = (Math.random() - 0.5) * spread;
    r.aimAngle = Math.atan2(toPlayerY, toPlayerX) + jitter;

    r.fireTimer -= dt;
    if (r.fireTimer <= 0) {
      r.fireTimer = profile.fireRate * (0.85 + Math.random() * 0.35);
      fireBullet(r, r.aimAngle, 520, 14, '#f97316');
      sound.playShot(false);
    }
  }

  function finishRound(winnerKey) {
    state.phase = 'ROUND_OVER';
    state.lastRoundWinner = winnerKey;
    if (winnerKey === 'P1') {
      state.p1Score += 1;
    } else {
      state.p2Score += 1;
    }
    syncHud();

    const targetWins = Number(state.config.winRounds) || 5;
    const matchEnded = state.p1Score >= targetWins || state.p2Score >= targetWins;

    if (matchEnded) {
      const playerWonMatch = state.p1Score > state.p2Score;
      sound.playRoundEnd(playerWonMatch);
      dom.bannerSubtitle.textContent = `FINAL SCORE ${state.p1Score} - ${state.p2Score}`;
      dom.bannerTitle.textContent = playerWonMatch ? 'MATCH VICTORY' : 'RIVAL WON MATCH';
      dom.nextRoundBtn.textContent = 'PLAY AGAIN';
    } else {
      sound.playRoundEnd(winnerKey === 'P1');
      dom.bannerSubtitle.textContent = `ROUND ${state.round} COMPLETE`;
      dom.bannerTitle.textContent = winnerKey === 'P1' ? 'ROUND WON' : 'ROUND LOST';
      dom.nextRoundBtn.textContent = 'NEXT ROUND';
    }

    dom.roundBanner.classList.remove('hidden');
  }

  function updateBullets(dt) {
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const b = state.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;

      if (
        b.life <= 0 ||
        b.x < 0 ||
        b.x > state.width ||
        b.y < 0 ||
        b.y > state.height ||
        pointHitsObstacle(b.x, b.y)
      ) {
        spawnBurst(b.x, b.y, b.color, 4);
        state.bullets.splice(i, 1);
        continue;
      }

      if (b.owner === state.player) {
        const hitDist = Math.hypot(b.x - state.rival.x, b.y - state.rival.y);
        if (hitDist <= state.rival.radius + b.radius) {
          state.rival.hp = Math.max(0, state.rival.hp - b.damage);
          spawnBurst(b.x, b.y, '#f97316', 9);
          sound.playHit();
          state.bullets.splice(i, 1);
          syncHud();
          if (state.rival.hp <= 0 && state.phase === 'PLAYING') {
            finishRound('P1');
            return;
          }
        }
      } else {
        const hitDist = Math.hypot(b.x - state.player.x, b.y - state.player.y);
        if (hitDist <= state.player.radius + b.radius) {
          state.player.hp = Math.max(0, state.player.hp - b.damage);
          spawnBurst(b.x, b.y, '#38bdf8', 9);
          sound.playHit();
          state.bullets.splice(i, 1);
          syncHud();
          if (state.player.hp <= 0 && state.phase === 'PLAYING') {
            finishRound('P2');
            return;
          }
        }
      }
    }
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
      }
    }

    for (let i = 0; i < state.ambientDots.length; i += 1) {
      const d = state.ambientDots[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.x < 0) d.x = state.width;
      if (d.x > state.width) d.x = 0;
      if (d.y < 0) d.y = state.height;
      if (d.y > state.height) d.y = 0;
    }
  }

  function drawArena() {
    const theme = ARENA_THEMES[state.config.arenaTheme] || ARENA_THEMES.bunker;
    ctx.fillStyle = theme.floorA;
    ctx.fillRect(0, 0, state.width, state.height);

    const tile = 48;
    ctx.strokeStyle = theme.gridColor;
    ctx.lineWidth = 1;
    for (let x = 0; x <= state.width; x += tile) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, state.height);
      ctx.stroke();
    }
    for (let y = 0; y <= state.height; y += tile) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(state.width, y);
      ctx.stroke();
    }

    const pulseRadius = Math.max(state.width, state.height) * 0.42 + Math.sin(state.elapsed * 2) * 12;
    const grad = ctx.createRadialGradient(
      state.width * 0.5,
      state.height * 0.5,
      20,
      state.width * 0.5,
      state.height * 0.5,
      pulseRadius
    );
    grad.addColorStop(0, theme.accentGlow);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, state.width, state.height);

    for (let i = 0; i < state.ambientDots.length; i += 1) {
      const d = state.ambientDots[i];
      ctx.fillStyle = `rgba(226, 232, 240, ${d.alpha})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < state.obstacles.length; i += 1) {
      const box = state.obstacles[i];
      ctx.fillStyle = theme.wallFill;
      ctx.strokeStyle = theme.wallStroke;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(box.x, box.y, box.w, box.h, 6);
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawFighter(fighter, label) {
    ctx.save();
    ctx.translate(fighter.x, fighter.y);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, fighter.radius * 0.85, fighter.radius * 0.9, fighter.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(fighter.aimAngle);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(4, -3.5, fighter.radius + 8, 7);

    ctx.rotate(-fighter.aimAngle);
    ctx.fillStyle = fighter.color;
    ctx.beginPath();
    ctx.arc(0, 0, fighter.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#080c14';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 0.5);

    ctx.restore();
  }

  function renderFrame() {
    drawArena();

    for (let i = 0; i < state.bullets.length; i += 1) {
      const b = state.bullets[i];
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < state.particles.length; i += 1) {
      const pt = state.particles[i];
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    drawFighter(state.player, 'P1');
    drawFighter(state.rival, 'P2');
  }

  function gameLoop(timestamp) {
    if (!state.lastTime) state.lastTime = timestamp;
    const rawDt = (timestamp - state.lastTime) / 1000;
    state.lastTime = timestamp;
    const dt = Math.min(rawDt, 0.05);
    state.elapsed += dt;

    if (state.phase === 'PLAYING') {
      updatePlayer(dt);
      updateRival(dt);
      updateBullets(dt);
    }

    updateParticles(dt);
    renderFrame();
    requestAnimationFrame(gameLoop);
  }

  function bindEvents() {
    window.addEventListener('resize', resizeCanvas);

    window.addEventListener('keydown', (e) => {
      state.keys.add(e.code);
      if (e.code === 'KeyR') {
        triggerReload();
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        triggerDash();
      } else if (e.code === 'Space') {
        e.preventDefault();
      }
    });

    window.addEventListener('keyup', (e) => {
      state.keys.delete(e.code);
    });

    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      state.pointer.x = e.clientX - rect.left;
      state.pointer.y = e.clientY - rect.top;
    });

    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        sound.unlock();
        const rect = canvas.getBoundingClientRect();
        state.pointer.x = e.clientX - rect.left;
        state.pointer.y = e.clientY - rect.top;
        state.pointer.firing = true;
      }
    });

    window.addEventListener('mouseup', () => {
      state.pointer.firing = false;
    });

    dom.fireBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sound.unlock();
      state.pointer.firing = true;
    });

    const stopFire = () => {
      state.pointer.firing = false;
    };
    dom.fireBtn.addEventListener('pointerup', stopFire);
    dom.fireBtn.addEventListener('pointercancel', stopFire);
    dom.fireBtn.addEventListener('pointerleave', stopFire);

    dom.reloadBtn.addEventListener('click', (e) => {
      e.preventDefault();
      triggerReload();
    });

    dom.dashBtn.addEventListener('click', (e) => {
      e.preventDefault();
      triggerDash();
    });

    const maxStickOffset = 32;
    dom.moveStickZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sound.unlock();
      state.pointer.activeStick = true;
      state.pointer.stickId = e.pointerId;
      dom.moveStickZone.setPointerCapture(e.pointerId);
    });

    dom.moveStickZone.addEventListener('pointermove', (e) => {
      if (!state.pointer.activeStick || e.pointerId !== state.pointer.stickId) return;
      const rect = dom.moveStickZone.getBoundingClientRect();
      const centerX = rect.left + rect.width * 0.5;
      const centerY = rect.top + rect.height * 0.5;
      let dx = e.clientX - centerX;
      let dy = e.clientY - centerY;
      const dist = Math.hypot(dx, dy);
      if (dist > maxStickOffset) {
        dx = (dx / dist) * maxStickOffset;
        dy = (dy / dist) * maxStickOffset;
      }
      dom.moveStickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      state.pointer.moveX = dx / maxStickOffset;
      state.pointer.moveY = dy / maxStickOffset;
    });

    const releaseStick = (e) => {
      if (e.pointerId !== state.pointer.stickId) return;
      state.pointer.activeStick = false;
      state.pointer.stickId = null;
      state.pointer.moveX = 0;
      state.pointer.moveY = 0;
      dom.moveStickKnob.style.transform = 'translate(0px, 0px)';
    };

    dom.moveStickZone.addEventListener('pointerup', releaseStick);
    dom.moveStickZone.addEventListener('pointercancel', releaseStick);

    dom.soundToggleBtn.addEventListener('click', () => {
      sound.enabled = !sound.enabled;
      state.config.soundEnabled = sound.enabled;
      saveConfig(state.config);
      syncSoundUi();
      if (sound.enabled) sound.unlock();
    });

    dom.openLobbyBtn.addEventListener('click', () => {
      state.phase = 'LOBBY';
      syncLobbyInputs();
      dom.lobbyOverlay.classList.remove('hidden');
    });

    dom.newRoomCodeBtn.addEventListener('click', () => {
      state.config.roomCode = generateRoomCode();
      saveConfig(state.config);
      syncLobbyInputs();
    });

    dom.startMatchBtn.addEventListener('click', () => {
      state.config.winRounds = Number(dom.winRoundsSelect.value) || 5;
      state.config.arenaTheme = dom.arenaThemeSelect.value;
      state.config.ammoMode = dom.ammoModeSelect.value;
      state.config.rivalSkill = dom.rivalSkillSelect.value;
      saveConfig(state.config);
      syncLobbyInputs();
      startNewMatch();
    });

    dom.nextRoundBtn.addEventListener('click', () => {
      const targetWins = Number(state.config.winRounds) || 5;
      const matchEnded = state.p1Score >= targetWins || state.p2Score >= targetWins;
      if (matchEnded) {
        startNewMatch();
      } else {
        state.round += 1;
        resetRoundPositions();
        state.phase = 'PLAYING';
        dom.roundBanner.classList.add('hidden');
      }
    });
  }

  resizeCanvas();
  syncSoundUi();
  syncLobbyInputs();
  syncHud();
  bindEvents();
  requestAnimationFrame(gameLoop);
})();
