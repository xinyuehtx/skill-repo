## Basic Example

Demonstrates the simplest `skillmodule` workflow: init a single skill and install it.

### Steps

```bash
# 1. Generate package.json from SKILL.md
skillmodule init ./my-skill

# 2. Verify the generated package.json
cat ./my-skill/package.json

# 3. Validate the skill package
skillmodule validate ./my-skill
```

### Expected Output

After `skillmodule init`, `my-skill/package.json` will contain:

```json
{
  "name": "my-skill",
  "version": "1.0.0",
  "description": "A basic example skill demonstrating skillmodule init workflow",
  "skill": "SKILL.md",
  "dependencies": {}
}
```
