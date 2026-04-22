import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  resolveDependencies,
  detectCircularDependencies,
  type PackageSource,
} from "../../src/core/dependency-resolver";

/**
 * Helper to create a mock package source that resolves from an in-memory registry.
 */
function createMockSource(
  registry: Record<string, { version: string; skill: string; description?: string; dependencies?: Record<string, string> }>
): PackageSource {
  return {
    async resolve(packageName: string, _versionRange: string) {
      const entry = registry[packageName];
      if (!entry) {
        throw new Error(`Package not found: ${packageName}`);
      }
      return {
        packageName,
        version: entry.version,
        description: entry.description ?? "",
        skillEntry: entry.skill,
        resolvedDir: `/mock/node_modules/${packageName}`,
        dependencies: entry.dependencies ?? {},
      };
    },
  };
}

describe("dependency-resolver", () => {
  describe("resolveDependencies", () => {
    it("should resolve a flat dependency list (no transitive deps)", async () => {
      const source = createMockSource({
        "@skills/brainstorming": {
          version: "1.0.0",
          skill: "SKILL.md",
          description: "Brainstorming skill",
          dependencies: {},
        },
        "@skills/tdd": {
          version: "2.0.0",
          skill: "SKILL.md",
          description: "TDD skill",
          dependencies: {},
        },
      });

      const rootDeps = {
        "@skills/brainstorming": "^1.0.0",
        "@skills/tdd": "^2.0.0",
      };

      const tree = await resolveDependencies(rootDeps, source);
      expect(tree).toHaveLength(2);
      expect(tree[0].packageName).toBe("@skills/brainstorming");
      expect(tree[0].version).toBe("1.0.0");
      expect(tree[1].packageName).toBe("@skills/tdd");
      expect(tree[1].version).toBe("2.0.0");
    });

    it("should resolve transitive dependencies", async () => {
      const source = createMockSource({
        "@skills/brainstorming": {
          version: "1.0.0",
          skill: "SKILL.md",
          description: "Brainstorming",
          dependencies: { "@skills/using-superpowers": "^1.0.0" },
        },
        "@skills/using-superpowers": {
          version: "1.0.0",
          skill: "SKILL.md",
          description: "Superpowers",
          dependencies: {},
        },
      });

      const rootDeps = { "@skills/brainstorming": "^1.0.0" };
      const tree = await resolveDependencies(rootDeps, source);

      expect(tree).toHaveLength(1);
      expect(tree[0].packageName).toBe("@skills/brainstorming");
      expect(tree[0].dependencies).toHaveLength(1);
      expect(tree[0].dependencies[0].packageName).toBe(
        "@skills/using-superpowers"
      );
    });

    it("should handle deeply nested transitive dependencies", async () => {
      const source = createMockSource({
        "@skills/a": {
          version: "1.0.0",
          skill: "SKILL.md",
          dependencies: { "@skills/b": "^1.0.0" },
        },
        "@skills/b": {
          version: "1.0.0",
          skill: "SKILL.md",
          dependencies: { "@skills/c": "^1.0.0" },
        },
        "@skills/c": {
          version: "1.0.0",
          skill: "SKILL.md",
          dependencies: {},
        },
      });

      const tree = await resolveDependencies({ "@skills/a": "^1.0.0" }, source);

      expect(tree[0].dependencies[0].packageName).toBe("@skills/b");
      expect(tree[0].dependencies[0].dependencies[0].packageName).toBe(
        "@skills/c"
      );
    });

    it("should handle diamond dependencies (A->B, A->C, B->D, C->D)", async () => {
      const source = createMockSource({
        "@skills/a": {
          version: "1.0.0",
          skill: "SKILL.md",
          dependencies: {
            "@skills/b": "^1.0.0",
            "@skills/c": "^1.0.0",
          },
        },
        "@skills/b": {
          version: "1.0.0",
          skill: "SKILL.md",
          dependencies: { "@skills/d": "^1.0.0" },
        },
        "@skills/c": {
          version: "1.0.0",
          skill: "SKILL.md",
          dependencies: { "@skills/d": "^1.0.0" },
        },
        "@skills/d": {
          version: "1.0.0",
          skill: "SKILL.md",
          dependencies: {},
        },
      });

      const tree = await resolveDependencies({ "@skills/a": "^1.0.0" }, source);

      expect(tree[0].dependencies).toHaveLength(2);
      expect(tree[0].dependencies[0].dependencies[0].packageName).toBe(
        "@skills/d"
      );
      expect(tree[0].dependencies[1].dependencies[0].packageName).toBe(
        "@skills/d"
      );
    });

    it("should return empty array when no dependencies", async () => {
      const source = createMockSource({});
      const tree = await resolveDependencies({}, source);
      expect(tree).toEqual([]);
    });

    it("should throw when a dependency is not found", async () => {
      const source = createMockSource({});
      await expect(
        resolveDependencies({ "@skills/nonexistent": "^1.0.0" }, source)
      ).rejects.toThrow(/not found/i);
    });
  });

  describe("detectCircularDependencies", () => {
    it("should detect a direct circular dependency (A -> B -> A)", async () => {
      const source = createMockSource({
        "@skills/a": {
          version: "1.0.0",
          skill: "SKILL.md",
          dependencies: { "@skills/b": "^1.0.0" },
        },
        "@skills/b": {
          version: "1.0.0",
          skill: "SKILL.md",
          dependencies: { "@skills/a": "^1.0.0" },
        },
      });

      await expect(
        detectCircularDependencies({ "@skills/a": "^1.0.0" }, source)
      ).rejects.toThrow(/circular/i);
    });

    it("should detect an indirect circular dependency (A -> B -> C -> A)", async () => {
      const source = createMockSource({
        "@skills/a": {
          version: "1.0.0",
          skill: "SKILL.md",
          dependencies: { "@skills/b": "^1.0.0" },
        },
        "@skills/b": {
          version: "1.0.0",
          skill: "SKILL.md",
          dependencies: { "@skills/c": "^1.0.0" },
        },
        "@skills/c": {
          version: "1.0.0",
          skill: "SKILL.md",
          dependencies: { "@skills/a": "^1.0.0" },
        },
      });

      await expect(
        detectCircularDependencies({ "@skills/a": "^1.0.0" }, source)
      ).rejects.toThrow(/circular/i);
    });

    it("should not throw for valid DAG dependencies", async () => {
      const source = createMockSource({
        "@skills/a": {
          version: "1.0.0",
          skill: "SKILL.md",
          dependencies: { "@skills/b": "^1.0.0" },
        },
        "@skills/b": {
          version: "1.0.0",
          skill: "SKILL.md",
          dependencies: {},
        },
      });

      await expect(
        detectCircularDependencies({ "@skills/a": "^1.0.0" }, source)
      ).resolves.not.toThrow();
    });
  });
});
