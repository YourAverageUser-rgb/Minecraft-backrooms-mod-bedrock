// Shared configuration for the Backrooms pocket realm.
// Everything lives in the Overworld at a remote, deep, out-of-the-way
// location since Bedrock add-ons cannot register a true custom dimension.

export const DIMENSION_ID = "minecraft:overworld";

// Bounding box origin (min corner) of the whole maze, in world space.
export const ORIGIN_X = 100000;
export const ORIGIN_Z = 100000;

export const GRID_SIZE = 15; // 15x15 rooms
export const CELL_INNER = 3; // interior open space per room (3x3)
export const STEP = CELL_INNER + 1; // 4, one shared border block between rooms

export const FLOOR_Y = -55;
export const WALL_HEIGHT = 3;
export const CEILING_Y = FLOOR_Y + WALL_HEIGHT + 1; // -51
export const VOID_TRIGGER_Y = FLOOR_Y - 2; // falling below this = the void loop

export const MAZE_MIN_X = ORIGIN_X;
export const MAZE_MAX_X = ORIGIN_X + GRID_SIZE * STEP;
export const MAZE_MIN_Z = ORIGIN_Z;
export const MAZE_MAX_Z = ORIGIN_Z + GRID_SIZE * STEP;

export const SPAWN_CELL = { cx: 7, cz: 7 };

// Candidate "shortcut" exits - only a handful are active at any time.
export const EXIT_CELLS = [
  { cx: 1, cz: 1 }, { cx: 13, cz: 1 }, { cx: 1, cz: 13 }, { cx: 13, cz: 13 },
  { cx: 7, cz: 1 }, { cx: 7, cz: 13 }, { cx: 1, cz: 7 }, { cx: 13, cz: 7 },
];
export const ACTIVE_EXIT_COUNT = 3;
export const EXIT_ROTATE_INTERVAL_TICKS = 24000; // 20 minutes

// Sealed cells - no doorways generated, only reachable by mining through.
export const SECRET_CELLS = [
  { cx: 3, cz: 5 }, { cx: 11, cz: 4 }, { cx: 4, cz: 10 }, { cx: 10, cz: 11 }, { cx: 7, cz: 4 },
];
export const BOSS_CELL = { cx: 11, cz: 7 };

export const HINT_INTERVAL_TICKS = 600; // 30 seconds
export const VOID_LOOP_DURATION_TICKS = 70; // ~3.5s falling illusion
export const SUFFOCATION_COOLDOWN_MS = 10000;
export const RESCUE_LADDER_TTL_TICKS = 600; // 30s before an unused rescue ladder fades

export const BLOCKS = {
  WALL: "backrooms:wallpaper_wall",
  FLOOR: "backrooms:damp_carpet",
  CEILING: "backrooms:ceiling_tile",
  EXIT_MARKER: "backrooms:exit_marker",
  RESCUE_LADDER: "backrooms:rescue_ladder",
};

export const LOOT_TABLES = {
  SECRET_CHEST: "loot_tables/backrooms/secret_chest.json",
};

export function cellKey(cx, cz) {
  return `${cx},${cz}`;
}

export function cellInteriorMin(cx, cz) {
  return { x: ORIGIN_X + cx * STEP + 1, z: ORIGIN_Z + cz * STEP + 1 };
}

export function cellCenter(cx, cz) {
  const min = cellInteriorMin(cx, cz);
  return { x: min.x + 1, y: FLOOR_Y + 1, z: min.z + 1 };
}

export function isSpecialCell(cx, cz) {
  if (cx === SPAWN_CELL.cx && cz === SPAWN_CELL.cz) return false;
  if (cx === BOSS_CELL.cx && cz === BOSS_CELL.cz) return true;
  if (SECRET_CELLS.some((c) => c.cx === cx && c.cz === cz)) return true;
  return false;
}

export function withinMazeBounds(x, z) {
  return x >= MAZE_MIN_X && x <= MAZE_MAX_X && z >= MAZE_MIN_Z && z <= MAZE_MAX_Z;
}
