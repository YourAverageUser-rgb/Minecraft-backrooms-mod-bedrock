import { system } from "@minecraft/server";
import "./backrooms/trigger.js";
import "./backrooms/items.js";
import { rotateExits, ensureExitsActive, sendExitHints } from "./backrooms/exits.js";
import { tickVoidChecks } from "./backrooms/void.js";
import { tickEscapeChecks } from "./backrooms/escape.js";
import {
  tickCreatureSpawning, tickGauntVision, tickRictusAmbush, tickHowlerAlert, tickBossRespawn,
} from "./backrooms/spawner.js";
import { tickRescueScan } from "./backrooms/rescue.js";
import { EXIT_ROTATE_INTERVAL_TICKS, HINT_INTERVAL_TICKS } from "./backrooms/constants.js";

system.runInterval(() => tickVoidChecks(), 10);
system.runInterval(() => tickEscapeChecks(), 10);
system.runInterval(() => tickRescueScan(), 5);
system.runInterval(() => tickCreatureSpawning(), 80);
system.runInterval(() => tickGauntVision(), 20);
system.runInterval(() => tickRictusAmbush(), 10);
system.runInterval(() => tickHowlerAlert(), 30);
system.runInterval(() => tickBossRespawn(), 200);
system.runInterval(() => ensureExitsActive(), 100);
system.runInterval(() => sendExitHints(), HINT_INTERVAL_TICKS);
system.runInterval(() => rotateExits(), EXIT_ROTATE_INTERVAL_TICKS);

console.warn("[backrooms] script systems online.");
