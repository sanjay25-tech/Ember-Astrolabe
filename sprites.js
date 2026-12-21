/* ============================================================
   EMBER ASTROLABE — sprites.js
   Crisp procedural pixel-art sprite sheets & stone/metal tiles
   rendered to offscreen canvases (imageSmoothingEnabled = false).
   ============================================================ */
(function (global) {
  "use strict";

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    return { c, ctx };
  }

  function paintGrid(ctx, grid, palette, px = 1) {
    for (let y = 0; y < grid.length; y++) {
      const row = grid[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        const col = palette[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x * px, y * px, px, px);
      }
    }
  }

  function createStoneTile() {
    const { c, ctx } = makeCanvas(64, 64);
    ctx.fillStyle = "#1d1413";
    ctx.fillRect(0, 0, 64, 64);

    // Chiseled dark stone bricks (pixel-art courses)
    const bricks = [
      [0, 0, 30, 14], [32, 0, 32, 14],
      [-14, 16, 30, 14], [18, 16, 30, 14], [50, 16, 28, 14],
      [0, 32, 32, 14], [34, 32, 30, 14],
      [-10, 48, 28, 14], [20, 48, 28, 14], [50, 48, 26, 14]
    ];
    for (let i = 0; i < bricks.length; i++) {
      const [bx, by, bw, bh] = bricks[i];
      ctx.fillStyle = i % 3 === 0 ? "#2e1f1b" : i % 2 === 0 ? "#291b18" : "#251816";
      ctx.fillRect(bx, by, bw, bh);
      // Top bevel highlight
      ctx.fillStyle = "#3f2c25";
      ctx.fillRect(bx, by, bw, 2);
      // Bottom shadow
      ctx.fillStyle = "#150e0e";
      ctx.fillRect(bx, by + bh - 2, bw, 2);
      // Subtle pixel speckles
      ctx.fillStyle = "#35241f";
      ctx.fillRect(bx + 6, by + 5, 2, 2);
      ctx.fillRect(bx + 18, by + 9, 2, 2);
      ctx.fillStyle = "#1e1312";
      ctx.fillRect(bx + 12, by + 6, 2, 2);
    }
    return c;
  }

  function createApprenticeFrames() {
    const pal = {
      ".": null,
      "h": "#3a5a8a", // hat mid
      "H": "#1f3254", // hat dark
      "t": "#5c86c4", // hat light
      "g": "#e8b454", // brass trim
      "G": "#ffe999", // gold highlight
      "s": "#f2caa0", // skin
      "S": "#d49c6e", // skin shade
      "e": "#1a1110", // eye
      "f": "#ff7a22", // scarf orange
      "F": "#ffc059", // scarf gold
      "d": "#c84712", // scarf dark
      "c": "#2b3e68", // cloak blue
      "C": "#436096", // cloak light
      "b": "#6e411c", // belt/boots brown
      "B": "#3d220d", // boot dark
      "l": "#fff0b5", // lantern glow
      "a": "#7dd3fc"  // astral glint
    };

    const idle0 = [
      ".......tt.......",
      "......thht......",
      ".....hhGhht.....",
      ".....hHHHHh.....",
      "...HHggggggHH...",
      "...HHHHHHHHHH...",
      ".....ssssss.....",
      ".....se..es.....",
      ".....SSssSS.....",
      "....fFFFFFFf....",
      "..ddffffffff....",
      "....cCCCCCCc.g..",
      "....cCCaCCCc.l..",
      "....bbbGGbbb.l..",
      "....cCCCCCCc.b..",
      "....cCC..CCc....",
      "....bbb..bbb....",
      "....bbb..bbb....",
      "....BBB..BBB....",
      "................"
    ];

    const run0 = [
      ".......tt.......",
      "......thht......",
      ".....hhGhht.....",
      ".....hHHHHh.....",
      "...HHggggggHH...",
      "...HHHHHHHHHH...",
      ".....ssssss.....",
      ".....se..es.....",
      ".....SSssSS.....",
      "...fFFFFFFff....",
      ".dddfffffff.....",
      "....cCCCCCCc.g..",
      "....cCCaCCCc.l..",
      "....bbbGGbbb.l..",
      "....cCCCCCCc.b..",
      "...cCC...CCc....",
      "..bbb.....bbb...",
      "..BBB.....bbb...",
      "..........BBB...",
      "................"
    ];

    const run1 = [
      "................",
      ".......tt.......",
      "......thht......",
      ".....hhGhht.....",
      ".....hHHHHh.....",
      "...HHggggggHH...",
      "...HHHHHHHHHH...",
      ".....ssssss.....",
      ".....se..es.....",
      ".....SSssSS.....",
      "...fFFFFFFff....",
      ".dddfffffff..g..",
      "....cCCCCCCc.l..",
      "....cCCaCCCc.l..",
      "....bbbGGbbb.b..",
      "....cCCCCCCc....",
      ".....cCCcCCc....",
      ".....bbb.bbb....",
      ".....BBB.BBB....",
      "................"
    ];

    const jump0 = [
      ".......tt.......",
      "......thht......",
      ".....hhGhht.....",
      ".....hHHHHh.....",
      "...HHggggggHH...",
      "...HHHHHHHHHH...",
      ".....ssssss.....",
      ".....se..es.....",
      ".....SSssSS.....",
      "..ffFFFFFFFf.g..",
      ".dddfffffff..l..",
      "...ccCCCCCCc.l..",
      "....cCCaCCCc.b..",
      "....bbbGGbbb....",
      "...cCC....CCc...",
      "..bbb......bbb..",
      "..BBB......BBB..",
      "................",
      "................",
      "................"
    ];

    const build = (grid) => {
      const { c, ctx } = makeCanvas(16, 20);
      paintGrid(ctx, grid, pal, 1);
      return c;
    };

    return {
      idle: [build(idle0), build(idle0)],
      run: [build(run0), build(run1)],
      jump: build(jump0)
    };
  }

  function createStarSprite() {
    const pal = {
      ".": null,
      "b": "#7dd3fc",
      "g": "#ffbd59",
      "y": "#ffe999",
      "w": "#ffffff"
    };
    const grid = [
      "....b...",
      "...byb..",
      "...yyy..",
      ".bbywybb",
      "byywwwyb",
      ".bbywybb",
      "...yyy..",
      "...byb..",
      "....b..."
    ];
    const { c, ctx } = makeCanvas(8, 9);
    paintGrid(ctx, grid, pal, 1);
    return c;
  }

  function createShardSprite() {
    const pal = {
      ".": null,
      "w": "#fff5cc",
      "y": "#ffd166",
      "o": "#ff7a22",
      "d": "#b83b0f",
      "b": "#7dd3fc"
    };
    const grid = [
      "....w...",
      "...wyy..",
      "..wywyo.",
      ".bwyoood",
      ".wyooood",
      "..yoood.",
      "...ood..",
      "....d..."
    ];
    const { c, ctx } = makeCanvas(8, 8);
    paintGrid(ctx, grid, pal, 1);
    return c;
  }

  class SpriteAtlas {
    constructor() {
      this.stoneTile = createStoneTile();
      this.apprentice = createApprenticeFrames();
      this.star = createStarSprite();
      this.shard = createShardSprite();
    }
  }

  global.EA_SPRITES = SpriteAtlas;
})(window);
