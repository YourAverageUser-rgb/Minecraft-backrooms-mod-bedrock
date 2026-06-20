import { world } from "@minecraft/server";
import { BLOCKS, withinMazeBounds } from "./constants.js";
import { isVoidLooping, setTrapped, getOrigin, getTrappedPlayers } from "./state.js";

function tryEscape(player) {
  if (isVoidLooping(player)) return;

  const loc = player.location;
  if (!withinMazeBounds(loc.x, loc.z)) return;

  const block = player.dimension.getBlock({
    x: Math.floor(loc.x),
    y: Math.floor(loc.y) - 1,
    z: Math.floor(loc.z),
  });
  if (!block || block.typeId !== BLOCKS.EXIT_MARKER) return;

  const origin = getOrigin(player);
  setTrapped(player, false);

  if (origin) {
    try {
      player.teleport(origin.location, { dimension: world.getDimension(origin.dimensionId) });
    } catch (e) {
      console.warn(`[backrooms] escape teleport failed: ${e}`);
    }
  }

  player.sendMessage("§a[Backrooms] §fDaylight! You stumble back into the world you remember.");
  player.playSound("random.levelup");
}

export function tickEscapeChecks() {
  for (const player of getTrappedPlayers()) tryEscape(player);
}
