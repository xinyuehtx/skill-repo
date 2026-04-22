## Skill Package Manager — 设计方案

### 背景与目标

随着 Agent Skill 生态的发展，skill 的数量和复杂度不断增长。现有的 skill 管理方式（直接复制文件夹）面临以下问题：

1. **无法分层复用**: 高级业务 skill 无法声明对基础 skill 的依赖关系
2. **版本不可控**: 基础 skill 升级后，依赖方无法感知和更新
3. **分发困难**: 缺乏标准的 skill 打包和分发机制
4. **链式触发断裂**: agent 无法自动发现和加载被依赖的 skill

本方案参考 pnpm 的版本管理方式，将 skill 打包为 npm 包，通过 CLI 工具 `skillmodule` 实现 skill 的打包、发布、依赖解析、安装和链式触发。

---

### 核心架构

```
project-root/                        # 使用 skill 的顶层项目
├── package.json                     # dependencies 声明所需 skill 包
├── .skills/                         # skillmodule install 产物（默认输出目录）
│   ├── .content-store/              # content-addressable 存储（参考 pnpm store）
│   │   ├── brainstorming@1.0.0-a1b2c3d4/
│   │   │   └── SKILL.md             # 改写后的 SKILL.md（末尾含依赖链接）
│   │   ├── tdd@2.0.0-e5f6g7h8/
│   │   │   └── SKILL.md
│   │   └── using-superpowers@1.0.0-i9j0k1l2/
│   │       └── SKILL.md
│   └── brainstorming/               # 顶层依赖 skill 的硬链接
│       └── SKILL.md  ──硬链接──>  .content-store/brainstorming@1.0.0-a1b2c3d4/SKILL.md
│
├── .claude/skills/                  # --platform claude 时硬链接目标
│   └── brainstorming/
│       └── SKILL.md  ──硬链接──>  .skills/.content-store/...
└── .cursor/skills/                  # --platform cursor 时硬链接目标
    └── ...
```

```
skill-package-repo/                  # skill 包开发仓库
├── package.json                     # monorepo 根配置
├── pnpm-workspace.yaml
└── packages/
    ├── brainstorming/
    │   ├── package.json             # { "skill": "SKILL.md", ... }
    │   ├── SKILL.md
    │   └── references/
    ├── test-driven-development/
    │   ├── package.json
    │   ├── SKILL.md
    │   └── testing-anti-patterns.md
    └── using-superpowers/
        ├── package.json
        └── SKILL.md
```

---

### package.json 中的 skill 字段

每个 skill 包的 `package.json` 新增自定义字段 `skill`，为**字符串类型**，指向 SKILL.md 的相对路径：

```json
{
  "name": "@skills/brainstorming",
  "version": "1.0.0",
  "description": "Explores user intent, requirements and design before implementation.",
  "skill": "SKILL.md",
  "dependencies": {
    "@skills/using-superpowers": "^1.0.0"
  }
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| `name` | string | npm 包名，建议使用 scope（如 `@skills/xxx`） |
| `version` | string | semver 版本号 |
| `description` | string | 来自 SKILL.md frontmatter 的 description |
| `skill` | string | 指向 SKILL.md 文件的相对路径 |
| `dependencies` | object | 声明依赖的其他 skill 包，复用 npm 标准语义 |

---

### 版本 + Hash 处理

参考 pnpm 的 content-addressable storage 机制：

- **版本号**: 遵循 semver，从 `package.json` 的 `version` 字段读取
- **Content Hash**: 对 SKILL.md 文件内容（及同目录下引用文件）计算 SHA256 hash，取前 8 位十六进制字符
- **存储路径格式**: `{package-name}@{version}-{hash-8}`
  - 示例: `brainstorming@1.0.0-a1b2c3d4`
  - scope 包去除 `@` 和 `/`: `skills-brainstorming@1.0.0-a1b2c3d4`
- **去重**: 相同 name + version + hash 的 skill 只存储一份

```
.skills/.content-store/
├── skills-brainstorming@1.0.0-a1b2c3d4/
│   └── SKILL.md
├── skills-brainstorming@1.1.0-b2c3d4e5/    # 同 skill 不同版本可共存
│   └── SKILL.md
├── skills-tdd@2.0.0-e5f6g7h8/
│   └── SKILL.md
└── skills-using-superpowers@1.0.0-i9j0k1l2/
    └── SKILL.md
