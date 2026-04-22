import { readdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { generatePackageJson } from "../core/package-generator.js";
import * as logger from "../utils/logger.js";

export interface InitCommandOptions {
  all?: boolean;
  scope?: string;
}

/**
 * Init command: Generate package.json from SKILL.md frontmatter.
 */
export async function initCommand(
  skillDir: string | undefined,
  options: InitCommandOptions
): Promise<void> {
  if (options.all) {
    const rootDir = resolve(skillDir ?? ".");
    await initAllSkills(rootDir, options.scope);
    return;
  }

  const targetDir = resolve(skillDir ?? ".");
  logger.heading(`Initializing skill package in ${targetDir}`);

  await generatePackageJson(targetDir, {
    scope: options.scope,
    force: false,
  });

  logger.success(`Created package.json in ${targetDir}`);
}

async function initAllSkills(
  rootDir: string,
  scope?: string
): Promise<void> {
  logger.heading(`Batch initializing all skills under ${rootDir}`);

  const entries = readdirSync(rootDir, { withFileTypes: true });
  let count = 0;

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;

    const skillPath = join(rootDir, entry.name, "SKILL.md");
    if (!existsSync(skillPath)) continue;

    const skillDir = join(rootDir, entry.name);
    try {
      await generatePackageJson(skillDir, { scope, force: false });
      logger.success(`${entry.name}/package.json`);
      count++;
    } catch (generateError) {
      const message =
        generateError instanceof Error
          ? generateError.message
          : String(generateError);
      logger.warn(`${entry.name}: ${message}`);
    }
  }

  logger.info(`\n  Initialized ${count} skill packages.`);
}
