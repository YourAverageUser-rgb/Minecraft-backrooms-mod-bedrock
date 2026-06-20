import { BlockPermutation, BlockVolume } from "@minecraft/server";

export function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function choice(arr) {
  return arr[randInt(0, arr.length - 1)];
}

export function shuffled(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randInt(0, i);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const DIRECTIONS = [
  { name: "north", dx: 0, dz: -1 },
  { name: "north-east", dx: 1, dz: -1 },
  { name: "east", dx: 1, dz: 0 },
  { name: "south-east", dx: 1, dz: 1 },
  { name: "south", dx: 0, dz: 1 },
  { name: "south-west", dx: -1, dz: 1 },
  { name: "west", dx: -1, dz: 0 },
  { name: "north-west", dx: -1, dz: -1 },
];

export function compassDirection(fromX, fromZ, toX, toZ) {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  if (Math.abs(dx) < 0.5 && Math.abs(dz) < 0.5) return "right here";
  const angle = Math.atan2(dx, -dz); // 0 = north, clockwise
  let best = DIRECTIONS[0];
  let bestDiff = Infinity;
  for (const dir of DIRECTIONS) {
    const dirAngle = Math.atan2(dir.dx, -dir.dz);
    let diff = Math.abs(angle - dirAngle);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    if (diff < bestDiff) {
      bestDiff = diff;
      best = dir;
    }
  }
  return best.name;
}

export function distance2D(x1, z1, x2, z2) {
  return Math.sqrt((x2 - x1) ** 2 + (z2 - z1) ** 2);
}

export function distanceBucket(dist) {
  if (dist < 12) return "very close";
  if (dist < 30) return "close";
  if (dist < 60) return "far";
  return "very far";
}

export function safeRunCommand(dimension, command) {
  try {
    return dimension.runCommand(command);
  } catch (e) {
    return undefined;
  }
}

export function fillBox(dimension, x1, y1, z1, x2, y2, z2, typeId) {
  try {
    const permutation = BlockPermutation.resolve(typeId);
    const volume = new BlockVolume(
      { x: Math.min(x1, x2), y: Math.min(y1, y2), z: Math.min(z1, z2) },
      { x: Math.max(x1, x2), y: Math.max(y1, y2), z: Math.max(z1, z2) }
    );
    dimension.fillBlocks(volume, permutation);
  } catch (e) {
    console.warn(`[backrooms] fill failed (${x1},${y1},${z1})-(${x2},${y2},${z2}): ${e}`);
  }
}
