import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { execSync } from "node:child_process";
import { parseSkillFile } from "../core/skill-parser.js";
import type { SkillPackageJson } from "../types/index.js";
import * as logger from "../utils/logger.js";

export interface PublishCommandOptions {
  dryRun?: boolean;
  tag?: string;
}

/**
 * Publish command: Publish a skill package to npm registry.
 */
export async function publishCommand(
  skillDir: string | undefined,
  options: PublishCommandOptions
): Promise<void> {
  const targetDir = resolve(skillDir ?? ".");
  const packageJsonPath = join(targetDir, "package.json");

  logger.heading(`Publishing skill from ${targetDir}`);

  if (!existsSync(packageJsonPath)) {
    throw new Error(`No package.json found in ${targetDir}. Run 'skillmodule init' first.`);
  }

  const packageJson: SkillPackageJson = JSON.parse(
    readFileSync(packageJsonPath, "utf-8")
  );

  if (!packageJson.skill) {
    throw new Error(
      `package.json in ${targetDir} does not have a 'skill' field`
    );
  }

  const skillPath = join(targetDir, packageJson.skill);
  if (!existsSync(skillPath)) {
    throw new Error(
      `Skill entry file not found: ${packageJson.skill} (resolved to ${skillPath})`
    );
  }

  await parseSkillFile(skillPath);
  logger.success(`Validated ${packageJson.name}@${packageJson.version}`);

  const npmArgs = ["publish"];
  if (options.dryRun) {
    npmArgs.push("--dry-run");
  }
  if (options.tag) {
    npmArgs.push("--tag", options.tag);
  }

  const command = `npm ${npmArgs.join(" ")}`;
  logger.info(`Running: ${command}`);

  try {
    execSync(command, {
      cwd: targetDir,
      stdio: "inherit",
    });
    logger.success(`Published ${packageJson.name}@${packageJson.version}`);
  } catch {
    throw new Error(`Failed to publish ${packageJson.name}`);
  }
}
