import {
  existsSync,
  mkdirSync,
  writeFileSync,
  rmSync,
  readdirSync,
  linkSync,
} from "node:fs";
import { join } from "node:path";

export interface WriteToStoreOptions {
  storeName: string;
  content: string;
  skillFileName: string;
}

/**
 * Write a rewritten SKILL.md to the content-addressable store.
 * Skips writing if the store entry already exists (dedup).
 */
export function writeToContentStore(
  storeDir: string,
  options: WriteToStoreOptions
): void {
  const entryDir = join(storeDir, options.storeName);

  if (existsSync(entryDir)) {
    return;
  }

  mkdirSync(entryDir, { recursive: true });
  writeFileSync(join(entryDir, options.skillFileName), options.content);
}

export interface LinkOptions {
  skillName: string;
  storeName: string;
  skillFileName: string;
}

/**
 * Create a hard link from the top-level output directory to the content store.
 * Overwrites any existing directory at the target path.
 */
export function linkTopLevelSkill(
  outputDir: string,
  storeDir: string,
  options: LinkOptions
): void {
  const targetDir = join(outputDir, options.skillName);

  if (existsSync(targetDir)) {
    rmSync(targetDir, { recursive: true, force: true });
  }

  mkdirSync(targetDir, { recursive: true });

  const sourcePath = join(storeDir, options.storeName, options.skillFileName);
  const targetPath = join(targetDir, options.skillFileName);

  linkSync(sourcePath, targetPath);
}

/**
 * Remove stale content-store entries that are no longer in the active set.
 */
export function cleanStaleEntries(
  storeDir: string,
  activeStoreNames: Set<string>
): void {
  if (!existsSync(storeDir)) {
    return;
  }

  const entries = readdirSync(storeDir, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.isDirectory() && !activeStoreNames.has(entry.name)) {
      rmSync(join(storeDir, entry.name), { recursive: true, force: true });
    }
  }
}
