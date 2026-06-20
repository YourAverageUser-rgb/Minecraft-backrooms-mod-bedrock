import { system, world } from "@minecraft/server";
import { VOID_TRIGGER_Y, VOID_LOOP_DURATION_TICKS, DIMENSION_ID } from "./constants.js";
import { getSpawnLocation } from "./mazegen.js";
import { getTrappedPlayers, isVoidLooping, setVoidLooping } from "./state.js";

function beginVoidLoop(player) {
  setVoidLooping(player, true);
  player.addEffect("slow_falling", VOID_LOOP_DURATION_TICKS + 20, { amplifier: 0, showParticles: false });
  player.onScreenDisplay.setActionBar("§8You fall through the floor into nothing...");
  player.playSound("mob.endermen.portal");

  system.runTimeout(() => {
    if (!player.isValid()) return;
    player.teleport(getSpawnLocation(), { dimension: world.getDimension(DIMENSION_ID) });
    setVoidLooping(player, false);
    player.sendMessage("§7[Backrooms] §fYou land back where you started, unharmed but disoriented.");
  }, VOID_LOOP_DURATION_TICKS);
}

export function tickVoidChecks() {
  for (const player of getTrappedPlayers()) {
    if (isVoidLooping(player)) continue;
    if (player.location.y < VOID_TRIGGER_Y) beginVoidLoop(player);
  }
}
