import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
  existsSync,
  statSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  installToPlatform,
  installToAllPlatforms,
} from "../../src/core/platform-installer";

describe("platform-installer", () => {
  let testDir: string;
  let skillsOutputDir: string;

  beforeEach(() => {
    testDir = join(tmpdir(), `platform-installer-test-${Date.now()}`);
    skillsOutputDir = join(testDir, ".skills");
    mkdirSync(skillsOutputDir, { recursive: true });

    const skillDir = join(skillsOutputDir, "brainstorming");
    mkdirSync(skillDir, { recursive: true });
    writeFileSync(join(skillDir, "SKILL.md"), "# Brainstorming\n");
  });

  afterEach(() => {
    rmSync(testDir, { recursive: true, force: true });
  });

  describe("installToPlatform", () => {
    it("should hard-link skill to claude platform directory", () => {
      installToPlatform(testDir, skillsOutputDir, "claude");

      const platformPath = join(
        testDir,
        ".claude",
        "skills",
        "brainstorming",
        "SKILL.md"
      );
      expect(existsSync(platformPath)).toBe(true);
      expect(readFileSync(platformPath, "utf-8")).toBe("# Brainstorming\n");

      const sourceStat = statSync(
        join(skillsOutputDir, "brainstorming", "SKILL.md")
      );
      const platformStat = statSync(platformPath);
      expect(platformStat.ino).toBe(sourceStat.ino);
    });

    it("should hard-link skill to cursor platform directory", () => {
      installToPlatform(testDir, skillsOutputDir, "cursor");

      const platformPath = join(
        testDir,
        ".cursor",
        "skills",
        "brainstorming",
        "SKILL.md"
      );
      expect(existsSync(platformPath)).toBe(true);
    });

    it("should hard-link skill to agents platform directory", () => {
      installToPlatform(testDir, skillsOutputDir, "agents");

      const platformPath = join(
        testDir,
        ".agents",
        "skills",
        "brainstorming",
        "SKILL.md"
      );
      expect(existsSync(platformPath)).toBe(true);
    });

    it("should overwrite existing platform skill directory", () => {
      const existingDir = join(
        testDir,
        ".claude",
        "skills",
        "brainstorming"
      );
      mkdirSync(existingDir, { recursive: true });
      writeFileSync(join(existingDir, "SKILL.md"), "old content");

      installToPlatform(testDir, skillsOutputDir, "claude");

      const content = readFileSync(
        join(existingDir, "SKILL.md"),
        "utf-8"
      );
      expect(content).toBe("# Brainstorming\n");
    });
  });

  describe("installToAllPlatforms", () => {
    it("should install to platforms whose parent directories exist", () => {
      mkdirSync(join(testDir, ".claude"), { recursive: true });
      mkdirSync(join(testDir, ".cursor"), { recursive: true });

      installToAllPlatforms(testDir, skillsOutputDir);

      expect(
        existsSync(
          join(testDir, ".claude", "skills", "brainstorming", "SKILL.md")
        )
      ).toBe(true);
      expect(
        existsSync(
          join(testDir, ".cursor", "skills", "brainstorming", "SKILL.md")
        )
      ).toBe(true);
      expect(
        existsSync(
          join(testDir, ".gemini", "skills", "brainstorming", "SKILL.md")
        )
      ).toBe(false);
    });

    it("should skip platforms whose parent directories do not exist", () => {
      installToAllPlatforms(testDir, skillsOutputDir);

      expect(
        existsSync(join(testDir, ".claude", "skills"))
      ).toBe(false);
      expect(
        existsSync(join(testDir, ".agents", "skills"))
      ).toBe(false);
    });
  });
});
