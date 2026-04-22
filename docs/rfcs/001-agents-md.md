# RFC 001: 初始化 AGENTS.md

- **状态**: Draft
- **作者**: 参省 (tengxiao.htx)
- **创建日期**: 2026-04-22
- **关联仓库**: skill-repo (skillmodule)

---

## 背景

### 现状

skill-repo 是一个基于 pnpm 风格的 Agent Skill 包管理器 CLI 工具（`skillmodule`），提供 skill 的打包、发布、依赖解析、安装和链式触发功能。项目使用 TypeScript + ESM 构建，拥有完整的测试体系和模块化架构。

当前项目**缺少 `AGENTS.md` 文件**。这导致 AI Agent（如 Claude Code、Cursor、Codex、Gemini CLI 等）在与本项目协作开发时，无法自动获取以下关键上下文：

1. **技术栈认知缺失** — Agent 不了解项目使用 TypeScript + ESM（导入需 `.js` 后缀）、tsup 构建、vitest 测试等技术约定
2. **架构理解模糊** — Agent 不了解 `src/core/` 各模块之间的流水线关系和职责边界
3. **开发规范不明** — Agent 不了解项目的代码风格（纯函数优先、JSDoc 注释、类型集中管理）和工作流约定（SDD + TDD）
4. **测试约定缺失** — Agent 不了解测试文件的组织方式（路径镜像）、fixture 使用规范、benchmark 约定

### 什么是 AGENTS.md

`AGENTS.md` 是一种面向 AI Agent 的项目级指导文件，被 OpenAI Codex、Claude Code 等主流 Agent 平台支持。当 Agent 进入一个项目时，会自动读取该文件以获取项目特定的工作指引，类似于 `.editorconfig` 之于编辑器、`.eslintrc` 之于 linter 的作用。

---

## 解决的问题与目标

### 核心问题

AI Agent 与 skill-repo 项目协作时，因缺少结构化的项目上下文，导致：
- 生成的代码不符合项目的 ESM 导入规范（漏加 `.js` 后缀）
- 新增模块不遵循纯函数优先的 core 设计模式
- 不了解 SDD + TDD 的开发工作流，直接跳过 RFC 和 SPEC 阶段
- 测试文件放置位置不正确，不使用 fixtures 目录

### 目标

| # | 目标 | 验收标准 |
|---|------|----------|
| G1 | 技术栈认知 | Agent 能正确使用 TypeScript + ESM（`.js` 后缀导入）、了解 tsup/vitest/commander |
| G2 | 架构理解 | Agent 能说出核心模块流水线：parser → resolver → hasher → rewriter → store → installer |
| G3 | 代码规范 | Agent 生成的代码遵循纯函数优先、JSDoc 注释、类型集中管理、描述性命名 |
| G4 | 工作流约定 | Agent 按 SDD + TDD 流程执行：RFC → SPEC → Test → Implement → Validate → Release |
| G5 | 测试规范 | Agent 新增测试时遵循路径镜像、fixture 规范、vitest API |
| G6 | 构建发布 | Agent 了解 `pnpm build`/`pnpm test`/`pnpm bench`/`pnpm lint` 命令及其作用 |

---

## 采用方案

### AGENTS.md 文件位置

放置在**项目根目录** `/AGENTS.md`，这是各 Agent 平台的标准约定位置。

### 章节结构设计

AGENTS.md 将包含以下 10 个章节，覆盖 Agent 协作开发所需的全部上下文：

#### 1. Project Overview

- 项目名称（skillmodule）和定位（pnpm-style Agent Skill package manager）
- 一句话描述核心功能：依赖解析、版本管理、content-addressable store、多平台安装
- 指向 README 和 Design Doc 的链接

#### 2. Tech Stack

| 技术 | 版本/规格 | 用途 |
|------|-----------|------|
| TypeScript | 5.x, strict mode | 主语言 |
| Node.js | >= 18 | 运行时 |
| ESM | `"type": "module"` | 模块系统 |
| tsup | 8.x | 构建打包（ESM, dts, sourcemap） |
| vitest | 3.x | 单元测试 + benchmark |
| commander | 13.x | CLI 框架 |
| gray-matter | 4.x | YAML frontmatter 解析 |
| semver | 7.x | 语义化版本处理 |
| pnpm | — | 包管理器 |

#### 3. Project Structure

