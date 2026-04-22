import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { parseSkillFile, parseSkillContent } from "../../src/core/skill-parser";

describe("skill-parser", () => {
  let testDir: string;

  beforeEach(() => {
    testDir = join(tmpdir(), `skill-parser-test-${Date.now()}`);
    mkdirSync(testDir, { recursive: true });
  });

  afterEach(() => {
    rmSync(testDir, { recursive: true, force: true });
  });

  describe("parseSkillContent", () => {
    it("should parse valid SKILL.md frontmatter with name and description", () => {
      const content = `---
name: brainstorming
description: "Explores user intent, requirements and design before implementation."
---

# Brainstorming Ideas Into Designs

Help turn ideas into fully formed designs.
`;
      const result = parseSkillContent(content);
      expect(result.name).toBe("brainstorming");
      expect(result.description).toBe(
        "Explores user intent, requirements and design before implementation."
      );
    });

    it("should parse frontmatter with additional metadata fields", () => {
      const content = `---
name: pdf-processing
description: Extract PDF text, fill forms, merge files.
license: Apache-2.0
metadata:
  author: example-org
  version: "1.0"
---

# PDF Processing
`;
      const result = parseSkillContent(content);
      expect(result.name).toBe("pdf-processing");
      expect(result.description).toBe(
        "Extract PDF text, fill forms, merge files."
      );
      expect(result.license).toBe("Apache-2.0");
    });

    it("should throw when frontmatter is missing", () => {
      const content = `# Just a markdown file

No frontmatter here.
`;
      expect(() => parseSkillContent(content)).toThrow(
        /missing required field.*name/i
      );
    });

    it("should throw when name field is missing", () => {
      const content = `---
description: "Some description"
---

# Content
`;
      expect(() => parseSkillContent(content)).toThrow(
        /missing required field.*name/i
      );
    });

    it("should throw when description field is missing", () => {
      const content = `---
name: my-skill
---

# Content
`;
      expect(() => parseSkillContent(content)).toThrow(
        /missing required field.*description/i
      );
    });

    it("should return the markdown body content", () => {
      const content = `---
name: test-skill
description: A test skill
---

# Test Skill

Some body content here.
`;
      const result = parseSkillContent(content);
      expect(result.name).toBe("test-skill");
    });
  });

  describe("parseSkillFile", () => {
    it("should parse a SKILL.md file from disk", async () => {
      const skillContent = `---
name: test-driven-development
description: Use when implementing any feature or bugfix
---

# TDD

Write the test first.
`;
      writeFileSync(join(testDir, "SKILL.md"), skillContent);

      const result = await parseSkillFile(join(testDir, "SKILL.md"));
      expect(result.name).toBe("test-driven-development");
      expect(result.description).toBe(
        "Use when implementing any feature or bugfix"
      );
    });

    it("should throw when file does not exist", async () => {
      await expect(
        parseSkillFile(join(testDir, "nonexistent.md"))
      ).rejects.toThrow();
    });
  });
});
