import matter from "gray-matter";
import { readFile } from "node:fs/promises";
import type { SkillMeta } from "../types/index.js";

/**
 * Parse SKILL.md content string and extract frontmatter metadata.
 * Throws if required fields (name, description) are missing.
 */
export function parseSkillContent(content: string): SkillMeta {
  const parsed = matter(content);
  const data = parsed.data as Record<string, unknown>;

  if (!data.name || typeof data.name !== "string") {
    throw new Error("SKILL.md missing required field: name");
  }

  if (!data.description || typeof data.description !== "string") {
    throw new Error("SKILL.md missing required field: description");
  }

  return {
    name: data.name,
    description: data.description,
    ...data,
  };
}

/**
 * Read and parse a SKILL.md file from disk.
 */
export async function parseSkillFile(filePath: string): Promise<SkillMeta> {
  const content = await readFile(filePath, "utf-8");
  return parseSkillContent(content);
}
