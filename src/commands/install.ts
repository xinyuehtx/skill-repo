import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  resolveDependencies,
  detectCircularDependencies,
  type PackageSource,
  type ResolvedPackageInfo,
} from "../core/dependency-resolver.js";
import { rewriteSkillContent } from "../core/skill-rewriter.js";
import {
  installToPlatform,
  installToAllPlatforms,
} from "../core/platform-installer.js";
import { parseSkillContent } from "../core/skill-parser.js";
import {
  resolvePackageDir,
  readSkillPackageJson,
  discoverSkillDependencies,
} from "../core/node-modules-resolver.js";
import {
  extractSkillName,
  type DependentSkillEntry,
  type PlatformId,
  type DependencyNode,
} from "../types/index.js";
import * as logger from "../utils/logger.js";

export interface InstallCommandOptions {
  platform?: string;
  output?: string;
}

/**
 * Create a PackageSource that resolves packages from node_modules
 * using the node-modules-resolver utilities.
 */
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

interface ProcessedSkill {
  packageName: string;
  version: string;
  description: string;
  skillName: string;
  skillFileName: string;
  dependencies: ProcessedSkill[];
}

/**
 * Recursively process a dependency node: read SKILL.md from node_modules,
 * rewrite with dependent skills table, write to output directory.
 */
function processNode(
  node: DependencyNode,
  outputDir: string,
  processedCache: Map<string, ProcessedSkill>
): ProcessedSkill {
  const cacheKey = `${node.packageName}@${node.version}`;
  if (processedCache.has(cacheKey)) {
    return processedCache.get(cacheKey)!;
  }

  const skillFileName = node.skillEntry;
  const skillName = extractSkillName(node.packageName);

  // Process child dependencies first (post-order)
  const processedDeps: ProcessedSkill[] = [];
  for (const childNode of node.dependencies) {
    const processed = processNode(childNode, outputDir, processedCache);
    processedDeps.push(processed);
  }

  // Build dependent skill entries with relative paths within the output directory
  const dependentEntries: DependentSkillEntry[] = processedDeps.map((dep) => ({
    skillName: dep.skillName,
    version: dep.version,
    description: dep.description,
    relativePath: `../${dep.skillName}/${dep.skillFileName}`,
  }));

  // Read original SKILL.md from node_modules
  const originalContent = readFileSync(
    join(node.resolvedDir, skillFileName),
    "utf-8"
  );
  const rewrittenContent = rewriteSkillContent(originalContent, dependentEntries);

  // Write rewritten content to output directory
  const skillOutputDir = join(outputDir, skillName);
  mkdirSync(skillOutputDir, { recursive: true });
  writeFileSync(join(skillOutputDir, skillFileName), rewrittenContent);

  const skillMeta = parseSkillContent(originalContent);

  const result: ProcessedSkill = {
    packageName: node.packageName,
    version: node.version,
    description: skillMeta.description,
    skillName,
    skillFileName,
    dependencies: processedDeps,
  };

  processedCache.set(cacheKey, result);
  return result;
}

/**
 * Remove skill directories in the output that are no longer in the active set.
 */
function cleanStaleSkillDirs(
  outputDir: string,
  activeSkillNames: Set<string>
): void {
  if (!existsSync(outputDir)) {
    return;
  }

  const entries = readdirSync(outputDir, { withFileTypes: true });

  for (const entry of entries) {
    if (
      entry.isDirectory() &&
      !entry.name.startsWith(".") &&
      !activeSkillNames.has(entry.name)
    ) {
      rmSync(join(outputDir, entry.name), { recursive: true, force: true });
    }
  }
}

/**
 * Install command: Resolve dependency tree from node_modules,
 * rewrite SKILL.md files, and build the skill module tree.
 */
export async function installCommand(
  options: InstallCommandOptions
): Promise<void> {
  const projectRoot = resolve(".");
  const outputDir = resolve(options.output ?? ".skills");

  logger.heading("Installing skill tree");

  const skillDeps = discoverSkillDependencies(projectRoot);

  if (Object.keys(skillDeps).length === 0) {
    logger.warn("No skill dependencies found in package.json");
    return;
  }

  logger.info(`Found ${Object.keys(skillDeps).length} skill dependencies`);

  const source = createNodeModulesSource(projectRoot);

  logger.info("Checking for circular dependencies...");
  await detectCircularDependencies(skillDeps, source);

  logger.info("Resolving dependency tree...");
  const tree = await resolveDependencies(skillDeps, source);

  mkdirSync(outputDir, { recursive: true });

  logger.info("Processing skills...");
  const processedCache = new Map<string, ProcessedSkill>();
  const topLevelProcessed: ProcessedSkill[] = [];

  for (const node of tree) {
    const processed = processNode(node, outputDir, processedCache);
    topLevelProcessed.push(processed);
  }

  // Clean up skill directories that are no longer needed
  const activeSkillNames = new Set<string>();
  for (const processed of processedCache.values()) {
    activeSkillNames.add(processed.skillName);
  }
  cleanStaleSkillDirs(outputDir, activeSkillNames);

  for (const processed of topLevelProcessed) {
    logger.success(`${processed.skillName}@${processed.version}`);
  }

  // Install to platform directories if requested
  const platform = options.platform as PlatformId | undefined;
  if (platform === "all") {
    installToAllPlatforms(projectRoot, outputDir);
    logger.info("Installed to all detected platform directories");
  } else if (platform) {
    installToPlatform(projectRoot, outputDir, platform);
    logger.info(`Installed to ${platform} platform directory`);
  }

  logger.success(
    `Installed ${processedCache.size} skills to ${outputDir}`
  );
}
