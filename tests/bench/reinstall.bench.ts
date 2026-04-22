import { bench, describe } from "vitest";
import { mkdirSync, writeFileSync, rmSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { computeSkillHash } from "../../src/core/hash-generator";
import { rewriteSkillContent } from "../../src/core/skill-rewriter";
import {
  writeToContentStore,
  linkTopLevelSkill,
  cleanStaleEntries,
} from "../../src/core/content-store";
import { buildStoreDirectoryName } from "../../src/types/index";
import type { DependentSkillEntry } from "../../src/types/index";

function generateSkillContent(name: string, version: string): string {
  return `---
name: ${name}
description: "Skill ${name} v${version}"
---

# ${name} v${version}

Instructions for ${name}.
`;
}

describe("reinstall benchmark", () => {
  let benchDir: string;

  function setupInitialInstall(skillCount: number): {
    outputDir: string;
    storeDir: string;
    skillDirs: Map<string, string>;
  } {
    benchDir = join(tmpdir(), `bench-reinstall-${Date.now()}-${skillCount}`);
    const outputDir = join(benchDir, ".skills");
    const storeDir = join(outputDir, ".content-store");
    mkdirSync(storeDir, { recursive: true });

    const skillDirs = new Map<string, string>();

    for (let i = 0; i < skillCount; i++) {
      const name = `skill-${String(i).padStart(3, "0")}`;
      const skillDir = join(benchDir, "packages", name);
      mkdirSync(skillDir, { recursive: true });
      writeFileSync(join(skillDir, "SKILL.md"), generateSkillContent(name, "1.0.0"));
      skillDirs.set(name, skillDir);

      const hash = require("node:crypto")
        .createHash("sha256")
        .update(readFileSync(join(skillDir, "SKILL.md"), "utf-8"))
        .digest("hex")
        .slice(0, 8);

      const storeName = `${name}@1.0.0-${hash}`;
      const content = readFileSync(join(skillDir, "SKILL.md"), "utf-8");

      writeToContentStore(storeDir, { storeName, content, skillFileName: "SKILL.md" });
      linkTopLevelSkill(outputDir, storeDir, {
        skillName: name,
        storeName,
        skillFileName: "SKILL.md",
      });
    }

    return { outputDir, storeDir, skillDirs };
  }

  function teardown(): void {
    if (benchDir && existsSync(benchDir)) {
      rmSync(benchDir, { recursive: true, force: true });
    }
  }

  bench(
    "reinstall with 1 changed skill out of 10 (incremental)",
    async () => {
      const { outputDir, storeDir, skillDirs } = setupInitialInstall(10);

      const changedSkill = "skill-005";
      const changedDir = skillDirs.get(changedSkill)!;
      writeFileSync(
        join(changedDir, "SKILL.md"),
        generateSkillContent(changedSkill, "1.1.0")
      );

      const activeStoreNames = new Set<string>();

      for (const [name, skillDir] of skillDirs) {
        const hash = await computeSkillHash(skillDir, "SKILL.md");
        const version = name === changedSkill ? "1.1.0" : "1.0.0";
        const storeName = buildStoreDirectoryName(name, version, hash);
        activeStoreNames.add(storeName);

        const content = readFileSync(join(skillDir, "SKILL.md"), "utf-8");
        writeToContentStore(storeDir, {
          storeName,
          content,
          skillFileName: "SKILL.md",
        });

        linkTopLevelSkill(outputDir, storeDir, {
          skillName: name,
          storeName,
          skillFileName: "SKILL.md",
        });
      }

      cleanStaleEntries(storeDir, activeStoreNames);
      teardown();
    },
    { iterations: 20, warmupIterations: 3 }
  );

  bench(
    "reinstall with 5 changed skills out of 50 (incremental)",
    async () => {
      const { outputDir, storeDir, skillDirs } = setupInitialInstall(50);

      const changedSkills = ["skill-010", "skill-020", "skill-030", "skill-040", "skill-049"];
      for (const name of changedSkills) {
        const skillDir = skillDirs.get(name)!;
        writeFileSync(
          join(skillDir, "SKILL.md"),
          generateSkillContent(name, "1.1.0")
        );
      }

      const activeStoreNames = new Set<string>();

      for (const [name, skillDir] of skillDirs) {
        const hash = await computeSkillHash(skillDir, "SKILL.md");
        const version = changedSkills.includes(name) ? "1.1.0" : "1.0.0";
        const storeName = buildStoreDirectoryName(name, version, hash);
        activeStoreNames.add(storeName);

        const content = readFileSync(join(skillDir, "SKILL.md"), "utf-8");
        writeToContentStore(storeDir, {
          storeName,
          content,
          skillFileName: "SKILL.md",
        });

        linkTopLevelSkill(outputDir, storeDir, {
          skillName: name,
          storeName,
          skillFileName: "SKILL.md",
        });
      }

      cleanStaleEntries(storeDir, activeStoreNames);
      teardown();
    },
    { iterations: 10, warmupIterations: 2 }
  );

  bench(
    "full reinstall of 50 skills (no incremental)",
    async () => {
      const { outputDir, storeDir, skillDirs } = setupInitialInstall(50);

      rmSync(storeDir, { recursive: true, force: true });
      mkdirSync(storeDir, { recursive: true });

      const activeStoreNames = new Set<string>();

      for (const [name, skillDir] of skillDirs) {
        const hash = await computeSkillHash(skillDir, "SKILL.md");
        const storeName = buildStoreDirectoryName(name, "1.0.0", hash);
        activeStoreNames.add(storeName);

        const content = readFileSync(join(skillDir, "SKILL.md"), "utf-8");
        writeToContentStore(storeDir, {
          storeName,
          content,
          skillFileName: "SKILL.md",
        });

        linkTopLevelSkill(outputDir, storeDir, {
          skillName: name,
          storeName,
          skillFileName: "SKILL.md",
        });
      }

      teardown();
    },
    { iterations: 5, warmupIterations: 1 }
  );
});
