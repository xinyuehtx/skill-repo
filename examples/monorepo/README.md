## Monorepo Example

Demonstrates a monorepo with layered skill dependencies:

```
brainstorming@1.0.0
└── using-superpowers@1.0.0

tdd@1.0.0
└── using-superpowers@1.0.0  (deduped in content-store)
```

### Dependency Graph

Both `brainstorming` and `tdd` depend on `using-superpowers`.
The content-store deduplicates `using-superpowers` — only one copy is stored.

### Steps

```bash
# 1. Init all skill packages
skillmodule init --all ./packages

# 2. Install dependencies (after npm install / pnpm install)
skillmodule install

# 3. View dependency tree
skillmodule tree
```

### Expected .skills/ Structure

```
.skills/
├── .content-store/
│   ├── example-brainstorming@1.0.0-xxxx/SKILL.md
│   ├── example-tdd@1.0.0-yyyy/SKILL.md
│   └── example-using-superpowers@1.0.0-zzzz/SKILL.md
├── brainstorming/SKILL.md  → hardlink to content-store
└── tdd/SKILL.md            → hardlink to content-store
```

Note: `using-superpowers` is NOT in the top-level `.skills/` directory because
it is a transitive dependency. It is only in `.content-store/` and referenced
via the `## Dependent Skills` section in each dependent SKILL.md.
