/* ============================================================
   EMBER ASTROLABE — levels.js
   Level 1: The First Alignment (introductory bellows room)
   Level 2: The Final Forge (charcoal drafts & 3-ring puzzle)
   ============================================================ */
(function (global) {
  "use strict";

  const { WORLD_W, WORLD_H, ARENA } = global.EA_PHYSICS;

  const SYMBOLS = [
    { id: "star", label: "Star", color: "#ffe999" },
    { id: "sun", label: "Sun", color: "#ffbd59" },
    { id: "moon", label: "Moon", color: "#7dd3fc" },
    { id: "comet", label: "Comet", color: "#ff904d" },
    { id: "flame", label: "Flame", color: "#ff6b2b" },
    { id: "diamond", label: "Diamond", color: "#a5f3fc" },
    { id: "crown", label: "Crown", color: "#ffd875" },
    { id: "compass", label: "Compass", color: "#c4b5fd" }
  ];

  function buildLevels() {
    return [
      // ================= LEVEL 1: THE FIRST ALIGNMENT =================
      {
        index: 0,
        number: 1,
        title: "The First Alignment",
        subtitle: "Blacksmith Bellows Room",
        duration: 180,
        spawn: { x: 340, y: 616 },
        astrolabe: { x: 640, y: 342, outerRadius: 158 },
        ignitionCore: { x: 640, y: 626, radius: 52 },
        hiddenStar: { x: 640, y: 204 },
        hasHazards: false,
        tutorial: [
          "Move with A / D, jump with W or SPACE. Gravity rotates 90° clockwise every 5 actions!",
          "Rotate the Outer & Inner Altitude Rings — click/drag directly or stand at Node A / B and use ← / → or E.",
          "Line up each glowing Star Key with its golden Bearing Gate on the ring rim!",
          "All rings aligned! Triangulate the hidden star at the glowing Ignition Core (press E or click Core)."
        ],
        rings: [
          {
            id: "outer",
            name: "Outer Altitude Ring",
            radius: 132,
            thickness: 24,
            color: "#d99d4a",
            accent: "#7dd3fc",
            keySlot: 0,     // Star
            gateSlot: 5,    // NW (-135°)
            initialStep: 2, // Needs 3 CW steps
            nodeIndex: 0
          },
          {
            id: "inner",
            name: "Inner Altitude Ring",
            radius: 84,
            thickness: 22,
            color: "#c87a38",
            accent: "#ffe08a",
            keySlot: 1,     // Sun
            gateSlot: 7,    // NE (-45°)
            initialStep: 3, // Needs 3 CW steps
            nodeIndex: 1
          }
        ],
        nodes: [
          { x: 205, y: 540, ringIndex: 0, label: "NODE A • OUTER" },
          { x: 1075, y: 540, ringIndex: 1, label: "NODE B • INNER" }
        ],
        platforms: [
          // Chamber stone frame
          { x: 0, y: 0, w: WORLD_W, h: ARENA.top, type: "wall" },
          { x: 0, y: ARENA.bottom, w: WORLD_W, h: WORLD_H - ARENA.bottom, type: "wall" },
          { x: 0, y: 0, w: ARENA.left, h: WORLD_H, type: "wall" },
          { x: ARENA.right, y: 0, w: WORLD_W - ARENA.right, h: WORLD_H, type: "wall" },

          // Forged brass node galleries
          { x: 106, y: 576, w: 208, h: 24, type: "brass" },
          { x: 966, y: 576, w: 208, h: 24, type: "brass" },

          // Gentle moving forge platform beneath the skylight
          {
            x: 565, y: 536, w: 150, h: 18, type: "moving",
            baseX: 565, baseY: 536, dx: 0, dy: 0,
            move: { axis: "x", range: 72, speed: 0.9, phase: 0 }
          },

          // Mid-chamber stepping ledges
          { x: 356, y: 496, w: 120, h: 20, type: "wood" },
          { x: 804, y: 496, w: 120, h: 20, type: "wood" },

          // Side-wall perches (for Left/Right gravity)
          { x: 146, y: 312, w: 28, h: 128, type: "iron" },
          { x: 1106, y: 312, w: 28, h: 128, type: "iron" },

          // Upper ceiling anchors (for Up gravity)
          { x: 250, y: 184, w: 150, h: 22, type: "brass" },
          { x: 880, y: 184, w: 150, h: 22, type: "brass" },
          { x: 560, y: 140, w: 160, h: 18, type: "iron" }
        ],
        drafts: [],
        shards: [
          { x: 640, y: 496, collected: false }
        ],
        furnaces: [
          { x: 144, y: 672, scale: 1.05 },
          { x: 1136, y: 672, scale: 0.95 }
        ],
        bellows: [
          { x: 288, y: 672, dir: -1 },
          { x: 992, y: 672, dir: 1 }
        ]
      },

      // ================= LEVEL 2: THE FINAL FORGE =================
      {
        index: 1,
        number: 2,
        title: "The Final Forge",
        subtitle: "Grand Furnace Vault",
        duration: 150,
        spawn: { x: 258, y: 616 },
        astrolabe: { x: 640, y: 362, outerRadius: 168 },
        ignitionCore: { x: 640, y: 626, radius: 52 },
        hiddenStar: { x: 640, y: 212 },
        hasHazards: true,
        tutorial: [],
        rings: [
          {
            id: "outer",
            name: "Outer Meridian Ring",
            radius: 144,
            thickness: 22,
            color: "#d99b44",
            accent: "#7dd3fc",
            keySlot: 0,     // Star
            gateSlot: 5,    // NW (-135°)
            initialStep: 1, // 4 steps CW
            nodeIndex: 0
          },
          {
            id: "middle",
            name: "Middle Ecliptic Ring",
            radius: 105,
            thickness: 20,
            color: "#cf7434",
            accent: "#60a5fa",
            keySlot: 2,     // Moon
            gateSlot: 6,    // N (-90°)
            initialStep: 7, // 3 steps CW
            nodeIndex: 1
          },
          {
            id: "inner",
            name: "Inner Zenith Ring",
            radius: 66,
            thickness: 19,
            color: "#f2ba5f",
            accent: "#ffe999",
            keySlot: 1,     // Sun
            gateSlot: 7,    // NE (-45°)
            initialStep: 3, // 3 steps CW
            nodeIndex: 2
          }
        ],
        nodes: [
          { x: 165, y: 516, ringIndex: 0, label: "NODE A • OUTER" },
          { x: 1115, y: 516, ringIndex: 1, label: "NODE B • MIDDLE" },
          { x: 640, y: 150, ringIndex: 2, label: "NODE C • INNER" }
        ],
        platforms: [
          // Outer chamber frame
          { x: 0, y: 0, w: WORLD_W, h: ARENA.top, type: "wall" },
          { x: 0, y: ARENA.bottom, w: WORLD_W, h: WORLD_H - ARENA.bottom, type: "wall" },
          { x: 0, y: 0, w: ARENA.left, h: WORLD_H, type: "wall" },
          { x: ARENA.right, y: 0, w: WORLD_W - ARENA.right, h: WORLD_H, type: "wall" },

          // Lower side galleries
          { x: 84, y: 552, w: 192, h: 24, type: "brass" },
          { x: 1004, y: 552, w: 192, h: 24, type: "brass" },

          // Lower-mid stepping stones
          { x: 326, y: 492, w: 112, h: 20, type: "wood" },
          { x: 842, y: 492, w: 112, h: 20, type: "wood" },

          // Moving vertical forge lifts
          {
            x: 246, y: 360, w: 86, h: 18, type: "moving",
            baseX: 246, baseY: 360, dx: 0, dy: 0,
            move: { axis: "y", range: 76, speed: 1.05, phase: 0.4 }
          },
          {
            x: 948, y: 360, w: 86, h: 18, type: "moving",
            baseX: 948, baseY: 360, dx: 0, dy: 0,
            move: { axis: "y", range: 76, speed: 1.05, phase: Math.PI + 0.4 }
          },

          // Side vertical iron ribs (for Left/Right gravity play)
          { x: 158, y: 274, w: 28, h: 148, type: "iron" },
          { x: 1094, y: 274, w: 28, h: 148, type: "iron" },

          // Upper skylight catwalk supporting Node C
          { x: 538, y: 186, w: 204, h: 22, type: "brass" },
          { x: 256, y: 214, w: 136, h: 20, type: "wood" },
          { x: 888, y: 214, w: 136, h: 20, type: "wood" },

          // Center hearth bridge
          { x: 554, y: 576, w: 172, h: 18, type: "iron" }
        ],
        drafts: [
          {
            axis: "horizontal",
            originX: 48, originY: 420,
            length: 400, thickness: 36,
            dir: 1,
            travelMin: 276, travelMax: 454,
            speed: 55,
            cycleIdle: 2.0, cycleWarn: 1.25, cycleActive: 1.45,
            phaseOffset: 0.2
          },
          {
            axis: "horizontal",
            originX: 1232, originY: 310,
            length: 400, thickness: 36,
            dir: -1,
            travelMin: 248, travelMax: 454,
            speed: 60,
            cycleIdle: 2.1, cycleWarn: 1.25, cycleActive: 1.45,
            phaseOffset: 1.6
          },
          {
            axis: "vertical",
            originX: 416, originY: 76,
            length: 596, thickness: 34,
            dir: 1,
            travelMin: 320, travelMax: 452,
            speed: 44,
            cycleIdle: 2.3, cycleWarn: 1.3, cycleActive: 1.4,
            phaseOffset: 2.4
          },
          {
            axis: "vertical",
            originX: 864, originY: 672,
            length: 596, thickness: 34,
            dir: -1,
            travelMin: 828, travelMax: 956,
            speed: 48,
            cycleIdle: 2.2, cycleWarn: 1.3, cycleActive: 1.45,
            phaseOffset: 0.9
          }
        ],
        shards: [
          { x: 102, y: 348, collected: false },
          { x: 1178, y: 348, collected: false },
          { x: 956, y: 158, collected: false }
        ],
        furnaces: [
          { x: 126, y: 672, scale: 1.12 },
          { x: 1154, y: 672, scale: 1.12 }
        ],
        bellows: [
          { x: 266, y: 672, dir: -1 },
          { x: 1014, y: 672, dir: 1 }
        ]
      }
    ];
  }

  global.EA_LEVELS = { SYMBOLS, buildLevels };
})(window);