```
skill-repo/
├── AGENTS.md                 # AI Agent 协作指引（本文件）
├── src/
│   ├── index.ts              # CLI 入口（commander 注册）
│   ├── commands/             # 5 个 CLI 命令实现
│   │   ├── init.ts           # skillmodule init — 从 SKILL.md 生成 package.json
│   │   ├── install.ts        # skillmodule install — 解析依赖树并安装
│   │   ├── publish.ts        # skillmodule publish — 发布到 npm
│   │   ├── tree.ts           # skillmodule tree — 可视化依赖树
│   │   └── validate.ts       # skillmodule validate — 校验 skill 包格式
│   ├── core/                 # 核心业务逻辑（纯函数为主）
│   │   ├── skill-parser.ts   # 解析 SKILL.md frontmatter
│   │   ├── dependency-resolver.ts  # 递归解析依赖树 + 循环检测
│   │   ├── hash-generator.ts      # 计算 skill 内容哈希
│   │   ├── skill-rewriter.ts      # 改写 SKILL.md（追加依赖表格）
│   │   ├── content-store.ts       # content-addressable 存储管理
│   │   └── platform-installer.ts  # 多平台硬链接安装
│   ├── types/
│   │   └── index.ts          # 所有 TypeScript 类型定义集中于此
│   └── utils/
│       └── logger.ts         # 日志输出工具
├── tests/
│   ├── core/                 # 单元测试（路径镜像 src/core/）
│   ├── bench/                # 性能基准测试
│   └── fixtures/             # 测试用 skill 数据
├── examples/                 # 使用场景示例
├── docs/
│   ├── skill-package-manager-design.md  # 设计文档
│   └── rfcs/                 # RFC 方案文档
├── package.json
├── tsconfig.json
├── tsup.config.ts
└── vitest.config.ts
```

#### 4. Architecture

核心模块形成一条处理流水线，`install` 命令按顺序编排：

```
SKILL.md (raw)
    │
    ▼
┌──────────────┐
│ skill-parser │  解析 frontmatter → SkillMeta
└──────┬───────┘
       │
       ▼
┌────────────────────┐
│ dependency-resolver│  递归解析依赖树 → DependencyNode[]
└──────┬─────────────┘  (含循环依赖检测)
       │
       ▼
┌────────────────┐
│ hash-generator │  计算内容哈希 → contentHash (8 char)
└──────┬─────────┘
       │
       ▼
┌────────────────┐
│ skill-rewriter │  追加 "## Dependent Skills" 表格
└──────┬─────────┘
       │
       ▼
┌───────────────┐
│ content-store │  写入 .content-store/<name>@<ver>-<hash>/
└──────┬────────┘  (硬链接去重)
       │
       ▼
┌────────────────────┐
│ platform-installer │  硬链接到 .claude/skills/ 等平台目录
└────────────────────┘
```

**设计原则**：
- `src/core/` 中的模块是**纯函数 / 无副作用优先**，便于单元测试
- `src/commands/` 负责编排 core 模块，处理 IO 和用户交互
- 类型定义**集中在 `src/types/index.ts`**，不分散到各模块
- 使用 `PackageSource` 接口抽象包来源，支持 node_modules / registry 等多种来源

#### 5. Development Workflow（SDD + TDD）

本项目严格遵循 **Spec-Driven Development + Test-Driven Development** 工作流：

```
Step 1: RFC
  └── 在 docs/rfcs/ 创建方案文档
  └── 包含：背景、目标、方案设计
  └── 提交评审，通过后进入下一步

   - Step 2: SPEC in `docs/specs/` + test cases

Step 3: Test First
  └── 根据 SPEC 编写测试用例（红灯）
  └── 测试文件放在 tests/ 对应目录

Step 4: Implement
  └── 编写最小实现使测试通过（绿灯）
  └── 重构优化（保持绿灯）

Step 5: Validate
  └── pnpm test — 全量单元测试
  └── pnpm bench — 性能基准测试
  └── pnpm lint — TypeScript 类型检查

Step 6: Release
  └── 更新 README
  └── pnpm build — 构建打包
  └── npm publish — 发布
```

#### 6. Code Conventions

**TypeScript & ESM**：
- 严格模式（`"strict": true`）
- ESM 模块：导入路径**必须带 `.js` 后缀**（如 `import { foo } from "./bar.js"`）
- target: ES2022, module: ESNext, moduleResolution: bundler

**命名**：
- 文件名：kebab-case（如 `skill-parser.ts`、`content-store.test.ts`）
- 函数：camelCase 动词短语（如 `parseSkillContent`、`computeSkillHash`）
- 类型/接口：PascalCase 名词（如 `SkillMeta`、`DependencyNode`）
- 变量：camelCase 描述性名词（如 `processedCache`、`storeDir`）

**函数设计**：
- core 模块优先导出**纯函数**（无副作用、输入决定输出）
- 使用 `export function` 而非 `export default`
- 异步函数返回 `Promise<T>`，同步函数直接返回

