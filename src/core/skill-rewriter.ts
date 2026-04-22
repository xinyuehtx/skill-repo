import type { DependentSkillEntry } from "../types/index.js";

const DEPENDENT_SKILLS_HEADER = "## Dependent Skills";

/**
 * Build the "Dependent Skills" markdown section from dependency entries.
 * Returns empty string if there are no dependencies.
 */
export function buildDependentSkillsSection(
  dependencies: DependentSkillEntry[]
): string {
  if (dependencies.length === 0) {
    return "";
  }

  const lines = [
    DEPENDENT_SKILLS_HEADER,
    "",
    "The following skills are available as dependencies. Invoke them when referenced or needed:",
    "",
    "| Skill | Version | Description | Path |",
    "|-------|---------|-------------|------|",
  ];

  for (const dep of dependencies) {
    lines.push(
      `| ${dep.skillName} | ${dep.version} | ${dep.description} | ${dep.relativePath} |`
    );
  }

  lines.push("");

  return lines.join("\n");
}

/**
 * Rewrite SKILL.md content by appending or replacing the "Dependent Skills" section.
 *
 * - If no dependencies, return original content unchanged.
 * - If existing "## Dependent Skills" section exists, replace it entirely.
 * - Otherwise, append the section at the end.
 */
export function rewriteSkillContent(
  originalContent: string,
  dependencies: DependentSkillEntry[]
): string {
  if (dependencies.length === 0) {
    return originalContent;
  }

  const section = buildDependentSkillsSection(dependencies);
  const headerPattern = new RegExp(
    `\\n?${escapeRegExp(DEPENDENT_SKILLS_HEADER)}[\\s\\S]*$`
  );

  if (headerPattern.test(originalContent)) {
    return originalContent.replace(headerPattern, "\n" + section);
  }

  const trimmed = originalContent.trimEnd();
  return trimmed + "\n\n" + section;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
