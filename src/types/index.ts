/**
 * Parsed frontmatter from a SKILL.md file.
 */
export interface SkillMeta {
  name: string;
  description: string;
  [key: string]: unknown;
}

/**
 * The custom "skill" field and related info from a package.json.
 */
export interface SkillPackageJson {
  name: string;
  version: string;
  description?: string;
  skill: string;
  dependencies?: Record<string, string>;
  [key: string]: unknown;
}

/**
 * A resolved skill package with its metadata and content hash.
 */
export interface ResolvedSkillPackage {
  packageName: string;
  version: string;
  description: string;
  skillEntryPath: string;
  contentHash: string;
  storeName: string;
  dependencies: ResolvedSkillPackage[];
}

/**
 * A node in the dependency tree.
 */
export interface DependencyNode {
  packageName: string;
  version: string;
  skillEntry: string;
  dependencies: DependencyNode[];
}

/**
 * An entry in the content-addressable store.
 */
export interface ContentStoreEntry {
  storeName: string;
  storePath: string;
  packageName: string;
  version: string;
  contentHash: string;
}

/**
 * Lock file structure for incremental installs.
 */
export interface LockFile {
  version: number;
  installed: Record<
    string,
    {
      hash: string;
      storePath: string;
    }
  >;
}

/**
 * A row in the "Dependent Skills" table appended to SKILL.md.
 */
export interface DependentSkillEntry {
  skillName: string;
  version: string;
  description: string;
  relativePath: string;
}

/**
 * Supported platform identifiers for skill installation.
 */
export type PlatformId =
  | "claude"
  | "cursor"
  | "gemini"
  | "codex"
  | "agents"
  | "all";

/**
 * Map of platform identifiers to their skill directory paths (relative to project root).
 */
export const PLATFORM_SKILL_DIRS: Record<Exclude<PlatformId, "all">, string> = {
  claude: ".claude/skills",
  cursor: ".cursor/skills",
  gemini: ".gemini/skills",
  codex: ".codex/skills",
  agents: ".agents/skills",
};

/**
 * Options for the init command.
 */
export interface InitOptions {
  all?: boolean;
  scope?: string;
}

/**
 * Options for the install command.
 */
export interface InstallOptions {
  platform?: PlatformId;
  output?: string;
}

/**
 * Options for the publish command.
 */
export interface PublishOptions {
  dryRun?: boolean;
  tag?: string;
}

/**
 * Converts a scoped npm package name to a content-store safe directory name.
 * e.g. "@skills/brainstorming" -> "skills-brainstorming"
 */
export function packageNameToStoreName(packageName: string): string {
  return packageName.replace(/^@/, "").replace(/\//g, "-");
}

/**
 * Builds the content-store directory name for a skill.
 * e.g. "skills-brainstorming@1.0.0-a1b2c3d4"
 */
export function buildStoreDirectoryName(
  packageName: string,
  version: string,
  hashPrefix: string
): string {
  const safeName = packageNameToStoreName(packageName);
  return `${safeName}@${version}-${hashPrefix}`;
}
