import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  computeContentHash,
  computeSkillHash,
} from "../../src/core/hash-generator";

describe("hash-generator", () => {
  let testDir: string;

  beforeEach(() => {
    testDir = join(tmpdir(), `hash-gen-test-${Date.now()}`);
    mkdirSync(testDir, { recursive: true });
  });

  afterEach(() => {
    rmSync(testDir, { recursive: true, force: true });
  });

  describe("computeContentHash", () => {
    it("should return an 8-char hex string for given content", () => {
      const hash = computeContentHash("hello world");
      expect(hash).toMatch(/^[0-9a-f]{8}$/);
    });

    it("should return the same hash for the same content", () => {
      const hash1 = computeContentHash("hello world");
      const hash2 = computeContentHash("hello world");
      expect(hash1).toBe(hash2);
    });

    it("should return different hashes for different content", () => {
      const hash1 = computeContentHash("hello world");
      const hash2 = computeContentHash("hello world!");
      expect(hash1).not.toBe(hash2);
    });
  });

  describe("computeSkillHash", () => {
    it("should compute hash from a single SKILL.md file", async () => {
      writeFileSync(join(testDir, "SKILL.md"), "# Test Skill\n");

      const hash = await computeSkillHash(testDir, "SKILL.md");
      expect(hash).toMatch(/^[0-9a-f]{8}$/);
    });

    it("should return different hash when SKILL.md content changes", async () => {
      writeFileSync(join(testDir, "SKILL.md"), "# Version 1\n");
      const hash1 = await computeSkillHash(testDir, "SKILL.md");

      writeFileSync(join(testDir, "SKILL.md"), "# Version 2\n");
      const hash2 = await computeSkillHash(testDir, "SKILL.md");

      expect(hash1).not.toBe(hash2);
    });

    it("should include referenced files in hash calculation", async () => {
      writeFileSync(join(testDir, "SKILL.md"), "# Skill\n");
      mkdirSync(join(testDir, "references"), { recursive: true });
      writeFileSync(
        join(testDir, "references", "guide.md"),
        "# Guide content\n"
      );

      const hash1 = await computeSkillHash(testDir, "SKILL.md");

      writeFileSync(
        join(testDir, "references", "guide.md"),
        "# Updated guide\n"
      );
      const hash2 = await computeSkillHash(testDir, "SKILL.md");

      expect(hash1).not.toBe(hash2);
    });

    it("should produce stable hash regardless of file read order", async () => {
      writeFileSync(join(testDir, "SKILL.md"), "# Skill\n");
      mkdirSync(join(testDir, "references"), { recursive: true });
      writeFileSync(join(testDir, "references", "a.md"), "aaa\n");
      writeFileSync(join(testDir, "references", "b.md"), "bbb\n");

      const hash1 = await computeSkillHash(testDir, "SKILL.md");
      const hash2 = await computeSkillHash(testDir, "SKILL.md");
      expect(hash1).toBe(hash2);
    });
  });
});
