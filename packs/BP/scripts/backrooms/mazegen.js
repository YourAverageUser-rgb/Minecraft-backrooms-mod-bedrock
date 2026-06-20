import { world, system } from "@minecraft/server";
import {
  DIMENSION_ID, ORIGIN_X, ORIGIN_Z, GRID_SIZE, STEP, FLOOR_Y, WALL_HEIGHT, CEILING_Y,
  MAZE_MIN_X, MAZE_MAX_X, MAZE_MIN_Z, MAZE_MAX_Z, SPAWN_CELL, EXIT_CELLS, SECRET_CELLS,
  BOSS_CELL, BLOCKS, LOOT_TABLES, cellKey, cellCenter, isSpecialCell,
} from "./constants.js";
import { shuffled, safeRunCommand, fillBox } from "./utils.js";
import { isMazeGenerated, setMazeGenerated } from "./state.js";

class UnionFind {
  constructor(keys) {
    this.parent = new Map();
    for (const k of keys) this.parent.set(k, k);
  }
  find(k) {
    let root = k;
    while (this.parent.get(root) !== root) root = this.parent.get(root);
    this.parent.set(k, root);
    return root;
  }
  union(a, b) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra === rb) return false;
    this.parent.set(ra, rb);
    return true;
  }
}

function inBounds(cx, cz) {
  return cx >= 0 && cx < GRID_SIZE && cz >= 0 && cz < GRID_SIZE;
}

function hEdgeBounds(cx, cz) {
  // edge between (cx,cz) and (cx+1,cz)
  const x = ORIGIN_X + (cx + 1) * STEP;
  const z0 = ORIGIN_Z + cz * STEP + 1;
  return { x1: x, z1: z0, x2: x, z2: z0 + 2 };
}

function vEdgeBounds(cx, cz) {
  // edge between (cx,cz) and (cx,cz+1)
  const z = ORIGIN_Z + (cz + 1) * STEP;
  const x0 = ORIGIN_X + cx * STEP + 1;
  return { x1: x0, z1: z, x2: x0 + 2, z2: z };
}

function* buildEdgePlan() {
  const normalKeys = [];
  for (let cx = 0; cx < GRID_SIZE; cx++) {
    for (let cz = 0; cz < GRID_SIZE; cz++) {
      if (!isSpecialCell(cx, cz)) normalKeys.push(cellKey(cx, cz));
    }
  }
  const uf = new UnionFind(normalKeys);

  const candidates = [];
  for (let cx = 0; cx < GRID_SIZE; cx++) {
    for (let cz = 0; cz < GRID_SIZE; cz++) {
      if (isSpecialCell(cx, cz)) continue;
      if (cx + 1 < GRID_SIZE && !isSpecialCell(cx + 1, cz)) {
        candidates.push({ type: "H", cx, cz });
      }
      if (cz + 1 < GRID_SIZE && !isSpecialCell(cx, cz + 1)) {
        candidates.push({ type: "V", cx, cz });
      }
    }
  }

  const openEdges = [];
  const wallEdges = [];
  for (const edge of shuffled(candidates)) {
    const a = cellKey(edge.cx, edge.cz);
    const b = edge.type === "H" ? cellKey(edge.cx + 1, edge.cz) : cellKey(edge.cx, edge.cz + 1);
    if (uf.union(a, b)) {
      openEdges.push(edge);
    } else if (Math.random() < 0.45) {
      openEdges.push(edge);
    } else {
      wallEdges.push(edge);
    }
  }

  // Every edge touching a special (sealed) cell is always a wall.
  for (let cx = 0; cx < GRID_SIZE; cx++) {
    for (let cz = 0; cz < GRID_SIZE; cz++) {
      if (!isSpecialCell(cx, cz)) continue;
      if (cx + 1 < GRID_SIZE) wallEdges.push({ type: "H", cx, cz });
      if (cz + 1 < GRID_SIZE) wallEdges.push({ type: "V", cx, cz });
    }
  }

  return { openEdges, wallEdges };
}

