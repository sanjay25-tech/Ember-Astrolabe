/* ============================================================
   EMBER ASTROLABE — astrolabe.js
   Interactive circular astrolabe rings, direct mouse/touch drag,
   star triangulation beams, hidden star discovery & brass nodes.
   ============================================================ */
(function (global) {
  "use strict";

  const { mod, clamp, lerp, dist } = global.EA_PHYSICS;
  const { SYMBOLS } = global.EA_LEVELS;

  class AstrolabeSystem {
    constructor() {
      this.dragState = null; // { ringIndex, startAngle, lastStepDelta }
      this.triangulationAnim = 0; // 0 -> 1 celebratory triangulation beam surge
      this.triangulating = false;
      this.mismatchPulse = 0;
      this.hoveredRing = -1;
    }

    reset() {
      this.dragState = null;
      this.triangulationAnim = 0;
      this.triangulating = false;
      this.mismatchPulse = 0;
      this.hoveredRing = -1;
    }

    hydrateRings(rings) {
      rings.forEach((r) => {
        r.step = r.initialStep;
        r.visualAngle = r.step * (Math.PI / 4);
        r.aligned = this.checkRingAligned(r);
        r.flash = 0;
        r.errorFlash = 0;
      });
    }

    checkRingAligned(ring) {
      return mod(ring.step + ring.keySlot, 8) === mod(ring.gateSlot, 8);
    }

    allAligned(rings) {
      return rings.every((r) => r.aligned);
    }

    update(dt, levelData) {
      if (!levelData) return;
      levelData.rings.forEach((r) => {
        const target = r.step * (Math.PI / 4);
        r.visualAngle = lerp(r.visualAngle, target, clamp(dt * 12, 0, 1));
        if (r.flash > 0) r.flash = Math.max(0, r.flash - dt * 1.4);
        if (r.errorFlash > 0) r.errorFlash = Math.max(0, r.errorFlash - dt * 2.2);
      });
      if (this.mismatchPulse > 0) {
        this.mismatchPulse = Math.max(0, this.mismatchPulse - dt * 2.0);
      }
      if (this.triangulating) {
        this.triangulationAnim = Math.min(1, this.triangulationAnim + dt * 1.25);
      }
    }

    hitTestRing(x, y, levelData) {
      if (!levelData) return -1;
      const astro = levelData.astrolabe;
      const d = dist(x, y, astro.x, astro.y);
      // Test from innermost to outermost within generous touch ring band
      for (let i = levelData.rings.length - 1; i >= 0; i--) {
        const r = levelData.rings[i];
        if (Math.abs(d - r.radius) <= r.thickness * 0.9 + 8) {
          return i;
        }
      }
      return -1;
    }

    hitTestNode(x, y, levelData) {
      if (!levelData) return -1;
      for (let i = 0; i < levelData.nodes.length; i++) {
        const n = levelData.nodes[i];
        if (dist(x, y, n.x, n.y) <= 44) return i;
      }
      return -1;
    }

    hitTestCore(x, y, levelData) {
      if (!levelData) return false;
      const c = levelData.ignitionCore;
      return dist(x, y, c.x, c.y) <= c.radius + 14;
    }

    getGatePos(astro, ring) {
      const ang = ring.gateSlot * (Math.PI / 4);
      return {
        x: astro.x + Math.cos(ang) * ring.radius,
        y: astro.y + Math.sin(ang) * ring.radius,
        angle: ang
      };
    }

    getKeyPos(astro, ring) {
      const ang = ring.visualAngle + ring.keySlot * (Math.PI / 4);
      return {
        x: astro.x + Math.cos(ang) * ring.radius,
        y: astro.y + Math.sin(ang) * ring.radius,
        angle: ang
      };
    }

    drawAstrolabe(ctx, game) {
      const lvl = game.levelData;
      const astro = lvl.astrolabe;
      const allAligned = this.allAligned(lvl.rings);
      const t = game.worldTime;

      ctx.save();

      // Backing deep celestial disc
      const discGrad = ctx.createRadialGradient(astro.x, astro.y, 12, astro.x, astro.y, astro.outerRadius + 44);
      discGrad.addColorStop(0, allAligned ? "rgba(100, 195, 255, 0.28)" : "rgba(255, 165, 65, 0.14)");
      discGrad.addColorStop(0.55, "rgba(18, 24, 44, 0.62)");
      discGrad.addColorStop(1, "rgba(14, 9, 10, 0)");
      ctx.fillStyle = discGrad;
      ctx.beginPath();
      ctx.arc(astro.x, astro.y, astro.outerRadius + 44, 0, Math.PI * 2);
      ctx.fill();

      // Subtle sanctuary interaction ring
      ctx.strokeStyle = allAligned ? "rgba(125, 211, 252, 0.45)" : "rgba(218, 160, 74, 0.22)";
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(astro.x, astro.y, astro.outerRadius + 24, t * 0.12, t * 0.12 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw outer fixed meridian bezel with pixel ticks
      ctx.strokeStyle = "#8a5a28";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(astro.x, astro.y, astro.outerRadius + 8, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#e8be74";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(astro.x, astro.y, astro.outerRadius + 8, 0, Math.PI * 2);
      ctx.stroke();

      // 8 cardinal & intercardinal engraved ticks
      for (let i = 0; i < 8; i++) {
        const ang = i * (Math.PI / 4);
        const r1 = astro.outerRadius + 2;
        const r2 = astro.outerRadius + 16;
        ctx.strokeStyle = i % 2 === 0 ? "#ffe299" : "#b87e3a";
        ctx.lineWidth = i % 2 === 0 ? 3 : 2;
        ctx.beginPath();
        ctx.moveTo(astro.x + Math.cos(ang) * r1, astro.y + Math.sin(ang) * r1);
        ctx.lineTo(astro.x + Math.cos(ang) * r2, astro.y + Math.sin(ang) * r2);
        ctx.stroke();
      }

      // Draw altitude rings from outermost to innermost
      lvl.rings.forEach((ring, idx) => {
        const isSelected = idx === game.selectedRing && game.state === "playing";
        const isHovered = idx === this.hoveredRing && game.state === "playing";
        const pulse = 0.5 + 0.5 * Math.sin(t * 5 + idx);

        // Ring drop shadow
        ctx.strokeStyle = "rgba(0,0,0,0.45)";
        ctx.lineWidth = ring.thickness + 6;
        ctx.beginPath();
        ctx.arc(astro.x, astro.y + 3, ring.radius, 0, Math.PI * 2);
        ctx.stroke();

        // Main bronze/brass ring band
        ctx.strokeStyle = ring.errorFlash > 0
          ? "#a62b22"
          : ring.aligned
            ? "#2d5c88"
            : isSelected
              ? "#6b4724"
              : "#452a16";
        ctx.lineWidth = ring.thickness;
        ctx.beginPath();
        ctx.arc(astro.x, astro.y, ring.radius, 0, Math.PI * 2);
        ctx.stroke();

        // Ring metallic bevel borders
        const rimColor = ring.errorFlash > 0
          ? "#ff6b5a"
          : ring.aligned
            ? "#7dd3fc"
            : isSelected
              ? "#ffe699"
              : isHovered
                ? "#f0be6e"
                : ring.color;

        ctx.strokeStyle = rimColor;
        ctx.lineWidth = isSelected || isHovered ? 3.5 : 2.2;
        ctx.beginPath();
        ctx.arc(astro.x, astro.y, ring.radius + ring.thickness / 2 - 1, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(astro.x, astro.y, ring.radius - ring.thickness / 2 + 1, 0, Math.PI * 2);
        ctx.stroke();

        // Rotating engraved studs & rune marks on ring
        ctx.save();
        ctx.translate(astro.x, astro.y);
        ctx.rotate(ring.visualAngle);
        for (let s = 0; s < 8; s++) {
          const sa = s * (Math.PI / 4);
          const rx = Math.cos(sa) * ring.radius;
          const ry = Math.sin(sa) * ring.radius;
          if (s === ring.keySlot) {
            // Glowing Star Bearing Key Node on the rotating ring
            ctx.fillStyle = ring.aligned ? "#fff8d6" : "#ffbd59";
            ctx.shadowColor = ring.aligned ? "#7dd3fc" : "#ff9428";
            ctx.shadowBlur = ring.aligned ? 18 : 10;
            this.drawPixelStar(ctx, rx, ry, ring.aligned ? 11 : 9, ring.aligned ? "#7dd3fc" : "#ffe999");
            ctx.shadowBlur = 0;
          } else {
            ctx.fillStyle = ring.aligned ? "#93d5ff" : "#8c5c2e";
            ctx.fillRect(Math.round(rx - 3), Math.round(ry - 3), 6, 6);
          }
        }
        ctx.restore();

        // Alignment flash halo
        if (ring.flash > 0) {
          ctx.strokeStyle = `rgba(125, 211, 252, ${ring.flash * 0.85})`;
          ctx.lineWidth = 8 + (1 - ring.flash) * 14;
          ctx.beginPath();
          ctx.arc(astro.x, astro.y, ring.radius, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Fixed Target Bearing Gate socket on ring rim
        const gate = this.getGatePos(astro, ring);
        const sym = SYMBOLS[ring.keySlot % SYMBOLS.length];
        ctx.save();
        ctx.translate(gate.x, gate.y);
        // Socket diamond frame
        ctx.fillStyle = ring.aligned ? "#0e2f4f" : "#1c1210";
        ctx.strokeStyle = ring.aligned ? "#7dd3fc" : `rgba(255, 218, 120, ${0.65 + pulse * 0.35})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.rect(-11, -11, 22, 22);
        ctx.fill();
        ctx.stroke();

        // Inner target glow dot
        ctx.fillStyle = ring.aligned ? "#ffffff" : sym.color;
        if (ring.aligned) {
          ctx.shadowColor = "#7dd3fc";
          ctx.shadowBlur = 14;
        }
        ctx.fillRect(-4, -4, 8, 8);
        ctx.shadowBlur = 0;
        ctx.restore();

        // Subtle label badge on selected ring
        if (isSelected && !ring.aligned) {
          ctx.fillStyle = "rgba(20, 14, 14, 0.86)";
          ctx.fillRect(astro.x - 42, astro.y - ring.radius - 26, 84, 16);
          ctx.strokeStyle = "#ffe08a";
          ctx.lineWidth = 1;
          ctx.strokeRect(astro.x - 42, astro.y - ring.radius - 26, 84, 16);
          ctx.fillStyle = "#ffe9a8";
          ctx.font = "bold 9px monospace";
          ctx.textAlign = "center";
          ctx.fillText("SELECTED", astro.x, astro.y - ring.radius - 15);
        }
      });

      // Star Triangulation Sighting Beams & Hidden Star Indicator
      this.drawTriangulation(ctx, game, allAligned);

      // Central Astrolabe Star Eye
      const eyeR = 24 + (allAligned ? Math.sin(t * 7) * 3 : 0);
      const eyeGrad = ctx.createRadialGradient(astro.x, astro.y, 2, astro.x, astro.y, eyeR + 18);
      if (allAligned) {
        eyeGrad.addColorStop(0, "#ffffff");
        eyeGrad.addColorStop(0.35, "#7dd3fc");
        eyeGrad.addColorStop(0.75, "rgba(255, 210, 100, 0.5)");
        eyeGrad.addColorStop(1, "rgba(125, 211, 252, 0)");
      } else {
        eyeGrad.addColorStop(0, "#fff2bd");
        eyeGrad.addColorStop(0.45, "rgba(255, 138, 42, 0.6)");
        eyeGrad.addColorStop(1, "rgba(255, 120, 20, 0)");
      }
      ctx.fillStyle = eyeGrad;
      ctx.beginPath();
      ctx.arc(astro.x, astro.y, eyeR + 18, 0, Math.PI * 2);
      ctx.fill();

      this.drawPixelStar(ctx, astro.x, astro.y, allAligned ? 16 : 11, allAligned ? "#7dd3fc" : "#ffe999");

      ctx.restore();
    }

    drawTriangulation(ctx, game, allAligned) {
      const lvl = game.levelData;
      const astro = lvl.astrolabe;
      const hidden = lvl.hiddenStar;
      const t = game.worldTime;

      const alignedGates = lvl.rings
        .filter((r) => r.aligned)
        .map((r) => this.getGatePos(astro, r));

      if (alignedGates.length > 0) {
        ctx.save();
        // Sighting beams from each aligned star-bearing node toward the hidden star
        alignedGates.forEach((gp) => {
          ctx.strokeStyle = allAligned ? "rgba(125, 211, 252, 0.9)" : "rgba(255, 216, 120, 0.65)";
          ctx.lineWidth = allAligned ? 3.5 : 2;
          ctx.shadowColor = allAligned ? "#7dd3fc" : "#ffbd59";
          ctx.shadowBlur = allAligned ? 14 : 8;
          ctx.beginPath();
          ctx.moveTo(gp.x, gp.y);
          ctx.lineTo(hidden.x, hidden.y);
          ctx.stroke();

          // Beam down to ignition core if all aligned
          if (allAligned) {
            ctx.strokeStyle = "rgba(255, 232, 150, 0.72)";
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(gp.x, gp.y);
            ctx.lineTo(lvl.ignitionCore.x, lvl.ignitionCore.y - 12);
            ctx.stroke();
          }
        });

        // Connect adjacent aligned gates to form the triangulation polygon
        if (alignedGates.length >= 2) {
          ctx.strokeStyle = allAligned ? "rgba(255, 240, 175, 0.95)" : "rgba(125, 211, 252, 0.5)";
          ctx.lineWidth = allAligned ? 2.5 : 1.5;
          ctx.setLineDash(allAligned ? [] : [6, 5]);
          ctx.beginPath();
          ctx.moveTo(alignedGates[0].x, alignedGates[0].y);
          for (let i = 1; i < alignedGates.length; i++) {
            ctx.lineTo(alignedGates[i].x, alignedGates[i].y);
          }
          if (allAligned && alignedGates.length >= 2) {
            ctx.closePath();
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.shadowBlur = 0;
        ctx.restore();
      }

      // Draw the hidden star bearing beacon once at least 1 ring aligns (brightest when all aligned)
      const ratio = alignedGates.length / lvl.rings.length;
      if (ratio > 0) {
        const pulse = 0.75 + 0.25 * Math.sin(t * 6);
        const r = 10 + ratio * 16 + this.triangulationAnim * 30;
        ctx.save();
        ctx.globalAlpha = 0.35 + ratio * 0.65;
        const glow = ctx.createRadialGradient(hidden.x, hidden.y, 2, hidden.x, hidden.y, r * 1.9);
        glow.addColorStop(0, "#ffffff");
        glow.addColorStop(0.4, "#7dd3fc");
        glow.addColorStop(1, "rgba(125, 211, 252, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(hidden.x, hidden.y, r * 1.9, 0, Math.PI * 2);
        ctx.fill();
        this.drawPixelStar(ctx, hidden.x, hidden.y, (8 + ratio * 8) * pulse, allAligned ? "#7dd3fc" : "#ffe999");
        ctx.restore();
      }
    }

    drawNodes(ctx, game) {
      const lvl = game.levelData;
      const t = game.worldTime;
      const pc = game.player.getCenter();

      lvl.nodes.forEach((n, idx) => {
        const ring = lvl.rings[n.ringIndex];
        const near = dist(pc.x, pc.y, n.x, n.y) < 92;
        const selected = game.selectedRing === n.ringIndex;
        const pulse = 0.5 + 0.5 * Math.sin(t * 5 + idx);

        ctx.save();
        // Tether conduit line to astrolabe
        ctx.strokeStyle = ring.aligned
          ? "rgba(125, 211, 252, 0.55)"
          : selected
            ? "rgba(255, 212, 112, 0.55)"
            : "rgba(155, 108, 56, 0.28)";
        ctx.lineWidth = ring.aligned || selected ? 3 : 2;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(n.x, n.y);
        ctx.lineTo(lvl.astrolabe.x, lvl.astrolabe.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Pedestal base (pixel-art blocky brass pillar)
        ctx.fillStyle = "#2b1b14";
        ctx.fillRect(n.x - 18, n.y + 12, 36, 26);
        ctx.fillStyle = "#6e4219";
        ctx.fillRect(n.x - 14, n.y + 16, 28, 18);
        ctx.fillStyle = "#c98c3a";
        ctx.fillRect(n.x - 22, n.y + 10, 44, 6);

        // Glowing control orb housing
        const r = near || selected ? 20 + pulse * 3 : 16;
        const grad = ctx.createRadialGradient(n.x, n.y - 6, 2, n.x, n.y - 6, r + 14);
        if (ring.aligned) {
          grad.addColorStop(0, "#ffffff");
          grad.addColorStop(0.45, "#7dd3fc");
          grad.addColorStop(1, "rgba(125, 211, 252, 0)");
        } else {
          grad.addColorStop(0, "#fff2c2");
          grad.addColorStop(0.45, "rgba(255, 152, 42, 0.8)");
          grad.addColorStop(1, "rgba(255, 120, 20, 0)");
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(n.x, n.y - 6, r + 14, 0, Math.PI * 2);
        ctx.fill();

        // Pixel octagonal orb
        ctx.fillStyle = ring.aligned ? "#0e2a47" : "#24140e";
        ctx.strokeStyle = ring.aligned ? "#7dd3fc" : selected ? "#ffe899" : "#d99842";
        ctx.lineWidth = 3;
        ctx.fillRect(n.x - 12, n.y - 18, 24, 24);
        ctx.strokeRect(n.x - 12, n.y - 18, 24, 24);

        this.drawPixelStar(ctx, n.x, n.y - 6, 7, ring.aligned ? "#7dd3fc" : "#ffe08a");

        // Label tag
        ctx.fillStyle = "rgba(18, 12, 12, 0.88)";
        ctx.fillRect(n.x - 46, n.y - 44, 92, 16);
        ctx.strokeStyle = ring.aligned ? "#7dd3fc" : selected ? "#ffe08a" : "#8c5c2e";
        ctx.lineWidth = 1;
        ctx.strokeRect(n.x - 46, n.y - 44, 92, 16);
        ctx.fillStyle = ring.aligned ? "#bae6fd" : "#ffe9b8";
        ctx.font = "bold 9px monospace";
        ctx.textAlign = "center";
        ctx.fillText(ring.aligned ? "★ ALIGNED" : n.label.split("•")[0].trim(), n.x, n.y - 33);

        ctx.restore();
      });
    }

    drawIgnitionCore(ctx, game) {
      const core = game.levelData.ignitionCore;
      const ready = this.allAligned(game.levelData.rings);
      const t = game.worldTime;
      const pulse = 0.5 + 0.5 * Math.sin(t * 6.5);

      ctx.save();
      // Stone dais base
      ctx.fillStyle = "#291c18";
      ctx.fillRect(core.x - 52, core.y + 18, 104, 28);
      ctx.fillStyle = "#8c5c28";
      ctx.fillRect(core.x - 58, core.y + 14, 116, 8);
      ctx.fillStyle = ready ? "#7dd3fc" : "#4a3022";
      ctx.fillRect(core.x - 40, core.y + 24, 80, 6);

      // Core pillar light beam when ready
      if (ready) {
        const beam = ctx.createLinearGradient(core.x, core.y + 14, core.x, game.levelData.astrolabe.y);
        beam.addColorStop(0, "rgba(125, 211, 252, 0.55)");
        beam.addColorStop(0.5, "rgba(255, 232, 150, 0.35)");
        beam.addColorStop(1, "rgba(125, 211, 252, 0.05)");
        ctx.fillStyle = beam;
        ctx.fillRect(core.x - 24 - pulse * 6, game.levelData.astrolabe.y, 48 + pulse * 12, core.y + 14 - game.levelData.astrolabe.y);
      }

      // Core orb aura
      const auraR = ready ? 42 + pulse * 12 : 26;
      const grad = ctx.createRadialGradient(core.x, core.y, 4, core.x, core.y, auraR);
      if (ready) {
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.4, "#7dd3fc");
        grad.addColorStop(0.75, "rgba(255, 210, 95, 0.65)");
        grad.addColorStop(1, "rgba(125, 211, 252, 0)");
      } else {
        grad.addColorStop(0, "rgba(255, 198, 120, 0.45)");
        grad.addColorStop(1, "rgba(255, 120, 30, 0)");
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(core.x, core.y, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Core rune brazier
      ctx.fillStyle = ready ? "#123456" : "#221512";
      ctx.strokeStyle = ready ? "#bae6fd" : "#9c6830";
      ctx.lineWidth = 3;
      ctx.fillRect(core.x - 16, core.y - 16, 32, 32);
      ctx.strokeRect(core.x - 16, core.y - 16, 32, 32);

      this.drawPixelStar(ctx, core.x, core.y, ready ? 11 + pulse * 2 : 7, ready ? "#7dd3fc" : "#b87e3a");

      // Prompt tag
      if (ready) {
        ctx.fillStyle = "rgba(12, 24, 42, 0.92)";
        ctx.fillRect(core.x - 62, core.y - 46, 124, 18);
        ctx.strokeStyle = "#7dd3fc";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(core.x - 62, core.y - 46, 124, 18);
        ctx.fillStyle = "#e0f2fe";
        ctx.font = "bold 10px monospace";
        ctx.textAlign = "center";
        ctx.fillText("PRESS E • IGNITE", core.x, core.y - 34);
      }

      ctx.restore();
    }

    drawPixelStar(ctx, cx, cy, r, accent) {
      const s = Math.max(2, Math.round(r / 3));
      ctx.fillStyle = accent;
      ctx.fillRect(Math.round(cx - s / 2), Math.round(cy - r), s, Math.round(r * 2));
      ctx.fillRect(Math.round(cx - r), Math.round(cy - s / 2), Math.round(r * 2), s);
      ctx.fillStyle = "#ffe999";
      ctx.fillRect(Math.round(cx - s), Math.round(cy - s), s * 2, s * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(Math.round(cx - s / 2), Math.round(cy - s / 2), s, s);
    }
  }

  global.EA_ASTROLABE = AstrolabeSystem;
})(window);
