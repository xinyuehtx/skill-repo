import { resolve } from "node:path";
import {
  resolveDependencies,
  type PackageSource,
  type ResolvedPackageInfo,
} from "../core/dependency-resolver.js";
import {
  resolvePackageDir,
  readSkillPackageJson,
  discoverSkillDependencies,
} from "../core/node-modules-resolver.js";
import type { DependencyNode } from "../types/index.js";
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
      const packageDir = resolvePackageDir(packageName, projectRoot);
      const packageJson = readSkillPackageJson(packageDir);

      return {
        packageName: packageJson.name,
        version: packageJson.version,
        description: packageJson.description ?? "",
        skillEntry: packageJson.skill,
        resolvedDir: packageDir,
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

  const skillDeps = discoverSkillDependencies(projectRoot);

  const source = createNodeModulesSource(projectRoot);
  const tree = await resolveDependencies(skillDeps, source);

  if (options.json) {
    console.log(JSON.stringify(treeToJson(tree), null, 2));
  } else {
    logger.heading("Skill dependency tree");
    printTree(tree, 0, new Set());
  }
}
