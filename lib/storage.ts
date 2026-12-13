import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { env } from "./env";

export function storageDir(): string {
  const dir = resolve(process.cwd(), env.storageDir);
  mkdirSync(dir, { recursive: true });
  return dir;
}

// Random, unguessable object key. Never derived from user input.
export function newObjectKey(): string {
  return `${Date.now().toString(36)}-${randomBytes(24).toString("hex")}`;
}

export function tempObjectPath(key: string): string {
  return join(storageDir(), basename(key));
}

export function saveTempObject(key: string, data: Uint8Array): string {
  const path = tempObjectPath(key);
  writeFileSync(path, data);
  return path;
}

export function readTempObject(key: string): Uint8Array | null {
  const path = tempObjectPath(key);
  if (!existsSync(path)) return null;
  return readFileSync(path);
}

export function deleteTempObject(key: string): void {
  try {
    rmSync(tempObjectPath(key), { force: true });
  } catch {
    /* ignore */
  }
}

export function isSafeKey(key: string): boolean {
  return /^[a-z0-9-]+$/i.test(key) && key.length <= 128 && !key.includes("..");
}
