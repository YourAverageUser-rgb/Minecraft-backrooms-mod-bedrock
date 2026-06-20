import { world, system } from "@minecraft/server";

const TRAPPED_TAG = "br_trapped";
const VOID_LOOP_TAG = "br_void_looping";

// ---------- Player state ----------

export function isTrapped(player) {
  return player.hasTag(TRAPPED_TAG);
}

export function setTrapped(player, value) {
  if (value) player.addTag(TRAPPED_TAG);
  else player.removeTag(TRAPPED_TAG);
  player.setDynamicProperty("backrooms:trapped", value);
}

export function storeOrigin(player) {
  player.setDynamicProperty("backrooms:originLoc", player.location);
  player.setDynamicProperty("backrooms:originDim", player.dimension.id);
  player.setDynamicProperty("backrooms:enteredAt", system.currentTick);
}

export function getOrigin(player) {
  const loc = player.getDynamicProperty("backrooms:originLoc");
  const dim = player.getDynamicProperty("backrooms:originDim");
  if (!loc || !dim) return undefined;
  return { location: loc, dimensionId: dim };
}

export function getEnteredAt(player) {
  return player.getDynamicProperty("backrooms:enteredAt") ?? system.currentTick;
}

export function isVoidLooping(player) {
  return player.hasTag(VOID_LOOP_TAG);
}

export function setVoidLooping(player, value) {
  if (value) player.addTag(VOID_LOOP_TAG);
  else player.removeTag(VOID_LOOP_TAG);
}

export function isOnSuffocationCooldown(player) {
  const until = player.getDynamicProperty("backrooms:suffCdUntil") ?? 0;
  return Date.now() < until;
}

export function setSuffocationCooldown(player, ms) {
  player.setDynamicProperty("backrooms:suffCdUntil", Date.now() + ms);
}

export function getTrappedPlayers() {
  return world.getPlayers({ tags: [TRAPPED_TAG] });
}

// ---------- World state ----------

export function isMazeGenerated() {
  return world.getDynamicProperty("backrooms:generated") === true;
}

export function setMazeGenerated(value) {
  world.setDynamicProperty("backrooms:generated", value);
}

export function getActiveExitIndices() {
  const raw = world.getDynamicProperty("backrooms:activeExits");
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

export function setActiveExitIndices(indices) {
  world.setDynamicProperty("backrooms:activeExits", JSON.stringify(indices));
}

export function getLadders() {
  const raw = world.getDynamicProperty("backrooms:ladders");
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

export function setLadders(ladders) {
  world.setDynamicProperty("backrooms:ladders", JSON.stringify(ladders));
}

export function addLadder(entry) {
  const ladders = getLadders();
  ladders.push(entry);
  setLadders(ladders);
}

export function removeLadderAt(x, y, z) {
  const ladders = getLadders().filter((l) => !(l.x === x && l.y === y && l.z === z));
  setLadders(ladders);
}

export function getBossDefeatedAt() {
  return world.getDynamicProperty("backrooms:bossDefeatedAt") ?? 0;
}

export function setBossDefeatedAt(tick) {
  world.setDynamicProperty("backrooms:bossDefeatedAt", tick);
}
