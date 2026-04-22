## Duplicate Name Example

Demonstrates how skillmodule handles same-name skills under different npm scopes.

### Scenario

Two teams publish a skill with the same `name: debugging` in SKILL.md, but
under different npm scopes:

- `@team-a/debugging@1.0.0` — systematic root cause analysis
- `@team-b/debugging@1.0.0` — log-driven investigation

### How It Works

skillmodule uses the **full npm package name** (including scope) to generate
the content-store directory name:

```
.skills/.content-store/
├── team-a-debugging@1.0.0-xxxx/SKILL.md
└── team-b-debugging@1.0.0-yyyy/SKILL.md
```

Both are installed as top-level skills with distinct names derived from
the package scope:

```
.skills/
├── debugging/         # Resolves to the FIRST dependency listed
└── ...
```

> **Note**: If two packages with the same unscoped name are both top-level
> dependencies, the second will overwrite the first in `.skills/`. To avoid
> this, use distinct `name` fields in SKILL.md or organize by scope.

### Recommendation

Always use the npm scope as a namespace to avoid collisions:

```json
{
  "name": "@team-a/debugging",
  "skill": "SKILL.md"
}
```
