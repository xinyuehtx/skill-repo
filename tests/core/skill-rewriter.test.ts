import { describe, it, expect } from "vitest";
import {
  rewriteSkillContent,
  buildDependentSkillsSection,
} from "../../src/core/skill-rewriter";
import type { DependentSkillEntry } from "../../src/types/index";

describe("skill-rewriter", () => {
  const sampleDeps: DependentSkillEntry[] = [
    {
      skillName: "using-superpowers",
      version: "1.0.0",
      description: "Use when starting any conversation",
      relativePath: "../skills-using-superpowers@1.0.0-abcd1234/SKILL.md",
    },
    {
      skillName: "test-driven-development",
      version: "2.0.0",
      description: "Use when implementing any feature or bugfix",
      relativePath: "../skills-tdd@2.0.0-ef567890/SKILL.md",
    },
  ];

  describe("buildDependentSkillsSection", () => {
    it("should build a markdown table with dependency info", () => {
      const section = buildDependentSkillsSection(sampleDeps);

      expect(section).toContain("## Dependent Skills");
      expect(section).toContain("| using-superpowers |");
      expect(section).toContain("| test-driven-development |");
      expect(section).toContain("1.0.0");
      expect(section).toContain("2.0.0");
      expect(section).toContain(
        "../skills-using-superpowers@1.0.0-abcd1234/SKILL.md"
      );
    });

    it("should return empty string when no dependencies", () => {
      const section = buildDependentSkillsSection([]);
      expect(section).toBe("");
    });
  });

  describe("rewriteSkillContent", () => {
    it("should append dependent skills section to end of SKILL.md", () => {
      const original = `---
name: brainstorming
description: "Explores user intent"
---

# Brainstorming

Some content here.
`;
      const result = rewriteSkillContent(original, sampleDeps);

      expect(result).toContain("# Brainstorming");
      expect(result).toContain("## Dependent Skills");
      expect(result).toContain("| using-superpowers |");
    });

    it("should replace existing Dependent Skills section (idempotent)", () => {
      const withExisting = `---
name: brainstorming
description: "Explores user intent"
---

# Brainstorming

Some content here.

## Dependent Skills

The following skills are available as dependencies. Invoke them when referenced or needed:

| Skill | Version | Description | Path |
|-------|---------|-------------|------|
| old-skill | 0.1.0 | Old description | ../old/SKILL.md |
`;
      const result = rewriteSkillContent(withExisting, sampleDeps);

      expect(result).not.toContain("old-skill");
      expect(result).toContain("| using-superpowers |");
      expect(result).toContain("| test-driven-development |");

      const dependentCount = (
        result.match(/## Dependent Skills/g) || []
      ).length;
      expect(dependentCount).toBe(1);
    });

    it("should return original content unchanged when no dependencies", () => {
      const original = `---
name: simple
description: "A simple skill"
---

# Simple Skill
`;
      const result = rewriteSkillContent(original, []);
      expect(result).toBe(original);
    });

    it("should handle SKILL.md with no trailing newline", () => {
      const original = `---
name: test
description: "Test"
---

# Test`;
      const result = rewriteSkillContent(original, sampleDeps);

      expect(result).toContain("## Dependent Skills");
    });
  });
});