```

---

### 依赖解析

#### 解析流程

```
读取顶层 package.json
        │
        ▼
  提取 dependencies 中包含 skill 字段的包
        │
        ▼
  递归解析每个包的 dependencies
        │
        ▼
  构建完整依赖树（DAG）
        │
        ▼
  循环依赖检测（DFS 着色法）
        │
        ▼
  版本冲突处理（semver 范围匹配）
        │
        ▼
  拓扑排序，生成安装顺序
```

#### 多版本共存

同一个 skill 包的不同版本可以共存于 content-store 中。当两个顶层 skill 依赖同一个基础 skill 的不同版本时：

```
@skills/advanced-workflow@1.0.0
  └── @skills/tdd@^2.0.0  →  解析为 2.1.0

@skills/code-review@1.0.0
  └── @skills/tdd@^1.0.0  →  解析为 1.3.0
```

content-store 中会同时存在 `tdd@2.1.0-xxx` 和 `tdd@1.3.0-yyy`，各自的 SKILL.md 改写结果独立。

#### 依赖重名处理

不同 scope 下的同名包视为不同包：

```
@teamA/debugging@1.0.0   →  teamA-debugging@1.0.0-xxx
@teamB/debugging@1.0.0   →  teamB-debugging@1.0.0-yyy
```

---

### SKILL.md 改写规则

在每个 SKILL.md 文件末尾追加 `## Dependent Skills` 区块，将其所有直接依赖的 skill 的文件位置链接和 description 添加进去：

```markdown
## Dependent Skills

The following skills are available as dependencies. Invoke them when referenced or needed:

| Skill | Version | Description | Path |
|-------|---------|-------------|------|
| using-superpowers | 1.0.0 | Use when starting any conversation... | ../using-superpowers@1.0.0-i9j0k1l2/SKILL.md |
| test-driven-development | 2.0.0 | Use when implementing any feature... | ../tdd@2.0.0-e5f6g7h8/SKILL.md |
```

**改写规则**:
1. 如果 SKILL.md 中已存在 `## Dependent Skills` 区块，则替换之（保证幂等性）
2. Path 使用相对路径，从当前 skill 的 content-store 目录指向依赖 skill 的 content-store 目录
3. 仅追加直接依赖（dependencies），不追加传递依赖
4. 被依赖的 skill 自身也会被改写，从而形成链式结构

---

### 顶层项目安装

**仅顶层项目 `package.json` 中 `dependencies` 声明的 skill** 会作为顶层 skill 安装到 `.skills/` 目录下（以 skill name 作为目录名，硬链接到 content-store）。

传递依赖（依赖的依赖）**不**出现在 `.skills/` 顶层目录，只存在于 `.content-store/` 中，通过 SKILL.md 中的链式链接可达。

#### 平台目录硬链接

通过 `--platform` 参数，将 `.skills/` 中的顶层 skill 硬链接到特定平台的 skill 目录：

| 平台参数 | 目标路径 |
|----------|----------|
| `claude` | `.claude/skills/{skill-name}/` |
| `cursor` | `.cursor/skills/{skill-name}/` |
| `gemini` | `.gemini/skills/{skill-name}/` |
| `codex` | `.codex/skills/{skill-name}/` |
| `agents` | `.agents/skills/{skill-name}/` |
| `all` | 所有已存在父目录的平台目录 |

---

### CLI 命令设计

#### `skillmodule init [skill-dir]`

基于 SKILL.md 生成 package.json。

