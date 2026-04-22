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
  writeToContentStore,
  linkTopLevelSkill,
  cleanStaleEntries,
} from "../../src/core/content-store";

describe("content-store", () => {
  let testDir: string;
  let storeDir: string;
  let outputDir: string;

  beforeEach(() => {
    testDir = join(tmpdir(), `content-store-test-${Date.now()}`);
    storeDir = join(testDir, ".skills", ".content-store");
    outputDir = join(testDir, ".skills");
    mkdirSync(storeDir, { recursive: true });
  });

  afterEach(() => {
    rmSync(testDir, { recursive: true, force: true });
  });

  describe("writeToContentStore", () => {
    it("should create store directory with name@version-hash format", () => {
      const rewrittenContent = "# Brainstorming\n\n## Dependent Skills\n...";

      writeToContentStore(storeDir, {
        storeName: "skills-brainstorming@1.0.0-a1b2c3d4",
        content: rewrittenContent,
        skillFileName: "SKILL.md",
      });

      const storePath = join(
        storeDir,
        "skills-brainstorming@1.0.0-a1b2c3d4",
        "SKILL.md"
      );
      expect(existsSync(storePath)).toBe(true);
      expect(readFileSync(storePath, "utf-8")).toBe(rewrittenContent);
    });

    it("should skip writing when store directory already exists (dedup)", () => {
      const storeName = "skills-tdd@2.0.0-ef567890";
      const content = "# TDD\n";

      writeToContentStore(storeDir, {
        storeName,
        content,
        skillFileName: "SKILL.md",
      });

      writeToContentStore(storeDir, {
        storeName,
        content: "# MODIFIED\n",
        skillFileName: "SKILL.md",
      });

      const stored = readFileSync(
        join(storeDir, storeName, "SKILL.md"),
        "utf-8"
      );
      expect(stored).toBe(content);
    });
  });

  describe("linkTopLevelSkill", () => {
    it("should create a hard link from output dir to content store", () => {
      const storeName = "skills-brainstorming@1.0.0-a1b2c3d4";
      const content = "# Brainstorming\n";

      writeToContentStore(storeDir, {
        storeName,
        content,
        skillFileName: "SKILL.md",
      });

      linkTopLevelSkill(outputDir, storeDir, {
        skillName: "brainstorming",
        storeName,
        skillFileName: "SKILL.md",
      });

      const linkPath = join(outputDir, "brainstorming", "SKILL.md");
      expect(existsSync(linkPath)).toBe(true);
      expect(readFileSync(linkPath, "utf-8")).toBe(content);

      const storeStat = statSync(
        join(storeDir, storeName, "SKILL.md")
      );
      const linkStat = statSync(linkPath);
      expect(linkStat.ino).toBe(storeStat.ino);
    });

    it("should overwrite existing link directory", () => {
      const storeName = "skills-brainstorming@1.0.0-a1b2c3d4";
      const content = "# Brainstorming v1\n";

      writeToContentStore(storeDir, {
        storeName,
        content,
        skillFileName: "SKILL.md",
      });

      const existingDir = join(outputDir, "brainstorming");
      mkdirSync(existingDir, { recursive: true });
      writeFileSync(join(existingDir, "SKILL.md"), "old content");

      linkTopLevelSkill(outputDir, storeDir, {
        skillName: "brainstorming",
        storeName,
        skillFileName: "SKILL.md",
      });

      const linked = readFileSync(
        join(outputDir, "brainstorming", "SKILL.md"),
        "utf-8"
      );
      expect(linked).toBe(content);
    });
  });

  describe("cleanStaleEntries", () => {
    it("should remove store entries not in the active set", () => {
      const activeStoreName = "skills-brainstorming@1.0.0-a1b2c3d4";
      const staleStoreName = "skills-brainstorming@0.9.0-old12345";

      writeToContentStore(storeDir, {
        storeName: activeStoreName,
        content: "# Active\n",
        skillFileName: "SKILL.md",
      });
      writeToContentStore(storeDir, {
        storeName: staleStoreName,
        content: "# Stale\n",
        skillFileName: "SKILL.md",
      });

      cleanStaleEntries(storeDir, new Set([activeStoreName]));

      expect(existsSync(join(storeDir, activeStoreName))).toBe(true);
      expect(existsSync(join(storeDir, staleStoreName))).toBe(false);
    });
  });
});
