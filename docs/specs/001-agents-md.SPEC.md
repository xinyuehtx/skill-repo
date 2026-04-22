# AGENTS.md Specification

本文件定义 `AGENTS.md` 的结构规格，作为 SDD 实现的依据。

---

## 文件位置

- 路径：`/AGENTS.md`（项目根目录）
- 格式：Markdown
- 编码：UTF-8

## 必须包含的章节（按顺序）

### S1: 标题

- 格式：`## AGENTS.md — skillmodule`
- 一句话定位描述

### S2: Project Overview

- 项目名称和定位
- 核心功能列表（依赖解析、版本管理、content-addressable store、多平台安装、链式触发）
- 相关文档链接（README、Design Doc）

### S3: Tech Stack

- 表格形式列出技术栈
- 必须包含：TypeScript 5.x (strict)、Node.js >= 18、ESM、tsup、vitest、commander、gray-matter、semver、pnpm

### S4: Project Structure

- 使用代码块展示完整目录树
- 每个关键文件/目录带行内注释说明用途
- 必须涵盖：AGENTS.md、src/（index.ts、commands/、core/、types/、utils/）、tests/（core/、bench/、fixtures/）、examples/、docs/、配置文件

### S5: Architecture

- ASCII 流水线图展示核心模块关系
- 流水线：skill-parser → dependency-resolver → hash-generator → skill-rewriter → content-store → platform-installer
- 设计原则列表（纯函数优先、commands 层编排、类型集中管理、PackageSource 接口抽象）

### S6: Development Workflow (SDD + TDD)

- 6 步流程：RFC → SPEC → Test First → Implement → Validate → Release
- 每步的具体产出说明
- 验证命令列表

### S7: Code Conventions

- 子节：TypeScript & ESM 规范（strict mode、.js 后缀导入、target/module 配置）
- 子节：命名规范（文件 kebab-case、函数 camelCase、类型 PascalCase）
- 子节：函数设计（纯函数、export function、async/sync）
- 子节：注释规范（JSDoc、禁止 TODO）
- 子节：错误处理（throw Error、commands 层 catch、禁止 silent catch）
- 子节：类型管理（集中在 types/index.ts、interface vs type）

### S8: Testing

- 框架：vitest 3.x
- 目录约定（路径镜像、bench/、fixtures/）
- 编写规范（describe/it/expect、命名格式、覆盖要求）
- 运行命令（pnpm test、pnpm test:watch、pnpm bench、pnpm lint）

### S9: Build & Release

- 构建命令和产物说明
- 发布命令（skill 包 + CLI 本身）

### S10: Key Types

- 表格列出 src/types/index.ts 中的核心类型和用途
- 必须包含：SkillMeta、SkillPackageJson、ResolvedSkillPackage、DependencyNode、ContentStoreEntry、LockFile、DependentSkillEntry、PlatformId

### S11: CLI Commands Reference

- 表格列出 5 个命令、说明、入口文件

## 格式约束

- 使用 `##` 作为顶级章节标题，`###` 作为子节标题
- 表格使用标准 Markdown 表格语法
- 代码块使用三反引号 + 语言标识
- 流水线图使用 ASCII art 代码块
- 总长度控制在 300 行以内，避免冗余
