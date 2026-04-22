import { createHash } from "node:crypto";
import { readFile, readdir, stat } from "node:fs/promises";
import { join, relative } from "node:path";

/**
 * Compute an 8-char hex SHA256 hash prefix from a string.
 */
export function computeContentHash(content: string): string {
  return createHash("sha256").update(content, "utf-8").digest("hex").slice(0, 8);
}

/**
 * Recursively collect all file paths under a directory, sorted alphabetically
 * by their relative path for deterministic ordering.
 */
async function collectFiles(dirPath: string, basePath: string): Promise<string[]> {
  const entries = await readdir(dirPath, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const subFiles = await collectFiles(fullPath, basePath);
      files.push(...subFiles);
    } else if (entry.isFile()) {
      files.push(relative(basePath, fullPath));
    }
  }

  return files;
}

/**
 * Compute a content hash for a skill package by hashing the SKILL.md entry file
 * and all sibling files (references/, scripts/, assets/, etc.).
 *
 * Files are sorted by relative path to ensure deterministic hash output.
 *
 * @param skillDir - Root directory of the skill package
 * @param skillEntry - Relative path to the SKILL.md file (e.g. "SKILL.md")
 * @returns 8-char hex hash prefix
 */
export async function computeSkillHash(
  skillDir: string,
  skillEntry: string
): Promise<string> {
  const allFiles = await collectFiles(skillDir, skillDir);

  const relevantFiles = allFiles
    .filter(
      (filePath) =>
        filePath === skillEntry ||
        filePath.startsWith("references/") ||
        filePath.startsWith("scripts/") ||
        filePath.startsWith("assets/") ||
        filePath.endsWith(".md")
    )
    .sort();

  const hash = createHash("sha256");

  for (const filePath of relevantFiles) {
    const content = await readFile(join(skillDir, filePath), "utf-8");
    hash.update(`${filePath}:${content}`);
  }

  return hash.digest("hex").slice(0, 8);
}
