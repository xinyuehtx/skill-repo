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
 * A resolved skill package with its metadata and resolved directory.
 */
export interface ResolvedSkillPackage {
  packageName: string;
  version: string;
  description: string;
  skillEntryPath: string;
  resolvedDir: string;
  dependencies: ResolvedSkillPackage[];
}

/**
 * A node in the dependency tree.
 */
export interface DependencyNode {
  packageName: string;
  version: string;
  skillEntry: string;
  resolvedDir: string;
  dependencies: DependencyNode[];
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
  | "qoder"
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
  qoder: ".qoder/skills",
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
 * Extracts the skill name from a package name by removing the npm scope prefix.
 * e.g. "@skills/brainstorming" -> "brainstorming", "brainstorming" -> "brainstorming"
 */
export function extractSkillName(packageName: string): string {
  return packageName.replace(/^@[^/]+\//, "");
}
