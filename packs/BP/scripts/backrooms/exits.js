import { world } from "@minecraft/server";
import {
  DIMENSION_ID, EXIT_CELLS, ACTIVE_EXIT_COUNT, BLOCKS, FLOOR_Y, cellInteriorMin, cellCenter,
} from "./constants.js";
import { shuffled, fillBox, compassDirection, distance2D, distanceBucket } from "./utils.js";
import { isMazeGenerated, getActiveExitIndices, setActiveExitIndices, getTrappedPlayers } from "./state.js";

function markExitCell(dimension, cellIndex, active) {
  const cell = EXIT_CELLS[cellIndex];
  const min = cellInteriorMin(cell.cx, cell.cz);
  const typeId = active ? BLOCKS.EXIT_MARKER : BLOCKS.FLOOR;
  fillBox(dimension, min.x, FLOOR_Y, min.z, min.x + 2, FLOOR_Y, min.z + 2, typeId);
}

export function rotateExits() {
  if (!isMazeGenerated()) return;
  const dimension = world.getDimension(DIMENSION_ID);

  for (const idx of getActiveExitIndices()) markExitCell(dimension, idx, false);

  const indices = shuffled(EXIT_CELLS.map((_, i) => i)).slice(0, ACTIVE_EXIT_COUNT);
  for (const idx of indices) markExitCell(dimension, idx, true);
  setActiveExitIndices(indices);

  for (const player of getTrappedPlayers()) {
    player.sendMessage("§6[Backrooms] §fSomething shifts in the distance. The exits have moved.");
  }
}

export function ensureExitsActive() {
  if (!isMazeGenerated()) return;
  if (getActiveExitIndices().length > 0) return;
  rotateExits();
}

export function findNearestActiveExit(fromX, fromZ) {
  const indices = getActiveExitIndices();
  let best;
  let bestDist = Infinity;
  for (const idx of indices) {
    const cell = EXIT_CELLS[idx];
    const center = cellCenter(cell.cx, cell.cz);
    const dist = distance2D(fromX, fromZ, center.x, center.z);
    if (dist < bestDist) {
      bestDist = dist;
      best = center;
    }
  }
  return best ? { center: best, distance: bestDist } : undefined;
}

export function sendExitHints() {
  for (const player of getTrappedPlayers()) {
    const loc = player.location;
    const nearest = findNearestActiveExit(loc.x, loc.z);
    if (!nearest) continue;
    const dir = compassDirection(loc.x, loc.z, nearest.center.x, nearest.center.z);
    const bucket = distanceBucket(nearest.distance);
    player.onScreenDisplay.setActionBar(`§7A draft is coming from the ${dir} (${bucket}).`);
  }
}
