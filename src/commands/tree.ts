import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  resolveDependencies,
  type PackageSource,
  type ResolvedPackageInfo,
} from "../core/dependency-resolver.js";
import type { DependencyNode, SkillPackageJson } from "../types/index.js";
import * as logger from "../utils/logger.js";

export interface TreeCommandOptions {
  json?: boolean;
}

function createNodeModulesSource(projectRoot: string): PackageSource {
  return {
    async resolve(
      packageName: string,
      _versionRange: string
    ): Promise<ResolvedPackageInfo> {
      const packageJsonPath = join(
        projectRoot,
        "node_modules",
        packageName,
        "package.json"
      );
      if (!existsSync(packageJsonPath)) {
        throw new Error(`Package not found: ${packageName}`);
      }
      const packageJson: SkillPackageJson = JSON.parse(
        readFileSync(packageJsonPath, "utf-8")
      );
      return {
        packageName: packageJson.name,
        version: packageJson.version,
        description: packageJson.description ?? "",
        skillEntry: packageJson.skill,
        dependencies: packageJson.dependencies ?? {},
      };
    },
  };
}

function printTree(
  nodes: DependencyNode[],
  depth: number,
  seenPackages: Set<string>
): void {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const isLast = i === nodes.length - 1;
    const label = `${node.packageName}@${node.version}`;
    const deduped = seenPackages.has(label);

    logger.tree(
      deduped ? `${label} (deduped)` : label,
      depth,
      isLast
    );

    if (!deduped) {
      seenPackages.add(label);
      printTree(node.dependencies, depth + 1, seenPackages);
    }
  }
}

function treeToJson(
  nodes: DependencyNode[]
): Array<{ name: string; version: string; dependencies: unknown[] }> {
  return nodes.map((node) => ({
    name: node.packageName,
    version: node.version,
    dependencies: treeToJson(node.dependencies),
  }));
}

/**
 * Tree command: Visualize skill dependency tree.
 */
export async function treeCommand(options: TreeCommandOptions): Promise<void> {
  const projectRoot = resolve(".");
  const packageJsonPath = join(projectRoot, "package.json");

  if (!existsSync(packageJsonPath)) {
    throw new Error("No package.json found in current directory");
  }

  const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf-8"));
  const rootDeps: Record<string, string> = packageJson.dependencies ?? {};

  const skillDeps: Record<string, string> = {};
  for (const [depName, depRange] of Object.entries(rootDeps)) {
    const depPkgPath = join(
      projectRoot,
      "node_modules",
      depName,
      "package.json"
    );
    if (existsSync(depPkgPath)) {
      const depPkg = JSON.parse(readFileSync(depPkgPath, "utf-8"));
      if (depPkg.skill) {
        skillDeps[depName] = depRange;
      }
    }
  }

  const source = createNodeModulesSource(projectRoot);
  const tree = await resolveDependencies(skillDeps, source);

  if (options.json) {
    console.log(JSON.stringify(treeToJson(tree), null, 2));
  } else {
    logger.heading("Skill dependency tree");
    printTree(tree, 0, new Set());
  }
}
