# Skill Repo

<p align="center">
  <strong>一个 pnpm 风格的 Agent Skill 包管理器 —— 依赖解析、版本管理与多平台分发。</strong>
</p>

<p align="center">
  <a href="./README_zh.md">中文</a> · <a href="./README.md">English</a> · <a href="./docs/skill-package-manager-design.md">设计文档</a>
</p>

---

## 这是什么？

Skill Repo 解决了 [Agent Skills](https://agentskills.io/) 的**依赖管理问题**。Agent Skills 是 Claude Code、Cursor、Gemini CLI、Codex 等 AI 编码 Agent 使用的可移植指令格式。

目前 skill 是独立的文件夹，它们无法声明依赖关系、没有版本管理、在团队间共享时容易出问题。Skill Repo 将 skill 视为 **npm 包**，配合 pnpm 风格的 content-addressable 存储来解决这些问题。

### 核心特性

- **📦 Skill 即 npm 包** — 每个 skill 拥有 `package.json`，通过 `"skill": "SKILL.md"` 字段指向入口文件
- **🔗 依赖解析** — Skill 可以依赖其他 skill，支持递归解析
- **🏷️ 版本管理** — semver + 内容哈希（`name@1.0.0-a1b2c3d4`）
- **⛓️ 链式触发** — 自动在每个 SKILL.md 末尾追加 `## Dependent Skills` 依赖表
- **💾 内容寻址存储** — pnpm 风格去重，相同内容只存储一份
- **🖥️ 多平台安装** — 硬链接到 `.claude/skills/`、`.cursor/skills/` 等目录
- **🔄 增量重装** — 仅重新处理变更的 skill（快约 4.6 倍）

## 工作原理

```
┌─────────────────────────────────────────────────┐
│  你的项目                                        │
│  package.json:                                  │
│    dependencies:                                │
│      "@skills/brainstorming": "^1.0.0"          │
│      "@skills/tdd": "^2.0.0"                    │
│                                                 │
│  $ skillmodule install --platform claude          │
│                                                 │
│  .skills/                                       │
│  ├── .content-store/                            │
│  │   ├── brainstorming@1.0.0-a1b2/SKILL.md     │
│  │   ├── tdd@2.0.0-ef56/SKILL.md               │
│  │   └── superpowers@1.0.0-abcd/SKILL.md        │
│  ├── brainstorming/SKILL.md  → 硬链接            │
│  └── tdd/SKILL.md            → 硬链接            │
│                                                 │
│  .claude/skills/                                │
│  ├── brainstorming/SKILL.md  → 硬链接            │
│  └── tdd/SKILL.md            → 硬链接            │
└─────────────────────────────────────────────────┘
```

每个安装后的 SKILL.md 末尾会追加 `## Dependent Skills` 表格，实现**链式触发** —— Agent 加载一个 skill 后，可以自动发现并加载其传递依赖。

## 快速开始

```bash
# 安装 CLI
pnpm install && pnpm build

# 初始化 skill → 从 SKILL.md 生成 package.json
skillmodule init ./my-skill

# 批量初始化所有 skill
skillmodule init --all ./skills

# 安装 skill 树（需先通过 npm/pnpm install 安装依赖）
skillmodule install

# 安装 + 硬链接到 Claude Code 目录
skillmodule install --platform claude

# 查看依赖树
skillmodule tree

# 校验 skill 格式
skillmodule validate ./my-skill

# 发布到 npm
skillmodule publish ./my-skill
```

## 项目结构

```
skill-repo/
├── AGENTS.md               # AI Agent 协作指引
├── skills/                 # 14 个 Agent Skills（来自 superpowers）
│   ├── brainstorming/
│   ├── test-driven-development/
│   ├── systematic-debugging/
│   └── ...
├── src/                    # skillmodule CLI 源码
│   ├── commands/           # init, install, publish, tree, validate
│   ├── core/               # 解析器, 依赖解析, 哈希, 改写器, 存储, 安装器
│   └── types/              # TypeScript 类型定义
├── tests/                  # 47 个单元测试 + 性能基准
├── examples/               # 5 个场景示例
└── docs/                   # 设计文档
```

## CLI 命令

| 命令 | 说明 |
|------|------|
| `skillmodule init [dir]` | 从 SKILL.md frontmatter 生成 `package.json` |
| `skillmodule install` | 依赖解析 → 哈希 → 改写 → 存储 → 链接 |
| `skillmodule publish [dir]` | 将 skill 包发布到 npm |
| `skillmodule tree` | 可视化依赖树 |
| `skillmodule validate [dir]` | 校验 skill 包格式 |

完整 CLI 文档请参阅上方的 [CLI 命令](#cli-命令) 章节。

## 示例

| 示例 | 场景 |
|------|------|
| [basic](./examples/basic/) | 单个 skill 的 init + validate |
| [monorepo](./examples/monorepo/) | 分层依赖与去重 |
| [duplicate-name](./examples/duplicate-name/) | 不同 scope 下的同名 skill |
| [multi-version](./examples/multi-version/) | 同一 skill 多版本共存 |
| [platform-install](./examples/platform-install/) | 多平台硬链接安装 |

## 设计方案

完整设计文档位于 [`docs/skill-package-manager-design.md`](./docs/skill-package-manager-design.md)，涵盖：

- 核心架构与内容寻址存储
- `package.json` 中 `skill` 字段规范
- 版本 + 哈希策略（参考 pnpm）
- 依赖解析与循环检测
- SKILL.md 改写规则与链式触发
- 多平台安装与父目录检测（parent-directory gate）
- 基于锁文件的增量安装

## 参考资料

- [superpowers](https://github.com/obra/superpowers/) — Agent 技能框架，支持链式 skill 调用
- [dingtalk-workspace-cli](https://github.com/DingTalk-Real-AI/dingtalk-workspace-cli) — Skill 安装到各平台目录的逻辑
- [Agent Skills 规范](https://agentskills.io/) — SKILL.md 格式标准
- [pnpm](https://pnpm.io/) — 内容寻址存储与依赖管理

## 许可证

MIT
