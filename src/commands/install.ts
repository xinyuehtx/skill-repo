import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, resolve, relative } from "node:path";
import {
  resolveDependencies,
  detectCircularDependencies,
  type PackageSource,
  type ResolvedPackageInfo,
} from "../core/dependency-resolver.js";
import { computeSkillHash } from "../core/hash-generator.js";
import { rewriteSkillContent } from "../core/skill-rewriter.js";
import {
  writeToContentStore,
  linkTopLevelSkill,
  cleanStaleEntries,
} from "../core/content-store.js";
import {
  installToPlatform,
  installToAllPlatforms,
} from "../core/platform-installer.js";
import { parseSkillContent } from "../core/skill-parser.js";
import {
  buildStoreDirectoryName,
  type DependentSkillEntry,
  type PlatformId,
  type SkillPackageJson,
  type LockFile,
  type DependencyNode,
} from "../types/index.js";
import * as logger from "../utils/logger.js";

export interface InstallCommandOptions {
  platform?: string;
  output?: string;
}

/**
 * Create a PackageSource that resolves from node_modules.
 */
function createNodeModulesSource(projectRoot: string): PackageSource {
  return {
    async resolve(
      packageName: string,
      _versionRange: string
    ): Promise<ResolvedPackageInfo> {
      const packageDir = join(projectRoot, "node_modules", packageName);
      const packageJsonPath = join(packageDir, "package.json");

      if (!existsSync(packageJsonPath)) {
        throw new Error(
          `Package not found in node_modules: ${packageName}. Run 'npm install' or 'pnpm install' first.`
        );
      }

      const packageJson: SkillPackageJson = JSON.parse(
        readFileSync(packageJsonPath, "utf-8")
      );

      if (!packageJson.skill) {
        throw new Error(
          `Package ${packageName} does not have a 'skill' field in package.json`
        );
      }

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

interface ProcessedSkill {
  packageName: string;
  version: string;
  description: string;
  storeName: string;
  skillFileName: string;
  dependencies: ProcessedSkill[];
}

/**
 * Recursively process a dependency node: compute hash, rewrite content, store.
 */
async function processNode(
  node: DependencyNode,
  projectRoot: string,
  storeDir: string,
  processedCache: Map<string, ProcessedSkill>
): Promise<ProcessedSkill> {
  const cacheKey = `${node.packageName}@${node.version}`;
  if (processedCache.has(cacheKey)) {
    return processedCache.get(cacheKey)!;
  }

  const packageDir = join(projectRoot, "node_modules", node.packageName);
  const skillFileName = node.skillEntry;

  const processedDeps: ProcessedSkill[] = [];
  for (const childNode of node.dependencies) {
    const processed = await processNode(
      childNode,
      projectRoot,
      storeDir,
      processedCache
    );
    processedDeps.push(processed);
  }

  const contentHash = await computeSkillHash(packageDir, skillFileName);
  const storeName = buildStoreDirectoryName(
    node.packageName,
    node.version,
    contentHash
  );

  const dependentEntries: DependentSkillEntry[] = processedDeps.map((dep) => ({
    skillName: dep.packageName.replace(/^@[^/]+\//, ""),
    version: dep.version,
    description: dep.description,
    relativePath: `../${dep.storeName}/${dep.skillFileName}`,
  }));

  const originalContent = readFileSync(
    join(packageDir, skillFileName),
    "utf-8"
  );
  const rewrittenContent = rewriteSkillContent(originalContent, dependentEntries);

  writeToContentStore(storeDir, {
    storeName,
    content: rewrittenContent,
    skillFileName,
  });

  const skillMeta = parseSkillContent(originalContent);

  const result: ProcessedSkill = {
    packageName: node.packageName,
    version: node.version,
    description: skillMeta.description,
    storeName,
    skillFileName,
    dependencies: processedDeps,
  };

  processedCache.set(cacheKey, result);
  return result;
}

/**
 * Install command: Resolve dependency tree, build skill tree, install.
 */
export async function installCommand(
  options: InstallCommandOptions
): Promise<void> {
  const projectRoot = resolve(".");
  const outputDir = resolve(options.output ?? ".skills");
  const storeDir = join(outputDir, ".content-store");

  logger.heading("Installing skill tree");

  const packageJsonPath = join(projectRoot, "package.json");
  if (!existsSync(packageJsonPath)) {
    throw new Error("No package.json found in current directory");
  }

  const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf-8"));
  const rootDeps: Record<string, string> = packageJson.dependencies ?? {};

  const skillDeps: Record<string, string> = {};
  for (const [depName, depRange] of Object.entries(rootDeps)) {
    const depPackageJsonPath = join(
      projectRoot,
      "node_modules",
      depName,
      "package.json"
    );
    if (existsSync(depPackageJsonPath)) {
      const depPackageJson = JSON.parse(
        readFileSync(depPackageJsonPath, "utf-8")
      );
      if (depPackageJson.skill) {
        skillDeps[depName] = depRange;
      }
    }
  }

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

  mkdirSync(storeDir, { recursive: true });

  logger.info("Processing skills...");
  const processedCache = new Map<string, ProcessedSkill>();
  const topLevelProcessed: ProcessedSkill[] = [];

  for (const node of tree) {
    const processed = await processNode(
      node,
      projectRoot,
      storeDir,
      processedCache
    );
    topLevelProcessed.push(processed);
  }

  const activeStoreNames = new Set<string>();
  for (const processed of processedCache.values()) {
    activeStoreNames.add(processed.storeName);
  }
  cleanStaleEntries(storeDir, activeStoreNames);

  for (const processed of topLevelProcessed) {
    const skillName = processed.packageName.replace(/^@[^/]+\//, "");
    linkTopLevelSkill(outputDir, storeDir, {
      skillName,
      storeName: processed.storeName,
      skillFileName: processed.skillFileName,
    });
    logger.success(`${skillName}@${processed.version}`);
  }

  const lockFile: LockFile = {
    version: 1,
    installed: {},
  };
  for (const [key, processed] of processedCache.entries()) {
    lockFile.installed[key] = {
      hash: processed.storeName.split("-").pop() ?? "",
      storePath: `.content-store/${processed.storeName}`,
    };
  }
  writeFileSync(
    join(outputDir, ".lock.json"),
    JSON.stringify(lockFile, null, 2) + "\n"
  );

  if (options.platform) {
    const platform = options.platform as PlatformId;
    if (platform === "all") {
      logger.info("Installing to all detected platforms...");
      installToAllPlatforms(projectRoot, outputDir);
    } else {
      logger.info(`Installing to ${platform} platform...`);
      installToPlatform(projectRoot, outputDir, platform);
    }
  }

  logger.info(
    `\n  Installed ${topLevelProcessed.length} skills (${processedCache.size} total with deps)`
  );
}
