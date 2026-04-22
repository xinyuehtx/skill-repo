## Multi-Version Example

Demonstrates how skillmodule handles multiple versions of the same skill coexisting.

### Scenario

```
consumer-a@1.0.0
└── @example/shared-utils@^1.0.0  →  resolves to 1.0.0

consumer-b@1.0.0
└── @example/shared-utils@^2.0.0  →  resolves to 2.0.0
```

### How It Works

Both versions of `shared-utils` coexist in the content-store:

```
.skills/.content-store/
├── example-shared-utils@1.0.0-aaaa/SKILL.md    # v1 for consumer-a
├── example-shared-utils@2.0.0-bbbb/SKILL.md    # v2 for consumer-b
├── example-consumer-a@1.0.0-cccc/SKILL.md
└── example-consumer-b@1.0.0-dddd/SKILL.md
```

Each consumer's SKILL.md `## Dependent Skills` section links to its own
version of `shared-utils`:

**consumer-a/SKILL.md** links to `shared-utils@1.0.0-aaaa`
**consumer-b/SKILL.md** links to `shared-utils@2.0.0-bbbb`

### Key Point

Different versions are **not** deduplicated — they have different content hashes
and are stored separately. This is the correct behavior: each consumer gets
exactly the version it declared as a dependency.
