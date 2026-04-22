## Basic Example

Demonstrates the simplest `skillrepo` workflow: init a single skill and install it.

### Steps

```bash
# 1. Generate package.json from SKILL.md
skillrepo init ./my-skill

# 2. Verify the generated package.json
cat ./my-skill/package.json

# 3. Validate the skill package
skillrepo validate ./my-skill
```

### Expected Output

After `skillrepo init`, `my-skill/package.json` will contain:

```json
{
  "name": "my-skill",
  "version": "1.0.0",
  "description": "A basic example skill demonstrating skillrepo init workflow",
  "skill": "SKILL.md",
  "dependencies": {}
}
```
