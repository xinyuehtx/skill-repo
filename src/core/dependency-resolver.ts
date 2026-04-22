/**
 * Interface for resolving a package from a source (npm registry, node_modules, local).
 */
export interface PackageSource {
  resolve(
    packageName: string,
    versionRange: string
  ): Promise<ResolvedPackageInfo>;
}

export interface ResolvedPackageInfo {
  packageName: string;
  version: string;
  description: string;
  skillEntry: string;
  resolvedDir: string;
  dependencies: Record<string, string>;
}

import type { DependencyNode } from "../types/index.js";

/**
 * Recursively resolve all dependencies starting from a root dependency map.
 * Returns a tree of DependencyNode objects.
 */
export async function resolveDependencies(
  rootDependencies: Record<string, string>,
  source: PackageSource
): Promise<DependencyNode[]> {
  const result: DependencyNode[] = [];

  for (const [packageName, versionRange] of Object.entries(rootDependencies)) {
    const node = await resolveNode(packageName, versionRange, source, new Set());
    result.push(node);
  }

  return result;
}

async function resolveNode(
  packageName: string,
  versionRange: string,
  source: PackageSource,
  visitedInPath: Set<string>
): Promise<DependencyNode> {
  const resolved = await source.resolve(packageName, versionRange);

  const childNodes: DependencyNode[] = [];
  for (const [depName, depRange] of Object.entries(resolved.dependencies)) {
    const childNode = await resolveNode(depName, depRange, source, visitedInPath);
    childNodes.push(childNode);
  }

  return {
    packageName: resolved.packageName,
    version: resolved.version,
    skillEntry: resolved.skillEntry,
    resolvedDir: resolved.resolvedDir,
    dependencies: childNodes,
  };
}

/**
 * Detect circular dependencies in the dependency graph.
 * Throws an error with the cycle path if a circular dependency is found.
 */
export async function detectCircularDependencies(
  rootDependencies: Record<string, string>,
  source: PackageSource
): Promise<void> {
  for (const [packageName, versionRange] of Object.entries(rootDependencies)) {
    await detectCycleFromNode(packageName, versionRange, source, []);
  }
}

async function detectCycleFromNode(
  packageName: string,
  versionRange: string,
  source: PackageSource,
  ancestorPath: string[]
): Promise<void> {
  if (ancestorPath.includes(packageName)) {
    const cyclePath = [...ancestorPath, packageName].join(" -> ");
    throw new Error(`Circular dependency detected: ${cyclePath}`);
  }

  const resolved = await source.resolve(packageName, versionRange);
  const newPath = [...ancestorPath, packageName];

  for (const [depName, depRange] of Object.entries(resolved.dependencies)) {
    await detectCycleFromNode(depName, depRange, source, newPath);
  }
}