```bash
# 单个 skill
skillmodule init ./skills/brainstorming

# 批量处理
skillmodule init --all ./skills

# 指定 scope
skillmodule init --scope @myteam ./skills/brainstorming
```

**流程**:
1. 读取 `skill-dir/SKILL.md` 的 frontmatter
2. 提取 `name` → 作为 `package.json` 的 `name`（加 scope 前缀）
3. 提取 `description` → 作为 `package.json` 的 `description`
4. 设置 `"skill": "SKILL.md"`
5. 设置初始 `version: "1.0.0"`
6. 写入 `skill-dir/package.json`

#### `skillmodule publish [skill-dir]`

将 skill 包发布到 npm registry。

```bash
skillmodule publish ./packages/brainstorming
skillmodule publish ./packages/brainstorming --dry-run
skillmodule publish ./packages/brainstorming --tag beta
```

**流程**:
1. 校验 `package.json` 存在且 `skill` 字段合法
2. 校验 SKILL.md 格式
3. 调用 `npm publish`（透传 `--dry-run`、`--tag` 参数）

#### `skillmodule install`

基于依赖树解析生成 skill 树并安装。

```bash
# 默认安装到 .skills/
skillmodule install

# 硬链接到 Claude Code 目录
skillmodule install --platform claude

# 硬链接到所有已存在的平台目录
skillmodule install --platform all

# 自定义输出目录
skillmodule install --output ./my-skills
```

**流程**:
1. 读取当前目录 `package.json` 的 `dependencies`
2. 通过 `node_modules` 或 npm registry 解析所有 skill 包依赖树
3. 对每个 skill 计算 content hash
4. 在 `.skills/.content-store/` 中创建 `{name}@{version}-{hash}` 目录
5. 将原始 SKILL.md 改写后存入 content-store
6. 将顶层依赖 skill 硬链接到 `.skills/{skill-name}/`
7. 若指定 `--platform`，将顶层 skill 硬链接到平台目录

#### `skillmodule tree [--json]`

可视化输出依赖树。

```bash
skillmodule tree

# 输出:
# @skills/brainstorming@1.0.0
# ├── @skills/using-superpowers@1.0.0
# └── @skills/writing-plans@1.0.0
#     └── @skills/using-superpowers@1.0.0 (deduped)
```

#### `skillmodule validate [skill-dir]`

校验 skill 包格式。

```bash
skillmodule validate ./packages/brainstorming
```

**校验项**:
- `package.json` 存在且格式合法
- `skill` 字段指向的文件存在
- SKILL.md frontmatter 包含 `name` 和 `description`
- `name` 字段符合 Agent Skills 规范（小写字母、数字、连字符）
- `package.json` 的 `name` 与 SKILL.md 的 `name` 一致（去除 scope）

---

### 性能设计

#### Content-Addressable 去重

相同 hash 的 skill 只写入一次。依赖更新后重装时：
- 未变更的 skill：hash 不变，跳过写入
- 已变更的 skill：新 hash，写入新目录，清理旧目录

#### 增量安装

`skillmodule install` 维护一个 `.skills/.lock.json` 锁定文件，记录当前安装状态：

```json
{
  "version": 1,
  "installed": {
    "@skills/brainstorming@1.0.0": {
      "hash": "a1b2c3d4",
      "storePath": ".content-store/skills-brainstorming@1.0.0-a1b2c3d4"
    }
  }
}
```

重装时对比 lock 文件，仅处理变更的 skill。

---

### 参考资料

- [superpowers](https://github.com/obra/superpowers/) — 链式 skill 调用和插件系统
- [dingtalk-workspace-cli](https://github.com/DingTalk-Real-AI/dingtalk-workspace-cli) — skill 安装到各平台目录的逻辑
- [Agent Skills 规范](https://agentskills.io/home) — SKILL.md 格式标准
- [pnpm](https://pnpm.io/) — content-addressable storage 和依赖管理机制
