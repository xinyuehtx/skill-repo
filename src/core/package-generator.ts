import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseSkillFile } from "./skill-parser.js";

export interface GenerateOptions {
  scope?: string;
  force?: boolean;
}

/**
 * Generate a package.json from a SKILL.md file in the given directory.
 *
 * @param skillDir - Directory containing SKILL.md
 * @param options - Generation options (scope, force overwrite)
 */
export async function generatePackageJson(
  skillDir: string,
  options: GenerateOptions = {}
): Promise<void> {
  const skillPath = join(skillDir, "SKILL.md");
  const packageJsonPath = join(skillDir, "package.json");

  if (!existsSync(skillPath)) {
    throw new Error(`SKILL.md not found in ${skillDir}`);
  }

  if (existsSync(packageJsonPath) && !options.force) {
    throw new Error(
      `package.json already exists in ${skillDir}. Use --force to overwrite.`
    );
  }

  const skillMeta = await parseSkillFile(skillPath);

  const packageName = options.scope
    ? `${options.scope}/${skillMeta.name}`
    : skillMeta.name;

  const packageJson = {
    name: packageName,
    version: "1.0.0",
    description: skillMeta.description,
    skill: "SKILL.md",
    dependencies: {},
  };

  writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2) + "\n");
}
