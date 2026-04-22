import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { generatePackageJson } from "../../src/core/package-generator";

describe("package-generator", () => {
  let testDir: string;

  beforeEach(() => {
    testDir = join(tmpdir(), `pkg-gen-test-${Date.now()}`);
    mkdirSync(testDir, { recursive: true });
  });

  afterEach(() => {
    rmSync(testDir, { recursive: true, force: true });
  });

  it("should generate package.json from SKILL.md with default scope", async () => {
    const skillContent = `---
name: brainstorming
description: "Explores user intent and design before implementation."
---

# Brainstorming
`;
    writeFileSync(join(testDir, "SKILL.md"), skillContent);

    await generatePackageJson(testDir);

    const packageJson = JSON.parse(
      readFileSync(join(testDir, "package.json"), "utf-8")
    );
    expect(packageJson.name).toBe("brainstorming");
    expect(packageJson.version).toBe("1.0.0");
    expect(packageJson.description).toBe(
      "Explores user intent and design before implementation."
    );
    expect(packageJson.skill).toBe("SKILL.md");
  });

  it("should generate package.json with custom scope", async () => {
    const skillContent = `---
name: test-driven-development
description: "Use when implementing any feature or bugfix"
---

# TDD
`;
    writeFileSync(join(testDir, "SKILL.md"), skillContent);

    await generatePackageJson(testDir, { scope: "@myteam" });

    const packageJson = JSON.parse(
      readFileSync(join(testDir, "package.json"), "utf-8")
    );
    expect(packageJson.name).toBe("@myteam/test-driven-development");
  });

  it("should find SKILL.md automatically when skillEntry is not specified", async () => {
    const skillContent = `---
name: debugging
description: "Systematic debugging skill"
---

# Debugging
`;
    writeFileSync(join(testDir, "SKILL.md"), skillContent);

    await generatePackageJson(testDir);

    const packageJson = JSON.parse(
      readFileSync(join(testDir, "package.json"), "utf-8")
    );
    expect(packageJson.skill).toBe("SKILL.md");
    expect(packageJson.name).toBe("debugging");
  });

  it("should throw if SKILL.md does not exist", async () => {
    await expect(generatePackageJson(testDir)).rejects.toThrow();
  });

  it("should not overwrite existing package.json by default", async () => {
    const skillContent = `---
name: my-skill
description: "A skill"
---

# My Skill
`;
    writeFileSync(join(testDir, "SKILL.md"), skillContent);
    writeFileSync(
      join(testDir, "package.json"),
      JSON.stringify({ name: "existing", version: "2.0.0" })
    );

    await expect(generatePackageJson(testDir)).rejects.toThrow(
      /already exists/i
    );
  });

  it("should overwrite existing package.json when force is true", async () => {
    const skillContent = `---
name: my-skill
description: "A skill"
---

# My Skill
`;
    writeFileSync(join(testDir, "SKILL.md"), skillContent);
    writeFileSync(
      join(testDir, "package.json"),
      JSON.stringify({ name: "existing", version: "2.0.0" })
    );

    await generatePackageJson(testDir, { force: true });

    const packageJson = JSON.parse(
      readFileSync(join(testDir, "package.json"), "utf-8")
    );
    expect(packageJson.name).toBe("my-skill");
    expect(packageJson.version).toBe("1.0.0");
  });
});
