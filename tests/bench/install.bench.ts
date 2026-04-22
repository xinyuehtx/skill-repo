import { bench, describe } from "vitest";
import { mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { computeSkillHash } from "../../src/core/hash-generator";
import { rewriteSkillContent } from "../../src/core/skill-rewriter";
import {
  writeToContentStore,
  linkTopLevelSkill,
  cleanStaleEntries,
} from "../../src/core/content-store";
import {
  resolveDependencies,
  type PackageSource,
} from "../../src/core/dependency-resolver";
import { buildStoreDirectoryName } from "../../src/types/index";
import type { DependentSkillEntry } from "../../src/types/index";

function generateSkillContent(name: string, index: number): string {
  return `---
name: ${name}
description: "Skill ${name} - auto-generated for benchmark (${index})"
---

# ${name}

This is an auto-generated skill for benchmarking purposes.

## Instructions

Follow the standard workflow for ${name}.
`;
}

function createBenchSkillDir(
  baseDir: string,
  name: string,
  index: number,
  deps: Record<string, string> = {}
): string {
  const skillDir = join(baseDir, name);
  mkdirSync(skillDir, { recursive: true });
  writeFileSync(join(skillDir, "SKILL.md"), generateSkillContent(name, index));
  writeFileSync(
    join(skillDir, "package.json"),
    JSON.stringify(
      {
        name: `@bench/${name}`,
        version: "1.0.0",
        description: `Benchmark skill ${name}`,
        skill: "SKILL.md",
        dependencies: deps,
      },
      null,
      2
    )
  );
  return skillDir;
}

function createMockSourceFromDirs(
  baseDir: string,
  skillNames: string[]
): PackageSource {
  const registry: Record<string, { version: string; skill: string; description: string; dependencies: Record<string, string> }> = {};
  for (const name of skillNames) {
    const pkgJson = JSON.parse(
      require("node:fs").readFileSync(
        join(baseDir, name, "package.json"),
        "utf-8"
      )
    );
    registry[`@bench/${name}`] = {
      version: pkgJson.version,
      skill: pkgJson.skill,
      description: pkgJson.description,
      dependencies: pkgJson.dependencies ?? {},
    };
  }

  return {
    async resolve(packageName: string, _versionRange: string) {
      const entry = registry[packageName];
      if (!entry) throw new Error(`Not found: ${packageName}`);
      return {
        packageName,
        version: entry.version,
        description: entry.description,
        skillEntry: entry.skill,
        dependencies: entry.dependencies,
      };
    },
  };
}

describe("install benchmark", () => {
  let benchDir: string;

  function setup(skillCount: number): {
    skillNames: string[];
    source: PackageSource;
    rootDeps: Record<string, string>;
  } {
    benchDir = join(tmpdir(), `bench-install-${Date.now()}-${skillCount}`);
    mkdirSync(benchDir, { recursive: true });

    const skillNames: string[] = [];
    const baseName = "base-skill";
    createBenchSkillDir(benchDir, baseName, 0);
    skillNames.push(baseName);

    for (let i = 1; i < skillCount; i++) {
      const name = `skill-${String(i).padStart(3, "0")}`;
      createBenchSkillDir(benchDir, name, i, {
        [`@bench/${baseName}`]: "^1.0.0",
      });
      skillNames.push(name);
    }

    const source = createMockSourceFromDirs(benchDir, skillNames);
    const rootDeps: Record<string, string> = {};
    for (const name of skillNames) {
      rootDeps[`@bench/${name}`] = "^1.0.0";
    }

    return { skillNames, source, rootDeps };
  }

  function teardown(): void {
    if (benchDir && existsSync(benchDir)) {
      rmSync(benchDir, { recursive: true, force: true });
    }
  }

  bench(
    "resolve 10 skills dependency tree",
    async () => {
      const { source, rootDeps } = setup(10);
      await resolveDependencies(rootDeps, source);
      teardown();
    },
    { iterations: 20, warmupIterations: 3 }
  );

  bench(
    "resolve 50 skills dependency tree",
    async () => {
      const { source, rootDeps } = setup(50);
      await resolveDependencies(rootDeps, source);
      teardown();
    },
    { iterations: 10, warmupIterations: 2 }
  );

  bench(
    "full install pipeline: 10 skills (hash + rewrite + store + link)",
    async () => {
      const { skillNames, source, rootDeps } = setup(10);
      const outputDir = join(benchDir, ".skills");
      const storeDir = join(outputDir, ".content-store");
      mkdirSync(storeDir, { recursive: true });

      const tree = await resolveDependencies(rootDeps, source);

      for (const node of tree) {
        const skillDir = join(benchDir, node.packageName.replace("@bench/", ""));
        const hash = await computeSkillHash(skillDir, "SKILL.md");
        const storeName = buildStoreDirectoryName(node.packageName, node.version, hash);

        const depEntries: DependentSkillEntry[] = node.dependencies.map((d) => ({
          skillName: d.packageName.replace("@bench/", ""),
          version: d.version,
          description: "",
          relativePath: `../${d.packageName.replace("@bench/", "")}@${d.version}/SKILL.md`,
        }));

        const original = require("node:fs").readFileSync(join(skillDir, "SKILL.md"), "utf-8");
        const rewritten = rewriteSkillContent(original, depEntries);

        writeToContentStore(storeDir, { storeName, content: rewritten, skillFileName: "SKILL.md" });
        linkTopLevelSkill(outputDir, storeDir, {
          skillName: node.packageName.replace("@bench/", ""),
          storeName,
          skillFileName: "SKILL.md",
        });
      }

      teardown();
    },
    { iterations: 10, warmupIterations: 2 }
  );

  bench(
    "full install pipeline: 50 skills",
    async () => {
      const { skillNames, source, rootDeps } = setup(50);
      const outputDir = join(benchDir, ".skills");
      const storeDir = join(outputDir, ".content-store");
      mkdirSync(storeDir, { recursive: true });

      const tree = await resolveDependencies(rootDeps, source);

      for (const node of tree) {
        const skillDir = join(benchDir, node.packageName.replace("@bench/", ""));
        const hash = await computeSkillHash(skillDir, "SKILL.md");
        const storeName = buildStoreDirectoryName(node.packageName, node.version, hash);

        const depEntries: DependentSkillEntry[] = node.dependencies.map((d) => ({
          skillName: d.packageName.replace("@bench/", ""),
          version: d.version,
          description: "",
          relativePath: `../${d.packageName.replace("@bench/", "")}@${d.version}/SKILL.md`,
        }));

        const original = require("node:fs").readFileSync(join(skillDir, "SKILL.md"), "utf-8");
        const rewritten = rewriteSkillContent(original, depEntries);

        writeToContentStore(storeDir, { storeName, content: rewritten, skillFileName: "SKILL.md" });
        linkTopLevelSkill(outputDir, storeDir, {
          skillName: node.packageName.replace("@bench/", ""),
          storeName,
          skillFileName: "SKILL.md",
        });
      }

      teardown();
    },
    { iterations: 5, warmupIterations: 1 }
  );
});