export function* generateMazeJob() {
  const dimension = world.getDimension(DIMENSION_ID);

  safeRunCommand(
    dimension,
    `tickingarea add ${MAZE_MIN_X} ${FLOOR_Y - 4} ${MAZE_MIN_Z} ${MAZE_MAX_X} ${CEILING_Y + 4} ${MAZE_MAX_Z} backrooms_zone`
  );
  for (let i = 0; i < 20; i++) yield;

  // Bulk-clear and lay floor/ceiling for the whole bounding box.
  fillBox(dimension, MAZE_MIN_X, FLOOR_Y, MAZE_MIN_Z, MAZE_MAX_X, FLOOR_Y, MAZE_MAX_Z, BLOCKS.FLOOR);
  yield;
  fillBox(dimension, MAZE_MIN_X, FLOOR_Y + 1, MAZE_MIN_Z, MAZE_MAX_X, CEILING_Y - 1, MAZE_MAX_Z, "minecraft:air");
  yield;
  fillBox(dimension, MAZE_MIN_X, CEILING_Y, MAZE_MIN_Z, MAZE_MAX_X, CEILING_Y, MAZE_MAX_Z, BLOCKS.CEILING);
  yield;

  // Outer perimeter walls (always sealed).
  const wallY1 = FLOOR_Y + 1;
  const wallY2 = FLOOR_Y + WALL_HEIGHT;
  fillBox(dimension, MAZE_MIN_X, wallY1, MAZE_MIN_Z, MAZE_MIN_X, wallY2, MAZE_MAX_Z, BLOCKS.WALL);
  yield;
  fillBox(dimension, MAZE_MAX_X, wallY1, MAZE_MIN_Z, MAZE_MAX_X, wallY2, MAZE_MAX_Z, BLOCKS.WALL);
  yield;
  fillBox(dimension, MAZE_MIN_X, wallY1, MAZE_MIN_Z, MAZE_MAX_X, wallY2, MAZE_MIN_Z, BLOCKS.WALL);
  yield;
  fillBox(dimension, MAZE_MIN_X, wallY1, MAZE_MAX_Z, MAZE_MAX_X, wallY2, MAZE_MAX_Z, BLOCKS.WALL);
  yield;

  const { wallEdges } = yield* buildEdgePlan();

  let count = 0;
  for (const edge of wallEdges) {
    const b = edge.type === "H" ? hEdgeBounds(edge.cx, edge.cz) : vEdgeBounds(edge.cx, edge.cz);
    fillBox(dimension, b.x1, wallY1, b.z1, b.x2, wallY2, b.z2, BLOCKS.WALL);
    count++;
    if (count % 6 === 0) yield;
  }

  // Secret loot rooms.
  for (const cell of SECRET_CELLS) {
    const center = cellCenter(cell.cx, cell.cz);
    safeRunCommand(dimension, `setblock ${center.x} ${center.y} ${center.z} minecraft:chest`);
    safeRunCommand(
      dimension,
      `loot replace block ${center.x} ${center.y} ${center.z} slot.container.0 loot_table ${LOOT_TABLES.SECRET_CHEST}`
    );
    yield;
  }

  // Boss room.
  const bossCenter = cellCenter(BOSS_CELL.cx, BOSS_CELL.cz);
  try {
    dimension.spawnEntity("backrooms:hub_warden", { x: bossCenter.x, y: bossCenter.y, z: bossCenter.z });
  } catch (e) {
    console.warn(`[backrooms] failed to spawn boss: ${e}`);
  }
  yield;

  setMazeGenerated(true);
  console.warn("[backrooms] The Backrooms have finished forming.");
}

export function ensureMazeGenerated() {
  if (isMazeGenerated()) return;
  system.runJob(generateMazeJob());
}

export function getSpawnLocation() {
  return cellCenter(SPAWN_CELL.cx, SPAWN_CELL.cz);
}

export function getExitCellWorldCenter(index) {
  const cell = EXIT_CELLS[index];
  if (!cell) return undefined;
  return cellCenter(cell.cx, cell.cz);
}
