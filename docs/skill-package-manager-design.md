## Skill Package Manager — 设计方案

### 背景与目标

随着 Agent Skill 生态的发展，skill 的数量和复杂度不断增长。现有的 skill 管理方式（直接复制文件夹）面临以下问题：

1. **无法分层复用**: 高级业务 skill 无法声明对基础 skill 的依赖关系
2. **版本不可控**: 基础 skill 升级后，依赖方无法感知和更新
3. **分发困难**: 缺乏标准的 skill 打包和分发机制
4. **链式触发断裂**: agent 无法自动发现和加载被依赖的 skill

本方案将 skill 打包为 npm 包，所有版本管理和依赖冲突解决完全委托给现有 npm 生态工具（npm、pnpm、yarn、bun），CLI 工具 `skillmodule` 只负责从 node_modules 中发现 skill 包、构建依赖树、改写 SKILL.md 并通过相对路径 + 硬链接构建 skill 模块树。

---

### 核心架构

```
project-root/                        # 使用 skill 的顶层项目
├── package.json                     # dependencies 声明所需 skill 包
├── node_modules/                    # 由 npm/pnpm/yarn/bun 管理（唯一的包存储和版本来源）
│   ├── @skills/brainstorming/
│   │   ├── package.json
│   │   └── SKILL.md
│   ├── @skills/tdd/
│   │   ├── package.json
│   │   └── SKILL.md
│   └── @skills/using-superpowers/
│       ├── package.json
│       └── SKILL.md
├── .skills/                         # skillmodule install 产物（所有 skill 平铺）
│   ├── brainstorming/
│   │   └── SKILL.md                 # 改写后的 SKILL.md（末尾含依赖链接）
│   ├── tdd/
│   │   └── SKILL.md
│   └── using-superpowers/
│       └── SKILL.md
│
├── .claude/skills/                  # --platform claude 时硬链接目标
│   └── brainstorming/
│       └── SKILL.md  ──硬链接──>  .skills/brainstorming/SKILL.md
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

### 版本管理

所有版本管理完全委托给用户的包管理工具（npm、pnpm、yarn、bun）：

- **版本号**: 遵循 semver，在 `package.json` 的 `version` 字段声明，通过 `dependencies` 中的 semver range 指定依赖版本
- **依赖冲突解决**: 由包管理工具自动处理（如 pnpm 的 `.pnpm` 结构、npm 的扁平/嵌套 node_modules）
- **Lock 文件**: 使用包管理工具自带的 lock 文件（`pnpm-lock.yaml`、`package-lock.json`、`yarn.lock`）
- **去重**: 由包管理工具在 node_modules 层面处理

**skillmodule 不做任何版本解析、content hash 计算或 lock 文件管理。**

输出目录结构（`.skills/`）使用 skill name（去除 scope）作为目录名，所有 skill 平铺：

```
.skills/
├── brainstorming/
│   └── SKILL.md
├── tdd/
│   └── SKILL.md
└── using-superpowers/
    └── SKILL.md
```

---

### 依赖解析

#### 解析流程

```
读取顶层 package.json
        │
        ▼
  从 node_modules 中发现包含 skill 字段的包
        │
        ▼
  递归解析每个包的 dependencies（从 node_modules 读取）
        │
        ▼
  构建完整依赖树（DAG）
        │
        ▼
  循环依赖检测（DFS 祖先路径法）
```

#### 多版本共存

多版本共存由包管理工具在 node_modules 层面处理。例如 pnpm 会在 `.pnpm` 目录下为不同版本创建独立的目录结构，skillmodule 通过 `resolvePackageDir` 获取每个包的实际路径。

#### 依赖重名处理

不同 scope 下的同名包视为不同包，在输出目录中以去除 scope 后的 name 作为目录名：

```
@teamA/debugging@1.0.0   →  .skills/debugging/SKILL.md
```

如果不同 scope 的包去除 scope 后 name 相同，需要用户在 `package.json` 中避免此冲突。

---

### SKILL.md 改写规则

在每个 SKILL.md 文件末尾追加 `## Dependent Skills` 区块，将其所有直接依赖的 skill 的文件位置链接和 description 添加进去：

```markdown
## Dependent Skills

The following skills are available as dependencies. Invoke them when referenced or needed:

| Skill | Version | Description | Path |
|-------|---------|-------------|------|
| using-superpowers | 1.0.0 | Use when starting any conversation... | ../using-superpowers/SKILL.md |
| test-driven-development | 2.0.0 | Use when implementing any feature... | ../test-driven-development/SKILL.md |
```

**改写规则**:
1. 如果 SKILL.md 中已存在 `## Dependent Skills` 区块，则替换之（保证幂等性）
2. Path 使用相对路径，从当前 skill 的输出目录指向依赖 skill 的输出目录（格式：`../<skillName>/<skillFileName>`）
3. 仅追加直接依赖（dependencies），不追加传递依赖
4. 被依赖的 skill 自身也会被改写，从而形成链式结构

---

### 顶层项目安装

所有 skill 包（顶层依赖和传递依赖）都会被写入 `.skills/` 目录下（以 skill name 作为目录名），每个 skill 的改写后 SKILL.md 通过相对路径链接到其依赖的 skill，形成链式结构。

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
2. 从 `node_modules` 中发现所有包含 `skill` 字段的依赖
3. 递归解析依赖树，检测循环依赖
4. 后序遍历依赖树，对每个 skill：
   a. 从 node_modules 读取原始 SKILL.md
   b. 改写内容（注入 Dependent Skills 表，路径使用输出目录内的相对路径）
   c. 写入 `.skills/{skill-name}/{skill-file}`
5. 若指定 `--platform`，从 `.skills/` 硬链接到平台目录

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
