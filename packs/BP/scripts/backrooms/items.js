import { world, EquipmentSlot } from "@minecraft/server";
import { compassDirection, distanceBucket } from "./utils.js";
import { findNearestActiveExit } from "./exits.js";

const CHARM_COOLDOWN_MS = 45000;
const EYE_COOLDOWN_MS = 20000;

world.afterEvents.itemUse.subscribe((event) => {
  const { source: player, itemStack } = event;
  switch (itemStack.typeId) {
    case "backrooms:static_charm":
      useStaticCharm(player);
      break;
    case "backrooms:tape_reel":
      useTapeReel(player, itemStack);
      break;
    case "backrooms:wardens_eye":
      useWardensEye(player);
      break;
  }
});

function onCooldown(player, key, ms) {
  const until = player.getDynamicProperty(key) ?? 0;
  if (Date.now() < until) return true;
  player.setDynamicProperty(key, Date.now() + ms);
  return false;
}

function writeBackMainhand(player, itemStack) {
  const equippable = player.getComponent("minecraft:equippable");
  if (equippable) equippable.setEquipment(EquipmentSlot.Mainhand, itemStack);
}

function useStaticCharm(player) {
  if (onCooldown(player, "backrooms:charmCdUntil", CHARM_COOLDOWN_MS)) {
    player.onScreenDisplay.setActionBar("§8The static charm is still recharging...");
    return;
  }
  player.addEffect("invisibility", 100, { amplifier: 0, showParticles: false });
  player.addEffect("speed", 100, { amplifier: 1, showParticles: false });
  player.playSound("mob.endermen.portal");
  player.onScreenDisplay.setActionBar("§7Static crackles across your skin. You blur out of focus.");
}

function useTapeReel(player, itemStack) {
  const bookmark = itemStack.getDynamicProperty("backrooms:bookmark");
  if (!bookmark) {
    itemStack.setDynamicProperty("backrooms:bookmark", player.location);
    itemStack.setDynamicProperty("backrooms:bookmarkDim", player.dimension.id);
    writeBackMainhand(player, itemStack);
    player.onScreenDisplay.setActionBar("§7The reel clicks. This moment is recorded.");
    player.playSound("record.cat");
    return;
  }

  const dimensionId = itemStack.getDynamicProperty("backrooms:bookmarkDim");
  itemStack.setDynamicProperty("backrooms:bookmark", undefined);
  itemStack.setDynamicProperty("backrooms:bookmarkDim", undefined);
  writeBackMainhand(player, itemStack);

  try {
    player.teleport(bookmark, { dimension: world.getDimension(dimensionId) });
    player.onScreenDisplay.setActionBar("§7The tape rewinds. You are pulled back.");
    player.playSound("record.cat");
  } catch (e) {
    console.warn(`[backrooms] tape reel rewind failed: ${e}`);
  }
}

function useWardensEye(player) {
  if (onCooldown(player, "backrooms:eyeCdUntil", EYE_COOLDOWN_MS)) {
    player.onScreenDisplay.setActionBar("§8The eye is still blinking shut...");
    return;
  }

  const loc = player.location;
  const nearest = findNearestActiveExit(loc.x, loc.z);
  if (!nearest) {
    player.onScreenDisplay.setActionBar("§8The eye sees nothing yet.");
    return;
  }

  const dir = compassDirection(loc.x, loc.z, nearest.center.x, nearest.center.z);
  player.onScreenDisplay.setActionBar(
    `§d[Warden's Eye] §fNearest exit: ${dir}, ${Math.round(nearest.distance)} blocks (${distanceBucket(nearest.distance)}).`
  );
  player.playSound("mob.enderdragon.growl");
}
