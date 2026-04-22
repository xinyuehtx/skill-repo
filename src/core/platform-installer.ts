import {
  existsSync,
  mkdirSync,
  rmSync,
  readdirSync,
  linkSync,
} from "node:fs";
import { join } from "node:path";
import { PLATFORM_SKILL_DIRS, type PlatformId } from "../types/index.js";

/**
 * Install skills from the output directory to a specific platform's skill directory.
 * Creates hard links from platform dir to the output dir.
 *
 * @param projectRoot - Root directory of the project
 * @param skillsOutputDir - The .skills/ output directory
 * @param platform - Target platform identifier
 */
export function installToPlatform(
  projectRoot: string,
  skillsOutputDir: string,
  platform: Exclude<PlatformId, "all">
): void {
  const platformRelDir = PLATFORM_SKILL_DIRS[platform];
  const platformDir = join(projectRoot, platformRelDir);

  mkdirSync(platformDir, { recursive: true });

  const skillDirs = readdirSync(skillsOutputDir, { withFileTypes: true })
    .filter(
      (entry) => entry.isDirectory() && !entry.name.startsWith(".")
    );

  for (const skillDir of skillDirs) {
    const sourceDir = join(skillsOutputDir, skillDir.name);
    const targetDir = join(platformDir, skillDir.name);

    if (existsSync(targetDir)) {
      rmSync(targetDir, { recursive: true, force: true });
    }
    mkdirSync(targetDir, { recursive: true });

    const files = readdirSync(sourceDir, { withFileTypes: true }).filter(
      (entry) => entry.isFile()
    );

    for (const file of files) {
      linkSync(join(sourceDir, file.name), join(targetDir, file.name));
    }
  }
}

/**
 * Install skills to all platform directories whose parent directories already exist.
 * Uses the "parent-directory gate" pattern: only installs to platforms where
 * the parent config directory (e.g. .claude/) already exists.
 *
 * @param projectRoot - Root directory of the project
 * @param skillsOutputDir - The .skills/ output directory
 */
export function installToAllPlatforms(
  projectRoot: string,
  skillsOutputDir: string
): void {
  const platforms = Object.keys(PLATFORM_SKILL_DIRS) as Array<
    Exclude<PlatformId, "all">
  >;

  for (const platform of platforms) {
    const parentDir = join(
      projectRoot,
      PLATFORM_SKILL_DIRS[platform].split("/")[0]
    );

    if (existsSync(parentDir)) {
      installToPlatform(projectRoot, skillsOutputDir, platform);
    }
  }
}
