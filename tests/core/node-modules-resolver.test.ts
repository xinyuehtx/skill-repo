import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdirSync, writeFileSync, rmSync, symlinkSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  resolvePackageDir,
  readSkillPackageJson,
  discoverSkillDependencies,
} from "../../src/core/node-modules-resolver";

describe("node-modules-resolver", () => {
  let testDir: string;

  beforeEach(() => {
    const rawDir = join(tmpdir(), `node-modules-resolver-test-${Date.now()}`);
    mkdirSync(rawDir, { recursive: true });
    testDir = realpathSync(rawDir);
  });

  afterEach(() => {
    rmSync(testDir, { recursive: true, force: true });
  });

  describe("resolvePackageDir", () => {
    it("should resolve a flat node_modules package", () => {
      const packageDir = join(testDir, "node_modules", "my-skill");
      mkdirSync(packageDir, { recursive: true });
      writeFileSync(
        join(packageDir, "package.json"),
        JSON.stringify({ name: "my-skill", version: "1.0.0", skill: "SKILL.md" })
      );

      const resolved = resolvePackageDir("my-skill", testDir);
      expect(resolved).toBe(packageDir);
    });

    it("should resolve a scoped package", () => {
      const packageDir = join(testDir, "node_modules", "@skills", "brainstorming");
      mkdirSync(packageDir, { recursive: true });
      writeFileSync(
        join(packageDir, "package.json"),
        JSON.stringify({ name: "@skills/brainstorming", version: "1.0.0", skill: "SKILL.md" })
      );

      const resolved = resolvePackageDir("@skills/brainstorming", testDir);
      expect(resolved).toBe(packageDir);
    });

    it("should throw when package is not found", () => {
      expect(() =>
        resolvePackageDir("nonexistent-package", testDir)
      ).toThrow(/not found/i);
    });

    it("should resolve symlinked packages (pnpm style)", () => {
      const realDir = join(testDir, ".pnpm", "my-skill@1.0.0", "node_modules", "my-skill");
      mkdirSync(realDir, { recursive: true });
      writeFileSync(
        join(realDir, "package.json"),
        JSON.stringify({ name: "my-skill", version: "1.0.0", skill: "SKILL.md" })
      );

      const symlinkTarget = join(testDir, "node_modules", "my-skill");
      mkdirSync(join(testDir, "node_modules"), { recursive: true });
      symlinkSync(realDir, symlinkTarget);

      const resolved = resolvePackageDir("my-skill", testDir);
      expect(resolved).toBe(realDir);
    });
  });

  describe("readSkillPackageJson", () => {
    it("should read and return a valid skill package.json", () => {
      const packageDir = join(testDir, "my-skill");
      mkdirSync(packageDir, { recursive: true });
      writeFileSync(
        join(packageDir, "package.json"),
        JSON.stringify({
          name: "my-skill",
          version: "1.0.0",
          description: "A test skill",
          skill: "SKILL.md",
        })
      );

      const result = readSkillPackageJson(packageDir);
      expect(result.name).toBe("my-skill");
      expect(result.version).toBe("1.0.0");
      expect(result.skill).toBe("SKILL.md");
    });

    it("should throw when package.json is missing", () => {
      const emptyDir = join(testDir, "empty");
      mkdirSync(emptyDir, { recursive: true });

      expect(() => readSkillPackageJson(emptyDir)).toThrow(/not found/i);
    });

    it("should throw when skill field is missing", () => {
      const packageDir = join(testDir, "no-skill");
      mkdirSync(packageDir, { recursive: true });
      writeFileSync(
        join(packageDir, "package.json"),
        JSON.stringify({ name: "no-skill", version: "1.0.0" })
      );

      expect(() => readSkillPackageJson(packageDir)).toThrow(/skill/i);
    });
  });

  describe("discoverSkillDependencies", () => {
    it("should return only dependencies that have a skill field", () => {
      mkdirSync(join(testDir, "node_modules", "skill-pkg"), { recursive: true });
      writeFileSync(
        join(testDir, "node_modules", "skill-pkg", "package.json"),
        JSON.stringify({ name: "skill-pkg", version: "1.0.0", skill: "SKILL.md" })
      );

      mkdirSync(join(testDir, "node_modules", "regular-pkg"), { recursive: true });
      writeFileSync(
        join(testDir, "node_modules", "regular-pkg", "package.json"),
        JSON.stringify({ name: "regular-pkg", version: "2.0.0" })
      );

      writeFileSync(
        join(testDir, "package.json"),
        JSON.stringify({
          dependencies: {
            "skill-pkg": "^1.0.0",
            "regular-pkg": "^2.0.0",
          },
        })
      );

      const result = discoverSkillDependencies(testDir);
      expect(result).toEqual({ "skill-pkg": "^1.0.0" });
    });

    it("should return empty object when no dependencies exist", () => {
      writeFileSync(
        join(testDir, "package.json"),
        JSON.stringify({ name: "empty-project" })
      );

      const result = discoverSkillDependencies(testDir);
      expect(result).toEqual({});
    });

    it("should throw when package.json is missing", () => {
      expect(() => discoverSkillDependencies(testDir)).toThrow(/package\.json/i);
    });

    it("should skip dependencies not installed in node_modules", () => {
      writeFileSync(
        join(testDir, "package.json"),
        JSON.stringify({
          dependencies: {
            "not-installed": "^1.0.0",
          },
        })
      );

      const result = discoverSkillDependencies(testDir);
      expect(result).toEqual({});
    });
  });
});
