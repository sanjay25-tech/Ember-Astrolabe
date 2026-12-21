/* ============================================================
   EMBER ASTROLABE — game.js
   Core game engine orchestrator, requestAnimationFrame loop,
   state machine, tutorial, HUD sync, hazards & persistence.
   ============================================================ */
(function () {
  "use strict";

  const {
    ARENA, GRAVITY_VECTORS, ACTIONS_PER_SHIFT,
    clamp, dist, rectOverlap, formatTime, updateMovingPlatforms
  } = window.EA_PHYSICS;
  const { buildLevels } = window.EA_LEVELS;
  const AudioEngine = window.EA_AUDIO;
  const SpriteAtlas = window.EA_SPRITES;
  const Player = window.EA_PLAYER;
  const AstrolabeSystem = window.EA_ASTROLABE;
  const InputController = window.EA_CONTROLS;
  const Renderer = window.EA_RENDERER;

  const STORAGE_KEY = "ember_astrolabe_save_v1";

  class EmberAstrolabeGame {
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      this.ctx = this.canvas.getContext("2d");

      this.audio = new AudioEngine();
      this.sprites = new SpriteAtlas();
      this.player = new Player();
      this.astrolabe = new AstrolabeSystem();
      this.controls = new InputController(this);
      this.renderer = new Renderer(this.sprites);

      this.settings = this.loadSettings();
      this.bestScore = this.settings.bestScore || 0;
      this.applyAudioSettings();

      this.state = "menu"; // menu | levels | howto | settings | playing | paused | victory | gameover
      this.levelIndex = 0;
      this.levelData = null;

      this.score = 0;
      this.timeLeft = 180;
      this.totalDuration = 180;
      this.actionCount = 0;
      this.totalActions = 0;
      this.gravityDir = 0;
      this.gravityShifts = 0;
      this.selectedRing = 0;
      this.triangulated = false;
      this.jumpBufferTimer = 0;

      // Visual juice & effects
      this.worldTime = 0;
      this.shakeTime = 0;
      this.shakeMag = 0;
      this.gravityWaves = [];
      this.particles = [];
      this.smoke = [];
      this.floatTexts = [];
      this.toastTimer = null;
      this.bannerTimer = null;
      this.victoryDelayTimer = null;

      this.dom = this.cacheDOM();
      this.initAmbientParticles();
      this.bindUIEvents();
      this.controls.bind();
      this.syncSettingsUI();
      this.updateMobileVisibility();

      // Load Level 1 behind Main Menu so the workshop is alive immediately
      this.loadLevel(0, false);
      this.updateHUD();

      this.lastFrame = performance.now();
      requestAnimationFrame((t) => this.loop(t));
    }

    loadSettings() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          return {
            muted: !!parsed.muted,
            musicVol: typeof parsed.musicVol === "number" ? parsed.musicVol : 55,
            sfxVol: typeof parsed.sfxVol === "number" ? parsed.sfxVol : 75,
            reducedShake: !!parsed.reducedShake,
            forceMobile: !!parsed.forceMobile,
            bestScore: Number(parsed.bestScore) || 0
          };
        }
      } catch (_) {}
      return { muted: false, musicVol: 55, sfxVol: 75, reducedShake: false, forceMobile: false, bestScore: 0 };
    }

    saveSettings() {
      this.settings.bestScore = this.bestScore;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
      } catch (_) {}
    }

    applyAudioSettings() {
      this.audio.setMuted(this.settings.muted);
      this.audio.setMusicVolume(this.settings.musicVol / 100);
      this.audio.setSfxVolume(this.settings.sfxVol / 100);
    }

    cacheDOM() {
      return {
        hud: document.getElementById("hud"),
        hudLevel: document.getElementById("hud-level"),
        hudHealth: document.getElementById("hud-health"),
        hudStars: document.getElementById("hud-stars"),
        hudStarText: document.getElementById("hud-star-text"),
        timerBox: document.getElementById("timer-box"),
        hudTimer: document.getElementById("hud-timer"),
        hudDawnFill: document.getElementById("hud-dawn-fill"),
        gravityDial: document.getElementById("gravity-dial"),
        hudGravityDir: document.getElementById("hud-gravity-dir"),
        actionBadge: document.querySelector(".action-badge"),
        hudActions: document.getElementById("hud-actions"),
        actionPips: document.querySelectorAll("#action-pips span"),

        tutorialBox: document.getElementById("tutorial-box"),
        tutorialText: document.getElementById("tutorial-text"),
        interactBar: document.getElementById("interact-bar"),
        interactName: document.getElementById("interact-node-name"),
        interactHint: document.getElementById("interact-hint"),

        gravityBanner: document.getElementById("gravity-banner"),
        gravityBannerText: document.getElementById("gravity-banner-text"),
        toastMsg: document.getElementById("toast-msg"),
        transitionVeil: document.getElementById("transition-veil"),
        mobileControls: document.getElementById("mobile-controls"),

        overlayMenu: document.getElementById("overlay-menu"),
        overlayLevels: document.getElementById("overlay-levels"),
        overlayHowto: document.getElementById("overlay-howto"),
        overlaySettings: document.getElementById("overlay-settings"),
        overlayPause: document.getElementById("overlay-pause"),
        overlayVictory: document.getElementById("overlay-victory"),
        overlayGameover: document.getElementById("overlay-gameover"),

        btnMute: document.getElementById("btn-mute"),
        btnMenuMute: document.getElementById("btn-menu-mute"),
        btnPauseMute: document.getElementById("btn-pause-mute"),

        setMusic: document.getElementById("set-music-vol"),
        setSfx: document.getElementById("set-sfx-vol"),
        setMusicVal: document.getElementById("set-music-val"),
        setSfxVal: document.getElementById("set-sfx-val"),
        setShake: document.getElementById("set-reduced-shake"),
        setMobile: document.getElementById("set-force-mobile"),

        victoryEyebrow: document.getElementById("victory-eyebrow"),
        victoryTitle: document.getElementById("victory-title"),
        victorySub: document.getElementById("victory-sub"),
        victoryTime: document.getElementById("victory-time"),
        victoryActions: document.getElementById("victory-actions"),
        victoryShifts: document.getElementById("victory-shifts"),
        victoryScore: document.getElementById("victory-score"),
        btnNextLevel: document.getElementById("btn-next-level"),

        gameoverTitle: document.getElementById("gameover-title"),
        gameoverReason: document.getElementById("gameover-reason"),
        gameoverLevel: document.getElementById("gameover-level"),
        gameoverStars: document.getElementById("gameover-stars"),
        gameoverActions: document.getElementById("gameover-actions"),
        gameoverScore: document.getElementById("gameover-score")
      };
    }

    initAmbientParticles() {
      this.particles = [];
      for (let i = 0; i < 42; i++) {
        this.particles.push({
          x: ARENA.left + Math.random() * (ARENA.right - ARENA.left),
          y: ARENA.top + Math.random() * (ARENA.bottom - ARENA.top),
          vx: (Math.random() - 0.5) * 18,
          vy: -14 - Math.random() * 28,
          life: 1 + Math.random() * 3,
          maxLife: 4,
          size: 2 + Math.random() * 2.5,
          color: Math.random() < 0.25 ? "#7dd3fc" : Math.random() < 0.6 ? "#ff9838" : "#ffe08a",
          ambient: true
        });
      }
    }

    updateMobileVisibility() {
      const isTouch = window.matchMedia("(hover: none) and (pointer: coarse)").matches ||
        "ontouchstart" in window || navigator.maxTouchPoints > 0;
      const enable = isTouch || this.settings.forceMobile;
      this.dom.mobileControls.classList.toggle("enabled", enable);
    }

    bindUIEvents() {
      const clickBtn = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener("click", () => { this.audio.playClick(); fn(); });
      };

      clickBtn("btn-start", () => this.startGame(0));
      clickBtn("btn-open-levels", () => this.setScreen("levels"));
      clickBtn("btn-open-howto", () => this.setScreen("howto"));
      clickBtn("btn-open-settings", () => this.setScreen("settings"));
      clickBtn("btn-levels-back", () => this.setScreen("menu"));
      clickBtn("btn-howto-back", () => this.setScreen("menu"));
      clickBtn("btn-howto-play", () => this.startGame(0));
      clickBtn("btn-settings-back", () => this.setScreen("menu"));

      clickBtn("btn-pause", () => this.togglePause());
      clickBtn("btn-resume", () => this.togglePause());
      clickBtn("btn-hud-restart", () => this.startGame(this.levelIndex));
      clickBtn("btn-pause-restart", () => this.startGame(this.levelIndex));
      clickBtn("btn-pause-levels", () => this.setScreen("levels"));
      clickBtn("btn-pause-menu", () => this.setScreen("menu"));

      clickBtn("btn-next-level", () => {
        this.startGame(this.levelIndex < 1 ? this.levelIndex + 1 : 0);
      });
      clickBtn("btn-victory-restart", () => this.startGame(this.levelIndex));
      clickBtn("btn-victory-levels", () => this.setScreen("levels"));
      clickBtn("btn-victory-menu", () => this.setScreen("menu"));

      clickBtn("btn-gameover-restart", () => this.startGame(this.levelIndex));
      clickBtn("btn-gameover-levels", () => this.setScreen("levels"));
      clickBtn("btn-gameover-menu", () => this.setScreen("menu"));

      // Sound mute toggles
      const doMuteToggle = () => {
        this.audio.unlock();
        this.settings.muted = this.audio.toggleMute();
        this.saveSettings();
        this.syncSettingsUI();
      };
      ["btn-mute", "btn-menu-mute", "btn-pause-mute"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener("click", doMuteToggle);
      });

      // Settings sliders & checkboxes
      if (this.dom.setMusic) {
        this.dom.setMusic.addEventListener("input", () => {
          this.audio.unlock();
          this.settings.musicVol = Number(this.dom.setMusic.value);
          this.applyAudioSettings();
          this.saveSettings();
          this.syncSettingsUI();
        });
      }
      if (this.dom.setSfx) {
        this.dom.setSfx.addEventListener("input", () => {
          this.audio.unlock();
          this.settings.sfxVol = Number(this.dom.setSfx.value);
          this.applyAudioSettings();
          this.saveSettings();
          this.syncSettingsUI();
        });
      }
      if (this.dom.setShake) {
        this.dom.setShake.addEventListener("change", () => {
          this.settings.reducedShake = this.dom.setShake.checked;
          this.saveSettings();
        });
      }
      if (this.dom.setMobile) {
        this.dom.setMobile.addEventListener("change", () => {
          this.settings.forceMobile = this.dom.setMobile.checked;
          this.saveSettings();
          this.updateMobileVisibility();
        });
      }

      // Level select buttons
      document.querySelectorAll(".btn-play-level").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.audio.playClick();
          this.startGame(Number(btn.getAttribute("data-level")) || 0);
        });
      });

      // Contextual interact bar buttons
      clickBtn("btn-bar-ccw", () => { if (this.state === "playing") this.tryRotateRing(-1, true); });
      clickBtn("btn-bar-cw", () => { if (this.state === "playing") this.tryRotateRing(1, true); });
      clickBtn("btn-bar-act", () => { if (this.state === "playing") this.tryInteract(); });
    }

    syncSettingsUI() {
      const m = this.settings.muted;
      if (this.dom.btnMute) this.dom.btnMute.textContent = m ? "🔇" : "🔊";
      if (this.dom.btnMenuMute) this.dom.btnMenuMute.textContent = m ? "Sound: Off" : "Sound: On";
      if (this.dom.btnPauseMute) this.dom.btnPauseMute.textContent = m ? "Sound: Off" : "Sound: On";
      if (this.dom.setMusic) this.dom.setMusic.value = String(this.settings.musicVol);
      if (this.dom.setSfx) this.dom.setSfx.value = String(this.settings.sfxVol);
      if (this.dom.setMusicVal) this.dom.setMusicVal.textContent = `${this.settings.musicVol}%`;
      if (this.dom.setSfxVal) this.dom.setSfxVal.textContent = `${this.settings.sfxVol}%`;
      if (this.dom.setShake) this.dom.setShake.checked = this.settings.reducedShake;
      if (this.dom.setMobile) this.dom.setMobile.checked = this.settings.forceMobile;
    }

    // ==================== STATE TRANSITIONS ====================
    setScreen(screen) {
      this.state = screen;
      [
        this.dom.overlayMenu, this.dom.overlayLevels, this.dom.overlayHowto,
        this.dom.overlaySettings, this.dom.overlayPause,
        this.dom.overlayVictory, this.dom.overlayGameover
      ].forEach((el) => el && el.classList.add("hidden"));

      const showHud = screen === "playing" || screen === "paused";
      this.dom.hud.classList.toggle("hidden", !showHud);
      this.dom.interactBar.classList.toggle("hidden", screen !== "playing");
      this.dom.mobileControls.classList.toggle("hidden", screen !== "playing");
      this.dom.tutorialBox.classList.toggle("hidden", screen !== "playing" || !this.levelData?.tutorial?.length);

      if (screen === "menu") this.dom.overlayMenu.classList.remove("hidden");
      if (screen === "levels") this.dom.overlayLevels.classList.remove("hidden");
      if (screen === "howto") this.dom.overlayHowto.classList.remove("hidden");
      if (screen === "settings") this.dom.overlaySettings.classList.remove("hidden");
      if (screen === "paused") this.dom.overlayPause.classList.remove("hidden");
      if (screen === "victory") this.dom.overlayVictory.classList.remove("hidden");
      if (screen === "gameover") this.dom.overlayGameover.classList.remove("hidden");

      if (screen !== "playing") {
        this.controls.clearKeys();
      }
    }

    startGame(levelIdx) {
      clearTimeout(this.victoryDelayTimer);
      this.dom.transitionVeil.classList.add("active");
      setTimeout(() => {
        this.loadLevel(levelIdx, true);
        this.setScreen("playing");
        this.updateHUD();
        if (levelIdx === 0) {
          this.showToast("Level 1: Click or drag the Astrolabe rings, or use Node A & B!");
        } else {
          this.showToast("Level 2: Dodge warning Charcoal Drafts & align all 3 rings!");
        }
        setTimeout(() => {
          this.dom.transitionVeil.classList.remove("active");
        }, 140);
      }, 210);
    }

    togglePause() {
      if (this.state === "playing") {
        this.setScreen("paused");
      } else if (this.state === "paused") {
        this.setScreen("playing");
        this.lastFrame = performance.now();
      }
    }

    loadLevel(idx, resetStats) {
      const levels = buildLevels();
      this.levelIndex = clamp(idx, 0, levels.length - 1);
      const raw = levels[this.levelIndex];

      this.astrolabe.reset();
      this.astrolabe.hydrateRings(raw.rings);

      raw.drafts.forEach((d) => {
        d.pos = (d.travelMin + d.travelMax) * 0.5;
        d.moveDir = 1;
        d.timer = d.phaseOffset || 0;
        d.phase = "idle";
        d.warnSounded = false;
      });

      this.levelData = raw;
      this.timeLeft = raw.duration;
      this.totalDuration = raw.duration;
      this.actionCount = 0;
      this.totalActions = 0;
      this.gravityDir = 0;
      this.gravityShifts = 0;
      this.selectedRing = 0;
      this.triangulated = false;
      this.controls.astrolabeFocus = false;
      this.jumpBufferTimer = 0;
      this.score = resetStats ? 0 : this.score;

      this.gravityWaves = [];
      this.floatTexts = [];
      this.smoke = [];
      this.player.reset(raw.spawn);
    }

    // ==================== ASTROLABE & ACTIONS ====================
    getAlignedStarCount() {
      const rings = this.levelData.rings;
      if (this.levelIndex === 0) {
        let count = 0;
        if (rings[0].aligned) count++;
        if (rings[1].aligned) count++;
        if (this.triangulated) count++;
        return count;
      }
      return rings.filter((r) => r.aligned).length;
    }

    getNearbyContext() {
      const pc = this.player.getCenter();
      const astro = this.levelData.astrolabe;
      const core = this.levelData.ignitionCore;

      const coreDist = Math.min(dist(pc.x, pc.y, core.x, core.y), dist(pc.x, pc.y, astro.x, astro.y));
      if (this.astrolabe.allAligned(this.levelData.rings) && coreDist < 130) {
        return { type: "core", dist: coreDist, label: "IGNITION CORE" };
      }

      let bestNode = null;
      let bestDist = Infinity;
      this.levelData.nodes.forEach((n, idx) => {
        const d = dist(pc.x, pc.y, n.x, n.y);
        if (d < 96 && d < bestDist) {
          bestDist = d;
          bestNode = { type: "node", nodeIndex: idx, node: n, dist: d, label: n.label };
        }
      });
      if (bestNode) return bestNode;

      const astroDist = dist(pc.x, pc.y, astro.x, astro.y);
      if (astroDist < astro.outerRadius + 64) {
        return { type: "astrolabe", dist: astroDist, label: this.levelData.rings[this.selectedRing].name.toUpperCase() };
      }

      if (coreDist < 96) {
        return { type: "core-locked", dist: coreDist, label: "IGNITION CORE" };
      }
      return null;
    }

    registerAction(labelText) {
      this.totalActions++;
      this.actionCount++;
      const pc = this.player.getCenter();
      if (labelText) this.spawnFloatText(pc.x, pc.y - 34, labelText, "#ffdd96");

      if (this.actionCount >= ACTIONS_PER_SHIFT) {
        this.actionCount = 0;
        this.triggerGravityShift();
      }
      this.updateHUD();
    }

    triggerGravityShift() {
      this.gravityDir = (this.gravityDir + 1) % 4;
      this.gravityShifts++;
      this.audio.playGravityShift();

      const g = GRAVITY_VECTORS[this.gravityDir];
      this.player.grounded = false;
      this.player.ridingPlatform = null;
      this.player.coyote = 0;
      this.player.vx += g.gx * 135;
      this.player.vy += g.gy * 135;

      const pc = this.player.getCenter();
      this.gravityWaves.push({ x: this.levelData.astrolabe.x, y: this.levelData.astrolabe.y, r: 24, maxR: 920, alpha: 0.95 });
      this.gravityWaves.push({ x: pc.x, y: pc.y, r: 10, maxR: 260, alpha: 0.85 });

      this.addScreenShake(0.32, 7.5);
      this.showGravityBanner(`${g.name} ${g.symbol}`);
      this.spawnBurst(this.levelData.astrolabe.x, this.levelData.astrolabe.y, 26, "#7dd3fc", 240);
    }

    selectRing(ringIndex, fxX, fxY) {
      this.selectedRing = clamp(ringIndex, 0, this.levelData.rings.length - 1);
      this.controls.astrolabeFocus = true;
      const ring = this.levelData.rings[this.selectedRing];
      this.audio.playClick();
      if (fxX !== undefined && fxY !== undefined) {
        this.spawnBurst(fxX, fxY, 12, "#ffe08a", 140);
      }
      this.showToast(`Selected ${ring.name} — Use ←/→, Q/R, or drag ring!`);
      this.updateHUD();
    }

    cycleSelectedRing(delta) {
      const len = this.levelData.rings.length;
      this.selectedRing = (this.selectedRing + delta + len) % len;
      this.audio.playClick();
      this.showToast(`Selected ${this.levelData.rings[this.selectedRing].name}`);
      this.updateHUD();
    }

    tryInteract() {
      const ctx = this.getNearbyContext();
      if (!ctx) {
        // Toggle astrolabe focus if player presses E directly in open air
        this.cycleSelectedRing(1);
        this.controls.astrolabeFocus = true;
        return;
      }

      if (ctx.type === "core") {
        this.tryInteractCore();
        return;
      }
      if (ctx.type === "core-locked") {
        this.audio.playRingMismatch();
        this.astrolabe.mismatchPulse = 1;
        this.showToast("Align every astrolabe ring before igniting the Core!");
        return;
      }
      if (ctx.type === "node") {
        this.selectRing(ctx.node.ringIndex, ctx.node.x, ctx.node.y);
        this.registerAction("FOCUS");
        return;
      }
      if (ctx.type === "astrolabe") {
        this.cycleSelectedRing(1);
        this.registerAction("CYCLE");
      }
    }

    tryInteractCore() {
      if (this.triangulated) return;
      if (!this.astrolabe.allAligned(this.levelData.rings)) {
        this.audio.playRingMismatch();
        this.astrolabe.mismatchPulse = 1;
        this.showToast("Align all star-bearing gates first to triangulate!");
        return;
      }

      this.triangulated = true;
      this.astrolabe.triangulating = true;
      this.score += 500 + Math.round(this.timeLeft * 6);
      this.audio.playTriangulation();

      const hs = this.levelData.hiddenStar;
      this.spawnBurst(hs.x, hs.y, 58, "#7dd3fc", 340);
      this.spawnBurst(this.levelData.astrolabe.x, this.levelData.astrolabe.y, 44, "#ffe999", 300);
      this.spawnFloatText(hs.x, hs.y - 28, "★ STAR BEARING FOUND!", "#e0f2fe");
      this.addScreenShake(0.35, 6);
      this.updateHUD();

      this.victoryDelayTimer = setTimeout(() => {
        if (this.state === "playing") this.triggerVictory();
      }, 950);
    }

    tryRotateRing(dir, allowRemote = false) {
      if (this.triangulated) return;
      const ctx = this.getNearbyContext();
      if (!allowRemote && (!ctx || ctx.type === "core-locked")) {
        this.showToast("Move near an Astrolabe Node or click/drag a ring directly.");
        return;
      }

      if (ctx && ctx.type === "node" && !this.controls.pointerDown) {
        this.selectedRing = ctx.node.ringIndex;
      }

      const ring = this.levelData.rings[this.selectedRing];
      const wasAligned = ring.aligned;
      ring.step += dir;
      ring.aligned = this.astrolabe.checkRingAligned(ring);

      this.audio.playRingRotate(dir);
      const gate = this.astrolabe.getGatePos(this.levelData.astrolabe, ring);
      this.spawnBurst(gate.x, gate.y, 10, ring.aligned ? "#7dd3fc" : "#ff9b42", 120);

      if (ring.aligned && !wasAligned) {
        ring.flash = 1.0;
        this.score += 250;
        this.audio.playRingAlign();
        this.addScreenShake(0.22, 4.5);
        this.spawnBurst(this.levelData.astrolabe.x, this.levelData.astrolabe.y, 30, "#7dd3fc", 250);
        if (this.astrolabe.allAligned(this.levelData.rings)) {
          this.showToast("★ All rings aligned! Press E at the glowing Core to triangulate!");
        } else {
          this.showToast(`★ ${ring.name} aligned with its Star Bearing!`);
        }
      } else if (!ring.aligned && wasAligned) {
        ring.errorFlash = 1.0;
        this.audio.playRingMismatch();
        this.score = Math.max(0, this.score - 40);
        this.showToast(`${ring.name} rotated out of alignment!`);
      } else {
        ring.errorFlash = 0.25;
      }

      this.registerAction(dir > 0 ? "↻" : "↺");
    }

    damagePlayer(sourceX, sourceY) {
      if (this.player.invuln > 0 || this.state !== "playing") return;
      this.player.hp = Math.max(0, this.player.hp - 1);
      this.player.invuln = 1.5;
      this.audio.playDamage();
      this.addScreenShake(0.32, 9);

      const pc = this.player.getCenter();
      const dx = pc.x - sourceX;
      const dy = pc.y - sourceY;
      const len = Math.max(1, Math.hypot(dx, dy));
      this.player.vx = (dx / len) * 290;
      this.player.vy = (dy / len) * 290;
      this.spawnBurst(pc.x, pc.y, 24, "#ff5733", 240);
      this.spawnFloatText(pc.x, pc.y - 30, "-1 LIFE", "#ff7566");

      this.updateHUD();
      if (this.player.hp <= 0) {
        this.triggerGameOver("Overwhelmed by Charcoal Drafts", "The scorching soot blasts extinguished your lantern.");
      }
    }

    triggerVictory() {
      this.state = "victory";
      this.bestScore = Math.max(this.bestScore, this.score);
      this.saveSettings();
      this.audio.playVictory();
      this.controls.clearKeys();

      const isFinal = this.levelIndex >= 1;
      this.dom.victoryEyebrow.textContent = isFinal ? "THE FINAL FORGE COMPLETE" : "LEVEL 1 COMPLETE";
      this.dom.victoryTitle.textContent = isFinal ? "Grand Astrolabe Mastered!" : "First Alignment Discovered!";
      this.dom.victorySub.textContent = isFinal
        ? "All star bearings triangulated before dawn. The Cinder-Hearth shines eternal!"
        : "You mastered gravity rotation and triangulation. Ready for The Final Forge?";

      this.dom.victoryTime.textContent = formatTime(this.timeLeft);
      this.dom.victoryActions.textContent = String(this.totalActions);
      this.dom.victoryShifts.textContent = String(this.gravityShifts);
      this.dom.victoryScore.textContent = String(this.score);
      this.dom.btnNextLevel.textContent = isFinal ? "Play Again" : "Continue to Level 2";

      this.setScreen("victory");
    }

    triggerGameOver(title, reason) {
      this.state = "gameover";
      this.bestScore = Math.max(this.bestScore, this.score);
      this.saveSettings();
      this.audio.playGameOver();
      this.controls.clearKeys();

      this.dom.gameoverTitle.textContent = title;
      this.dom.gameoverReason.textContent = reason;
      this.dom.gameoverLevel.textContent = String(this.levelData.number);
      this.dom.gameoverStars.textContent = `${this.getAlignedStarCount()}/3`;
      this.dom.gameoverActions.textContent = String(this.totalActions);
      this.dom.gameoverScore.textContent = String(this.bestScore);

      this.setScreen("gameover");
    }

    // ==================== FX HELPERS ====================
    addScreenShake(duration, mag) {
      if (this.settings.reducedShake) return;
      this.shakeTime = Math.max(this.shakeTime, duration);
      this.shakeMag = Math.max(this.shakeMag, mag);
    }

    showGravityBanner(text) {
      clearTimeout(this.bannerTimer);
      this.dom.gravityBannerText.textContent = text;
      this.dom.gravityBanner.classList.remove("hidden");
      this.dom.gravityBanner.style.animation = "none";
      void this.dom.gravityBanner.offsetWidth;
      this.dom.gravityBanner.style.animation = "";
      this.bannerTimer = setTimeout(() => this.dom.gravityBanner.classList.add("hidden"), 1250);
    }

    showToast(msg) {
      clearTimeout(this.toastTimer);
      this.dom.toastMsg.textContent = msg;
      this.dom.toastMsg.classList.remove("hidden");
      this.toastTimer = setTimeout(() => this.dom.toastMsg.classList.add("hidden"), 2900);
    }

    spawnBurst(x, y, count, color, speed = 180) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.75);
        this.particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.35 + Math.random() * 0.55,
          maxLife: 0.9,
          size: 2 + Math.random() * 4,
          color,
          ambient: false
        });
      }
    }

    spawnFloatText(x, y, text, color) {
      this.floatTexts.push({ x, y, text, color, life: 1.05, maxLife: 1.05 });
    }

    // ==================== MAIN LOOP ====================
    loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
      this.lastFrame = now;
      this.worldTime += dt;

      if (this.levelData) {
        updateMovingPlatforms(this.levelData.platforms, this.worldTime);
      }

      this.updateAmbient(dt);

      if (this.state === "playing") {
        this.updatePlaying(dt);
      } else if (this.state === "menu" && this.levelData) {
        this.levelData.rings.forEach((r, i) => {
          r.visualAngle += dt * (i % 2 === 0 ? 0.16 : -0.2);
        });
      }

      this.renderer.render(this.ctx, this);
      requestAnimationFrame((t) => this.loop(t));
    }

    updateAmbient(dt) {
      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

      for (let i = this.gravityWaves.length - 1; i >= 0; i--) {
        const w = this.gravityWaves[i];
        w.r += dt * 780;
        w.alpha = clamp(1 - w.r / w.maxR, 0, 1);
        if (w.r >= w.maxR) this.gravityWaves.splice(i, 1);
      }

      for (let i = this.floatTexts.length - 1; i >= 0; i--) {
        const ft = this.floatTexts[i];
        ft.y -= dt * 36;
        ft.life -= dt;
        if (ft.life <= 0) this.floatTexts.splice(i, 1);
      }

      const g = GRAVITY_VECTORS[this.gravityDir];
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.ambient) {
          p.vx += (-g.gx * 16 + Math.sin(this.worldTime * 2 + i) * 10) * dt;
          p.vy += -g.gy * 18 * dt;
          p.vx = clamp(p.vx, -65, 65);
          p.vy = clamp(p.vy, -65, 65);
          if (p.x < ARENA.left) p.x = ARENA.right - 2;
          if (p.x > ARENA.right) p.x = ARENA.left + 2;
          if (p.y < ARENA.top) p.y = ARENA.bottom - 2;
          if (p.y > ARENA.bottom) p.y = ARENA.top + 2;
        } else {
          p.vx *= 0.96;
          p.vy *= 0.96;
          p.life -= dt;
          if (p.life <= 0) this.particles.splice(i, 1);
        }
      }

      if (this.levelData && Math.random() < dt * 7.5) {
        const f = this.levelData.furnaces[Math.floor(Math.random() * this.levelData.furnaces.length)];
        this.smoke.push({
          x: f.x + (Math.random() - 0.5) * 32,
          y: f.y - 62 * (f.scale || 1),
          vx: (Math.random() - 0.5) * 18,
          vy: -36 - Math.random() * 24,
          r: 10 + Math.random() * 12,
          life: 2.2,
          maxLife: 2.2
        });
      }
      for (let i = this.smoke.length - 1; i >= 0; i--) {
        const s = this.smoke[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.r += dt * 9;
        s.life -= dt;
        if (s.life <= 0) this.smoke.splice(i, 1);
      }
    }

    updatePlaying(dt) {
      if (!this.triangulated) {
        this.timeLeft = Math.max(0, this.timeLeft - dt);
        if (this.timeLeft <= 0) {
          this.triggerGameOver("Dawn Has Broken", "Morning light pierced the skylight before the astrolabe ignited.");
          return;
        }
      }

      if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

      this.astrolabe.update(dt, this.levelData);
      this.player.update(dt, this.controls.getMoveInput(), this);
      this.updateDrafts(dt);
      this.updateShards();
      this.updateHUD();
    }

    getDraftRect(d) {
      if (d.axis === "horizontal") {
        const x = d.dir > 0 ? d.originX : d.originX - d.length;
        return { x, y: d.pos - d.thickness / 2, w: d.length, h: d.thickness };
      }
      const y = d.dir > 0 ? d.originY : d.originY - d.length;
      return { x: d.pos - d.thickness / 2, y, w: d.thickness, h: d.length };
    }

    updateDrafts(dt) {
      const drafts = this.levelData.drafts;
      if (!drafts.length || this.triangulated) return;
      const pRect = { x: this.player.x + 4, y: this.player.y + 4, w: this.player.w - 8, h: this.player.h - 8 };

      for (const d of drafts) {
        d.pos += d.moveDir * d.speed * dt;
        if (d.pos >= d.travelMax) { d.pos = d.travelMax; d.moveDir = -1; }
        if (d.pos <= d.travelMin) { d.pos = d.travelMin; d.moveDir = 1; }

        d.timer += dt;
        const total = d.cycleIdle + d.cycleWarn + d.cycleActive;
        const t = d.timer % total;
        const prevPhase = d.phase;

        if (t < d.cycleIdle) {
          d.phase = "idle";
          d.warnSounded = false;
        } else if (t < d.cycleIdle + d.cycleWarn) {
          d.phase = "warn";
          if (!d.warnSounded) {
            d.warnSounded = true;
            this.audio.playDraftWarn();
          }
        } else {
          d.phase = "active";
          if (prevPhase !== "active") this.audio.playDraftBlast();
        }

        if (d.phase === "active") {
          const box = this.getDraftRect(d);
          if (rectOverlap(pRect, box)) {
            this.damagePlayer(box.x + box.w / 2, box.y + box.h / 2);
          }
          if (Math.random() < dt * 24) {
            const px = d.axis === "horizontal" ? d.originX + d.dir * Math.random() * d.length : d.pos + (Math.random() - 0.5) * d.thickness;
            const py = d.axis === "horizontal" ? d.pos + (Math.random() - 0.5) * d.thickness : d.originY + d.dir * Math.random() * d.length;
            this.particles.push({
              x: px, y: py,
              vx: d.axis === "horizontal" ? d.dir * (120 + Math.random() * 140) : (Math.random() - 0.5) * 38,
              vy: d.axis === "vertical" ? d.dir * (120 + Math.random() * 140) : (Math.random() - 0.5) * 38,
              life: 0.25 + Math.random() * 0.25,
              maxLife: 0.5,
              size: 3 + Math.random() * 4,
              color: Math.random() < 0.45 ? "#ff7722" : "#3a2a26",
              ambient: false
            });
          }
        }
      }
    }

    updateShards() {
      const pc = this.player.getCenter();
      for (const s of this.levelData.shards) {
        if (s.collected) continue;
        if (dist(pc.x, pc.y, s.x, s.y) < 34) {
          s.collected = true;
          this.score += 250;
          this.timeLeft = Math.min(this.totalDuration, this.timeLeft + 10);
          this.audio.playShardPickup();
          this.spawnBurst(s.x, s.y, 24, "#ffe08a", 220);
          this.spawnFloatText(s.x, s.y - 18, "+10s  +250", "#7dd3fc");
          this.showToast("Ember Shard collected! +10s before dawn.");
        }
      }
    }

    // ==================== HUD & TUTORIAL SYNC ====================
    updateHUD() {
      if (!this.levelData) return;
      this.dom.hudLevel.textContent = `${this.levelData.number}`;

      const hearts = this.dom.hudHealth.querySelectorAll(".heart");
      hearts.forEach((h, i) => h.classList.toggle("active", i < this.player.hp));

      const aligned = this.getAlignedStarCount();
      const pips = this.dom.hudStars.querySelectorAll(".star-pip");
      pips.forEach((pip, i) => pip.classList.toggle("aligned", i < aligned));
      this.dom.hudStarText.textContent = `${aligned}/3`;

      this.dom.hudTimer.textContent = formatTime(this.timeLeft);
      const ratio = clamp(this.timeLeft / this.totalDuration, 0, 1);
      this.dom.hudDawnFill.style.width = `${ratio * 100}%`;
      this.dom.timerBox.classList.toggle("urgent", this.timeLeft <= 30);

      const g = GRAVITY_VECTORS[this.gravityDir];
      this.dom.hudGravityDir.textContent = g.name;
      this.dom.gravityDial.style.transform = `rotate(${g.dialDeg}deg)`;

      this.dom.hudActions.textContent = `${this.actionCount}/${ACTIONS_PER_SHIFT}`;
      this.dom.actionPips.forEach((span, i) => span.classList.toggle("filled", i < this.actionCount));
      this.dom.actionBadge.classList.toggle("danger-next", this.actionCount === ACTIONS_PER_SHIFT - 1);

      // Dynamic tutorial prompt for Level 1
      if (this.state === "playing" && this.levelData.tutorial && this.levelData.tutorial.length) {
        const rings = this.levelData.rings;
        const doneCount = rings.filter((r) => r.aligned).length;
        let step = 0;
        if (doneCount === 2) step = 3;
        else if (doneCount === 1) step = 2;
        else if (this.totalActions > 0) step = 1;
        this.dom.tutorialText.textContent = this.levelData.tutorial[step];
        this.dom.tutorialBox.classList.remove("hidden");
      } else {
        this.dom.tutorialBox.classList.add("hidden");
      }

      // Contextual interact bar
      if (this.state === "playing") {
        const ctx = this.getNearbyContext();
        const ring = this.levelData.rings[ctx && ctx.type === "node" ? ctx.node.ringIndex : this.selectedRing];
        this.dom.interactBar.classList.remove("hidden");
        if (ctx && ctx.type === "core") {
          this.dom.interactName.textContent = "IGNITION CORE";
          this.dom.interactHint.textContent = "All aligned! Press E or click Core to triangulate!";
        } else {
          this.dom.interactName.textContent = ring.name.toUpperCase();
          this.dom.interactHint.textContent = ring.aligned
            ? "ALIGNED ★ • Click/drag rings or press E to switch"
            : "Click/drag ring • Q/R or ←/→ rotate • E select";
        }
      }
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    window.emberAstrolabeGame = new EmberAstrolabeGame();
  });
})();
