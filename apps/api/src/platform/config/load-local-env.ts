import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

export function loadLocalEnv(cwd = process.cwd()) {
  for (const directory of ancestorDirectories(cwd)) {
    for (const fileName of [".env.local", ".env"]) {
      loadEnvFile(resolve(directory, fileName));
    }
  }
}

function loadEnvFile(filePath: string) {
  if (!existsSync(filePath)) return;
  const lines = readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim().replace(/^['"]|['"]$/g, "");
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function ancestorDirectories(start: string) {
  const directories: string[] = [];
  let current = resolve(start);
  while (true) {
    directories.push(current);
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return directories;
}