**注释**：
- 所有导出函数必须有 **JSDoc** 注释，说明功能和参数
- 复杂逻辑添加行内注释解释"为什么"
- 禁止 TODO 注释，直接实现

**错误处理**：
- 使用 `throw new Error("描述性错误信息")` 抛出异常
- commands 层统一 catch 并调用 `process.exit(1)`
- 不要吞掉错误（no silent catch）

**类型管理**：
- 所有共享类型定义集中在 `src/types/index.ts`
- 使用 `type` 导入：`import type { Foo } from "../types/index.js"`
- 优先使用 `interface` 定义对象类型，`type` 用于联合类型和工具类型

#### 7. Testing

**框架**：vitest 3.x

**目录约定**：
- 单元测试：`tests/core/<module-name>.test.ts`（镜像 `src/core/`）
- 命令测试：`tests/commands/<command-name>.test.ts`（如需要）
- Benchmark：`tests/bench/<scenario>.bench.ts`
- 测试数据：`tests/fixtures/<scenario-name>/`（包含 SKILL.md、package.json 等模拟文件）

**编写规范**：
- 使用 `describe` / `it` / `expect` 组织测试
- 测试命名格式：`it("should <expected behavior> when <condition>")`
- 每个 core 模块至少覆盖：正常路径、边界条件、错误路径
- Fixture 数据放在 `tests/fixtures/`，不要在测试中硬编码大段内容

**运行命令**：
```bash
pnpm test          # 运行所有单元测试
pnpm test:watch    # 开发模式（自动重跑）
pnpm bench         # 运行性能基准测试
pnpm lint          # TypeScript 类型检查（tsc --noEmit）
```

#### 8. Build & Release

**构建**：
```bash
pnpm build         # tsup 构建 → dist/（ESM, dts, sourcemap）
```

构建产物为单文件 `dist/index.js`，顶部带 `#!/usr/bin/env node` shebang。

**发布**：
```bash
skillmodule publish [dir]  # 使用内置命令发布 skill 包到 npm
npm publish                # 发布 skillmodule CLI 本身
```

#### 9. Key Types

以下是 `src/types/index.ts` 中的核心类型，Agent 在修改代码时应了解：

| 类型 | 用途 |
|------|------|
| `SkillMeta` | SKILL.md 解析后的 frontmatter 元数据（name, description） |
| `SkillPackageJson` | skill 包的 package.json 结构（含 `skill` 字段） |
| `ResolvedSkillPackage` | 解析后的完整 skill 包信息（含 contentHash） |
| `DependencyNode` | 依赖树节点 |
| `ContentStoreEntry` | content-addressable store 中的条目 |
| `LockFile` | 增量安装锁文件结构 |
| `DependentSkillEntry` | SKILL.md 依赖表格中的一行 |
| `PlatformId` | 支持的平台标识（claude, cursor, gemini, codex, agents） |
| `InitOptions` / `InstallOptions` / `PublishOptions` | 各命令的选项类型 |

#### 10. CLI Commands Reference

| 命令 | 说明 | 入口文件 |
|------|------|----------|
| `skillmodule init [dir]` | 从 SKILL.md frontmatter 生成 package.json | `src/commands/init.ts` |
| `skillmodule install` | 解析依赖 → 哈希 → 改写 → 存储 → 链接 | `src/commands/install.ts` |
| `skillmodule publish [dir]` | 发布 skill 包到 npm registry | `src/commands/publish.ts` |
| `skillmodule tree` | 可视化 skill 依赖树 | `src/commands/tree.ts` |
| `skillmodule validate [dir]` | 校验 skill 包格式是否合规 | `src/commands/validate.ts` |

### 非目标（本 RFC 不涉及）

- 不修改任何现有代码逻辑
- 不新增 CLI 命令或核心模块
- 不改变项目构建配置
- AGENTS.md 为纯文档文件，不参与构建产物

### 风险评估

| 风险 | 影响 | 缓解措施 |
|------|------|----------|
| AGENTS.md 内容过时 | Agent 收到过期指引 | 在工作流中约定：重大变更时同步更新 AGENTS.md |
| 章节过于冗长 | Agent 上下文窗口浪费 | 每章节控制在必要信息量，避免重复 README 内容 |
| 不同 Agent 平台支持差异 | 部分平台可能不读取 AGENTS.md | 文件名遵循社区主流约定，内容兼容通用 Markdown |

---

## 交付清单

1. ✅ `docs/rfcs/001-agents-md.md` — 本 RFC 文档（当前阶段）
2. ⬜ `docs/specs/001-agents-md.SPEC.md` — AGENTS.md 结构规格定义（评审通过后）
3. ⬜ `AGENTS.md` — 最终产物
4. ⬜ `README.md` / `README_zh.md` 更新
5. ⬜ 测试验证通过
