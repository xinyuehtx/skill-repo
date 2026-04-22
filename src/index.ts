import { Command } from "commander";
import { initCommand } from "./commands/init.js";
import { installCommand } from "./commands/install.js";
import { publishCommand } from "./commands/publish.js";
import { treeCommand } from "./commands/tree.js";
import { validateCommand } from "./commands/validate.js";

const program = new Command();

program
  .name("skillmodule")
  .description(
    "CLI tool for managing Agent Skill packages with pnpm-style dependency resolution"
  )
  .version("0.1.0");

program
  .command("init [skillDir]")
  .description("Generate package.json from SKILL.md frontmatter")
  .option("--all", "Batch init all skills under a directory")
  .option("--scope <scope>", "npm scope prefix (e.g. @myteam)")
  .action(async (skillDir, options) => {
    try {
      await initCommand(skillDir, options);
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

program
  .command("install")
  .description("Resolve dependency tree, build and install skill tree")
  .option("--platform <platform>", "Link skills to platform directory")
  .option("--output <dir>", "Custom output directory", ".skills")
  .action(async (options) => {
    try {
      await installCommand(options);
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

program
  .command("publish [skillDir]")
  .description("Publish skill package to npm registry")
  .option("--dry-run", "Preview without publishing")
  .option("--tag <tag>", "npm dist-tag", "latest")
  .action(async (skillDir, options) => {
    try {
      await publishCommand(skillDir, options);
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

program
  .command("tree")
  .description("Visualize skill dependency tree")
  .option("--json", "Output as JSON")
  .action(async (options) => {
    try {
      await treeCommand(options);
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

program
  .command("validate [skillDir]")
  .description("Validate skill package format")
  .action(async (skillDir) => {
    try {
      await validateCommand(skillDir);
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

program.parse();
