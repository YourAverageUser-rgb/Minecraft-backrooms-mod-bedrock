import { world, system } from "@minecraft/server";
import { BLOCKS, RESCUE_LADDER_TTL_TICKS, withinMazeBounds } from "./constants.js";
import { safeRunCommand } from "./utils.js";
import { getLadders, addLadder, getTrappedPlayers, setTrapped } from "./state.js";

// ladderKey -> Set<fallingBlockEntityId> seen near that ladder on the last scan.
const trackedFallers = new Map();
// inMazeLadderKey -> { x, y, z, dimension, originX, originY, originZ, originDimensionId, expiresAtTick }
const activeRescues = new Map();

function keyOf(dimensionId, x, y, z) {
  return `${dimensionId}|${x}|${y}|${z}`;
}

world.afterEvents.playerPlaceBlock.subscribe((event) => {
  const { block } = event;
  if (block.typeId !== BLOCKS.RESCUE_LADDER) return;
  const { x, y, z } = block.location;
  if (withinMazeBounds(x, z)) return; // ladders only act as rescue beacons outside the maze
  addLadder({ x, y, z, dimensionId: block.dimension.id });
});

world.afterEvents.playerInteractWithBlock.subscribe((event) => {
  const { block, player } = event;
  if (block.typeId !== BLOCKS.RESCUE_LADDER) return;
  const key = keyOf(block.dimension.id, block.location.x, block.location.y, block.location.z);
  const rescue = activeRescues.get(key);
  if (!rescue) return;

  pullPlayerOut(player, rescue);
  activeRescues.delete(key);
});

function pullPlayerOut(player, rescue) {
  let originDim;
  try {
    originDim = world.getDimension(rescue.originDimensionId);
  } catch (e) {
    return;
  }

  setTrapped(player, false);
  player.teleport(
    { x: rescue.originX + 0.5, y: rescue.originY, z: rescue.originZ + 0.5 },
    { dimension: originDim }
  );
  safeRunCommand(rescue.dimension, `setblock ${rescue.x} ${rescue.y} ${rescue.z} ${BLOCKS.WALL}`);
  player.sendMessage("§e[Backrooms] §fA hand grips yours through the static. You're pulled free!");
  player.playSound("random.levelup");
}

function triggerRescue(originLadder) {
  for (const player of getTrappedPlayers()) spawnRescueLadderFor(player, originLadder);
}

function spawnRescueLadderFor(player, originLadder) {
  const dimension = player.dimension;
  const feet = {
    x: Math.floor(player.location.x),
    y: Math.floor(player.location.y),
    z: Math.floor(player.location.z),
  };
  const offsets = [{ dx: 1, dz: 0 }, { dx: -1, dz: 0 }, { dx: 0, dz: 1 }, { dx: 0, dz: -1 }];

  for (const { dx, dz } of offsets) {
    const wall = dimension.getBlock({ x: feet.x + dx * 2, y: feet.y, z: feet.z + dz * 2 });
    const spot = dimension.getBlock({ x: feet.x + dx, y: feet.y, z: feet.z + dz });
    if (!wall || !spot) continue;
    if (wall.typeId !== BLOCKS.WALL || spot.typeId === BLOCKS.WALL) continue;

    const { x, y, z } = spot.location;
    safeRunCommand(dimension, `setblock ${x} ${y} ${z} ${BLOCKS.RESCUE_LADDER}`);
    activeRescues.set(keyOf(dimension.id, x, y, z), {
      x, y, z, dimension,
      originX: originLadder.x, originY: originLadder.y, originZ: originLadder.z,
      originDimensionId: originLadder.dimensionId,
      expiresAtTick: system.currentTick + RESCUE_LADDER_TTL_TICKS,
    });
    player.sendMessage("§e[Backrooms] §fA hollow knock echoes through the wall. A ladder has appeared nearby!");
    player.playSound("mob.skeleton.knock");
    return;
  }
}

function pruneExpiredRescues() {
  const now = system.currentTick;
  for (const [key, rescue] of activeRescues) {
    if (now < rescue.expiresAtTick) continue;
    safeRunCommand(rescue.dimension, `setblock ${rescue.x} ${rescue.y} ${rescue.z} ${BLOCKS.WALL}`);
    activeRescues.delete(key);
  }
}

export function tickRescueScan() {
  for (const ladder of getLadders()) {
    let dim;
    try {
      dim = world.getDimension(ladder.dimensionId);
    } catch (e) {
      continue;
    }

    const near = dim.getEntities({
      type: "minecraft:falling_block",
      location: { x: ladder.x + 0.5, y: ladder.y + 0.5, z: ladder.z + 0.5 },
      maxDistance: 2.5,
    });
    const key = keyOf(ladder.dimensionId, ladder.x, ladder.y, ladder.z);
    const ids = new Set(near.map((e) => e.id));
    const prev = trackedFallers.get(key);
    if (prev && prev.size > 0 && ids.size === 0) {
      triggerRescue(ladder);
    }

    if (ids.size > 0) trackedFallers.set(key, ids);
    else trackedFallers.delete(key);
  }

  pruneExpiredRescues();
}
