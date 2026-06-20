import { world, system } from "@minecraft/server";
import {
  DIMENSION_ID, GRID_SIZE, ORIGIN_X, ORIGIN_Z, STEP, BOSS_CELL, cellCenter, isSpecialCell,
} from "./constants.js";
import { randInt, choice } from "./utils.js";
import { getTrappedPlayers, getBossDefeatedAt, setBossDefeatedAt } from "./state.js";

const CREATURE_TYPES = ["backrooms:gaunt", "backrooms:rictus", "backrooms:howler"];
const MAX_POPULATION = 18;
const BOSS_RESPAWN_DELAY_TICKS = 24000;
const AMBUSH_RANGE = 3.5;
const AMBUSH_RESET_TICKS = 200;
const HOWLER_ALERT_RANGE = 16;
const HOWLER_CHAIN_RANGE = 24;
const VISION_RANGE = 20;

world.afterEvents.entityDie.subscribe((event) => {
  if (event.deadEntity.typeId !== "backrooms:hub_warden") return;
  setBossDefeatedAt(system.currentTick);
  world.sendMessage("§5[Backrooms] §fA pressure lifts from the halls. The Hub Warden has fallen.");
});

function distance3D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function randomCellNear(cx0, cz0, minRadius, maxRadius) {
  for (let i = 0; i < 10; i++) {
    const cx = cx0 + randInt(-maxRadius, maxRadius);
    const cz = cz0 + randInt(-maxRadius, maxRadius);
    if (cx < 0 || cx >= GRID_SIZE || cz < 0 || cz >= GRID_SIZE) continue;
    const dist = Math.hypot(cx - cx0, cz - cz0);
    if (dist < minRadius || dist > maxRadius) continue;
    if (isSpecialCell(cx, cz)) continue;
    return { cx, cz };
  }
  return undefined;
}

export function tickCreatureSpawning() {
  const trapped = getTrappedPlayers();
  if (trapped.length === 0) return;

  const dimension = world.getDimension(DIMENSION_ID);
  const population = dimension.getEntities({ families: ["backrooms_mob"] }).length;
  if (population >= MAX_POPULATION) return;
  if (Math.random() > 0.5) return;

  const player = choice(trapped);
  const cx0 = Math.floor((player.location.x - ORIGIN_X) / STEP);
  const cz0 = Math.floor((player.location.z - ORIGIN_Z) / STEP);
  const cell = randomCellNear(cx0, cz0, 4, 10);
  if (!cell) return;

  const center = cellCenter(cell.cx, cell.cz);
  const typeId = choice(CREATURE_TYPES);
  try {
    dimension.spawnEntity(typeId, center);
  } catch (e) {
    console.warn(`[backrooms] ambient spawn failed: ${e}`);
  }
}

function isLookingAt(player, entity) {
  if (distance3D(player.location, entity.location) > VISION_RANGE) return false;
  const hits = player.getEntitiesFromViewDirection({ maxDistance: VISION_RANGE });
  return hits.some((hit) => hit.entity && hit.entity.id === entity.id);
}

export function tickGauntVision() {
  const players = getTrappedPlayers();
  if (players.length === 0) return;

  const dimension = world.getDimension(DIMENSION_ID);
  for (const gaunt of dimension.getEntities({ type: "backrooms:gaunt" })) {
    const watched = players.some((p) => isLookingAt(p, gaunt));
    if (watched && !gaunt.hasTag("br_frozen")) {
      gaunt.triggerEvent("backrooms:freeze");
      gaunt.addTag("br_frozen");
    } else if (!watched && gaunt.hasTag("br_frozen")) {
      gaunt.triggerEvent("backrooms:unfreeze");
      gaunt.removeTag("br_frozen");
    }
  }
}

export function tickRictusAmbush() {
  const players = getTrappedPlayers();
  if (players.length === 0) return;

  const dimension = world.getDimension(DIMENSION_ID);
  for (const rictus of dimension.getEntities({ type: "backrooms:rictus" })) {
    if (rictus.hasTag("br_ambushing")) continue;
    const target = players.find((p) => distance3D(p.location, rictus.location) < AMBUSH_RANGE);
    if (!target) continue;

    rictus.triggerEvent("backrooms:ambush");
    rictus.addTag("br_ambushing");
    system.runTimeout(() => {
      if (!rictus.isValid()) return;
      rictus.triggerEvent("backrooms:retreat");
      rictus.removeTag("br_ambushing");
    }, AMBUSH_RESET_TICKS);
  }
}

function alertNearbyHowlers(dimension, source) {
  const others = dimension.getEntities({
    type: "backrooms:howler",
    location: source.location,
    maxDistance: HOWLER_CHAIN_RANGE,
  });
  for (const other of others) {
    if (other.id === source.id || other.hasTag("br_alert")) continue;
    other.triggerEvent("backrooms:aggro");
    other.addTag("br_alert");
  }
}

export function tickHowlerAlert() {
  const players = getTrappedPlayers();
  if (players.length === 0) return;

  const dimension = world.getDimension(DIMENSION_ID);
  for (const howler of dimension.getEntities({ type: "backrooms:howler" })) {
    const sees = players.some((p) => distance3D(p.location, howler.location) < HOWLER_ALERT_RANGE);
    if (sees && !howler.hasTag("br_alert")) {
      howler.triggerEvent("backrooms:aggro");
      howler.addTag("br_alert");
      alertNearbyHowlers(dimension, howler);
    } else if (!sees && howler.hasTag("br_alert")) {
      howler.triggerEvent("backrooms:calm");
      howler.removeTag("br_alert");
    }
  }
}

export function tickBossRespawn() {
  const dimension = world.getDimension(DIMENSION_ID);
  if (dimension.getEntities({ type: "backrooms:hub_warden" }).length > 0) return;

  const defeatedAt = getBossDefeatedAt();
  if (defeatedAt === 0) return;
  if (system.currentTick - defeatedAt < BOSS_RESPAWN_DELAY_TICKS) return;

  try {
    dimension.spawnEntity("backrooms:hub_warden", cellCenter(BOSS_CELL.cx, BOSS_CELL.cz));
    setBossDefeatedAt(0);
  } catch (e) {
    console.warn(`[backrooms] boss respawn failed: ${e}`);
  }
}
