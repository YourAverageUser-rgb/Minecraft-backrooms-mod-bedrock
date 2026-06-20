import { world } from "@minecraft/server";
import { DIMENSION_ID } from "./constants.js";
import { ensureMazeGenerated, getSpawnLocation } from "./mazegen.js";
import { isTrapped, setTrapped, storeOrigin } from "./state.js";

const ENTRY_HEAL_FRACTION = 0.5;

world.afterEvents.entityHurt.subscribe((event) => {
  const { hurtEntity, damageSource } = event;
  if (damageSource.cause !== "suffocation") return;
  if (hurtEntity.typeId !== "minecraft:player") return;

  const player = hurtEntity;
  if (isTrapped(player)) return;

  ensureMazeGenerated();
  storeOrigin(player);
  setTrapped(player, true);

  const health = player.getComponent("minecraft:health");
  if (health) {
    const safe = Math.max(health.currentValue, health.effectiveMax * ENTRY_HEAL_FRACTION);
    health.setCurrentValue(safe);
  }

  player.teleport(getSpawnLocation(), { dimension: world.getDimension(DIMENSION_ID) });
  player.sendMessage("§c[Backrooms] §fThe walls inhale. You are somewhere else now.");
  player.onScreenDisplay.setActionBar("§7Find a way out. Listen for the drafts.");
});
