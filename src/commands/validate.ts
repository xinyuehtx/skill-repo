import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseSkillFile } from "../core/skill-parser.js";
import type { SkillPackageJson } from "../types/index.js";
import * as logger from "../utils/logger.js";

const VALID_NAME_PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/**
 * Validate command: Check skill package format.
 */
export async function validateCommand(
  skillDir: string | undefined
): Promise<void> {
  const targetDir = resolve(skillDir ?? ".");
  const errors: string[] = [];

  logger.heading(`Validating skill in ${targetDir}`);

  const packageJsonPath = join(targetDir, "package.json");
  if (!existsSync(packageJsonPath)) {
    errors.push("package.json not found");
  }

  let packageJson: SkillPackageJson | undefined;
  if (existsSync(packageJsonPath)) {
    try {
      packageJson = JSON.parse(readFileSync(packageJsonPath, "utf-8"));
    } catch {
      errors.push("package.json is not valid JSON");
    }
  }

  if (packageJson) {
    if (!packageJson.skill) {
      errors.push('package.json missing "skill" field');
    }

    if (!packageJson.name) {
      errors.push('package.json missing "name" field');
    }

    if (!packageJson.version) {
      errors.push('package.json missing "version" field');
    }

    if (packageJson.skill) {
      const skillPath = join(targetDir, packageJson.skill);
      if (!existsSync(skillPath)) {
        errors.push(
          `Skill entry file not found: ${packageJson.skill}`
        );
      } else {
        try {
          const skillMeta = await parseSkillFile(skillPath);

          if (!VALID_NAME_PATTERN.test(skillMeta.name)) {
            errors.push(
              `SKILL.md name "${skillMeta.name}" does not match Agent Skills naming convention (lowercase, hyphens only)`
            );
          }

          const pkgNameWithoutScope = packageJson.name.replace(
            /^@[^/]+\//,
            ""
          );
          if (pkgNameWithoutScope !== skillMeta.name) {
            errors.push(
              `Name mismatch: package.json name "${pkgNameWithoutScope}" != SKILL.md name "${skillMeta.name}"`
            );
          }
        } catch (parseError) {
          const message =
            parseError instanceof Error
              ? parseError.message
              : String(parseError);
          errors.push(`SKILL.md parse error: ${message}`);
        }
      }
    }
  }

  if (errors.length > 0) {
    for (const errorMsg of errors) {
      logger.error(errorMsg);
    }
    throw new Error(`Validation failed with ${errors.length} error(s)`);
  }

  logger.success("Validation passed");
}
