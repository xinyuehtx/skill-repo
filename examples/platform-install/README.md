## Platform Install Example

Demonstrates how `--platform` flag installs skills to different AI agent directories.

### Available Platforms

| Platform | Directory |
|----------|-----------|
| claude   | `.claude/skills/` |
| cursor   | `.cursor/skills/` |
| gemini   | `.gemini/skills/` |
| codex    | `.codex/skills/` |
| agents   | `.agents/skills/` |
| all      | All existing platform dirs |

### Steps

```bash
# 1. Install to default .skills/ directory
skillmodule install

# 2. Also hard-link to Claude Code
skillmodule install --platform claude

# 3. Or hard-link to all detected platforms
skillmodule install --platform all

# 4. Custom output directory
skillmodule install --output ./my-custom-skills
```

### Result Structure

```bash
# After: skillmodule install --platform claude
.skills/
├── .content-store/
│   └── example-my-workflow@1.0.0-xxxx/SKILL.md
└── my-workflow/SKILL.md  → hardlink

.claude/skills/
└── my-workflow/SKILL.md  → hardlink to same inode
```

### Parent Directory Gate

When using `--platform all`, skillmodule only installs to platforms whose
parent config directory already exists:

- If `.claude/` exists → installs to `.claude/skills/`
- If `.cursor/` does NOT exist → skips `.cursor/skills/`

This prevents creating unwanted config directories.
