import { existsSync, readFileSync, realpathSync } from "node:fs";
import { join, dirname } from "node:path";
import { createRequire } from "node:module";
import type { SkillPackageJson } from "../types/index.js";

/**
 * Resolve the actual directory path of a package in node_modules.
 * Supports npm flat structure, pnpm symlinked structure, and nested node_modules.
 *
 * @param packageName - The npm package name (e.g. "@skills/brainstorming")
 * @param fromDir - The directory to start resolving from
 * @returns The absolute path to the package directory
 */
export function resolvePackageDir(
  packageName: string,
  fromDir: string
): string {
  const require = createRequire(join(fromDir, "_synthetic.cjs"));

  try {
    const packageJsonPath = require.resolve(`${packageName}/package.json`);
    return realpathSync(dirname(packageJsonPath));
  } catch {
    // Fallback: walk up node_modules hierarchy manually
    return resolveByWalking(packageName, fromDir);
  }
}

/**
 * Fallback resolver that walks up the directory tree looking for the package
 * in node_modules directories.
 */
function resolveByWalking(
  packageName: string,
  fromDir: string
): string {
  let currentDir = fromDir;

  while (true) {
    const candidate = join(currentDir, "node_modules", packageName);
    const candidatePackageJson = join(candidate, "package.json");

    if (existsSync(candidatePackageJson)) {
      return realpathSync(candidate);
    }

    const parentDir = dirname(currentDir);
    if (parentDir === currentDir) {
      break;
    }
    currentDir = parentDir;
  }

  throw new Error(
    `Package not found in node_modules: ${packageName}. Run 'npm install' or 'pnpm install' first.`
  );
}

/**
 * Read and parse a skill package's package.json from the given directory.
 *
 * @param packageDir - Absolute path to the package directory
 * @returns The parsed SkillPackageJson
 */
export function readSkillPackageJson(packageDir: string): SkillPackageJson {
  const packageJsonPath = join(packageDir, "package.json");

  if (!existsSync(packageJsonPath)) {
    throw new Error(`package.json not found in ${packageDir}`);
  }

  const packageJson: SkillPackageJson = JSON.parse(
    readFileSync(packageJsonPath, "utf-8")
  );

  if (!packageJson.skill) {
    throw new Error(
      `Package ${packageJson.name} does not have a 'skill' field in package.json`
    );
  }

  return packageJson;
}

/**
 * Scan a project's dependencies and return only those that contain a "skill" field
 * in their package.json.
 *
 * @param projectRoot - The project root directory (where package.json lives)
 * @returns A map of { packageName: versionRange } for skill packages only
 */
export function discoverSkillDependencies(
  projectRoot: string
): Record<string, string> {
  const packageJsonPath = join(projectRoot, "package.json");

  if (!existsSync(packageJsonPath)) {
    throw new Error("No package.json found in current directory");
  }

  const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf-8"));
  const allDependencies: Record<string, string> =
    packageJson.dependencies ?? {};

  const skillDependencies: Record<string, string> = {};

  for (const [depName, depRange] of Object.entries(allDependencies)) {
    try {
      const depDir = resolvePackageDir(depName, projectRoot);
      const depPackageJsonPath = join(depDir, "package.json");

      if (existsSync(depPackageJsonPath)) {
        const depPackageJson = JSON.parse(
          readFileSync(depPackageJsonPath, "utf-8")
        );
        if (depPackageJson.skill) {
          skillDependencies[depName] = depRange;
        }
      }
    } catch {
      // Package not installed yet — skip silently
    }
  }

  return skillDependencies;
}
