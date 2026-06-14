# yt-dlp Web 项目深度调查报告

> 报告生成时间：2026-05-18
> 目标仓库：`/Users/obaby/Desktop/yt-dlp/yt-dlp-web`
> 版本：`0.0.0`（开发阶段）

---

## 目录

1. [项目概览](#1-项目概览)
2. [项目结构](#2-项目结构)
3. [技术栈分析](#3-技术栈分析)
4. [架构设计](#4-架构设计)
5. [路由与页面设计](#5-路由与页面设计)
6. [组件系统](#6-组件系统)
7. [状态管理](#7-状态管理)
8. [数据层设计](#8-数据层设计)
9. [样式系统与主题](#9-样式系统与主题)
10. [类型系统](#10-类型系统)
11. [构建工具链](#11-构建工具链)
12. [总结与建议](#12-总结与建议)

---

## 1. 项目概览

### 1.1 基本信息

| 属性 | 值 |
|------|------|
| **项目名称** | yt-dlp Web |
| **项目类型** | Web 前端应用（音视频下载管理 UI） |
| **框架** | React 18 + TypeScript |
| **构建工具** | Vite 6 |
| **路由方案** | React Router DOM v7 |
| **状态管理** | Zustand v5 |
| **样式方案** | Tailwind CSS v3 + CSS 变量 |
| **包管理器** | npm |
| **代码检查** | ESLint + TypeScript-ESLint |
| **当前阶段** | 早期开发阶段（使用 Mock 数据） |

### 1.2 项目定位

yt-dlp Web 是 yt-dlp 命令行工具的一个 **Web 图形界面封装**。它旨在为 yt-dlp 提供直观的浏览器操作界面，让用户通过可视化方式完成视频链接解析、格式选择、下载配置和下载管理等操作。

目前项目处于**原型/概念验证阶段**，尚未接入真实的后端 API（所有数据均为 Mock 数据）。

---

## 2. 项目结构

```
yt-dlp-web/
├── public/
│   └── favicon.svg              # 网站图标
├── src/
│   ├── assets/
│   │   └── react.svg            # React Logo
│   ├── components/              # UI 组件层
│   │   ├── AudioFormatPanel.tsx  # 音频格式选择面板
│   │   ├── DownloadConfig.tsx    # 下载配置面板
│   │   ├── Empty.tsx             # 空状态占位组件
│   │   ├── HistoryList.tsx       # 下载历史记录列表
│   │   ├── Navbar.tsx            # 顶部导航栏
导航栏
│   │   ├── UrlInput.tsx          # URL 输入框
│   │   └── VideoFormatPanel.tsx  # 视频格式选择面板
│   ├── data/
│   │   └── mockData.ts           # Mock 数据定义
│   ├── hooks/
│   │   └── useTheme.ts           # 主题 Hook
│   ├── lib/
│   │   └── utils.ts              # 通用工具函数
│   ├── pages/
│   │   ├── Download.tsx          # 下载页面
│   │   └── Home.tsx              # 首页
│   ├── store/
│   │   └── downloadStore.ts      # Zustand 全局状态
│   ├── types/
│   │   └── index.ts              # TypeScript 类型定义
│   ├── App.tsx                   # 根组件（路由 + 布局）
│   ├── index.css                 # 全局样式 + Tailwind + CSS 变量
│   ├── main.tsx                  # 入口文件
│   └── vite-env.d.ts            # Vite 类型声明
├── index.html                    # HTML 入口
├── package.json                  # 依赖与脚本
├── vite.config.ts                # Vite 配置
├── tsconfig.json                 # TypeScript 配置
├── tailwind.config.js            # Tailwind 配置
├── postcss.config.js             # PostCSS 配置
├── eslint.config.js              # ESLint 配置
└── README.md                     # 项目文档
```

---

## 3. 技术栈分析

### 3.1 核心依赖

| 包名 | 版本 | 用途 |
|------|------|------|
| `react` | ^18.3.1 | UI 框架 |
| `react-dom` | ^18.3.1 | DOM 渲染 |
| `react-router-dom` | ^7.3.0 | 客户端路由 |
| `zustand` | ^5.0.3 | 轻量级状态管理 |
| `clsx` | ^2.1.1 | 条件类名拼接 |
| `tailwind-merge` | ^3.0.2 | Tailwind 类名智能合并 |
| `lucide-react` | ^0.511.0 | 图标库 |

### 3.2 开发依赖

| 包名 | 用途 |
|------|------|
| `vite` ^6.3.5 | 构建与开发服务器 |
| `@vitejs/plugin-react` | React 热更新 |
| `vite-tsconfig-paths` | TypeScript 路径别名 |
| `vite-plugin-trae-solo-badge` | Trae IDE 水印徽章 |
| `typescript` ~5.8.3 | 类型检查 |
| `tailwindcss` ^3.4.17 | 原子化 CSS |
| `autoprefixer` + `postcss` | CSS 兼容性处理 |
| `eslint` + `typescript-eslint` | 代码质量检查 |
| `babel-plugin-react-dev-locator` | 开发时组件定位 |

### 3.3 技术亮点

- **零后端依赖**: 纯前端项目，当前阶段无需任何后端服务
- **现代化工具链**: Vite 6 + React 18 + TypeScript 5.8
- **轻量状态管理**: Zustand（~1KB）替代 Redux
- **原子化样式**: Tailwind CSS 实现快速样式开发
- **暗色/亮色主题**: CSS 变量方案，无第三方主题库

---

## 4. 架构设计

### 4.1 整体架构

```
┌─────────────────────────────────────────────┐
│                  App.tsx                      │
│   Router (react-router-dom) + Layout          │
├─────────────────────────────────────────────┤
│                  Navbar                       │
│       (导航栏 - 主题切换 + 路由导航)          │
├──────────────┬──────────────────────────────┤
│              │                               │
│   Home 页面  │      Download 页面            │
│   ┌──────┐   │   ┌────────────────────┐      │
│   │URL   │   │   │ 视频信息展示 +      │      │
│   │Input │   │   │ 预览弹窗            │      │
│   ├──────┤   │   ├────────────────────┤      │
│   │History│   │   │ 视频格式面板(左)    │      │
│   │List   │   │   │ 音频格式面板(右)    │      │
│   └──────┘   │   ├────────────────────┤      │
│              │   │ 下载配置面板        │      │
│              │   │ (格式/目录/文件名)   │      │
│              │   └────────────────────┘      │
├──────────────┴──────────────────────────────┤
│              Store (Zustand)                  │
│         下载状态 + 配置 + 配置                     │
├─────────────────────────────────────────────┤
│              Mock Data 层                     │
│       VideoFormats / AudioFormats / History   │
└─────────────────────────────────────────────┘
```

### 4.2 数据流

```
用户输入 URL ──→ Zustand Store (inputUrl) ──→ 跳转 /download
                                                    │
                                                    ▼
                                          提取 Mock 视频信息
                                          展示 Video/Audio 格式
                                                    │
                                                    ▼
                                          用户选择格式 + 配置
                                                    │
                                                    ▼
                                          点击"开始下载"
                                          模拟进度条 (setInterval)
                                                    │
                                                    ▼
                                          下载完成 → 弹窗确认
                                          跳回首页
```

当前数据流为**单向模拟流程**，暂无真实的 yt-dlp 后端调用。

---

## 5. 路由与页面设计

### 5.1 路由定义

在 [App.tsx](file:///Users/obaby/Desktop/yt-dlp/yt-dlp-web/src/App.tsx) 中定义：

| 路径 | 组件 | 说明 |
|------|------|------|
| `/` | `Home` | 首页（URL 输入 + 历史记录） |
| `/download` | `Download` | 下载管理页面 |
| `/settings` | 内联 JSX | 设置页面（开发中占位） |

使用 `BrowserRouter` 实现客户端路由，顶层布局包含 `Navbar` 和内容区。

### 5.2 首页 (Home)

**文件**: [Home.tsx](file:////Users/obaby/Desktop/yt-dlp/yt-dlp-web/src/pages/Home.tsx)

功能：
- 展示应用标题和副标题
- `UrlInput` 组件：用户粘贴视频链接
- `HistoryList` 组件：查看下载历史记录

### 5.3 下载页面 (Download)

**文件**: [Download.tsx](file:///Users/obaby/Desktop/yt-dlp/yt-dlp-web/src/pages/Download.tsx)

功能：
- 返回首页按钮
- 视频封面缩略图 + 标题 + 时长信息
- 点击缩略图打开**预览弹窗**（Modal）
- `VideoFormatPanel`：视频格式选择（单选框列表）
- `AudioFormatPanel`：音频格式选择（单选框列表）
- `DownloadConfigPanel`：下载配置 + 模拟下载进度

---

## 6. 组件系统

### 6.1 组件层级树

```
App
├── Navbar
│   ├── Logo (YT)
│   ├── 主题切换按钮 (Sun/Moon)
│   └── 设置按钮
├── [Route /] Home
│   ├── UrlInput
│   │   ├── 输入框 + 清除按钮
│   │   └── 搜索按钮
│   └── HistoryList
│       └── HistoryItem × N
|─ [Route /download] Download
│   ├── 返回按钮
│   ├── 视频信息卡片（含封面/标题/时长）
│   ├── VideoFormatPanel
│   │   └── FormatItem × N (radio)
│   ├── AudioFormatPanel
│   │   └── FormatItem × N (radio)
│   ├── DownloadConfigPanel
│   │   ├── 输出格式选择 (MP4/MKV/WebM/AVI/仅音频)
│   │   ├── 输出目录输入框
│   │   ├── 文件名模板输入框
│   │   │   ├── 字幕 + 缩略图复选框
│   │   ├── 下载按钮 OR 进度条
│   │   └── 下载完成弹窗 (Modal)
│   └── 图片预览 Modal
└── [Route /settings] 占位
```

### 6.2 组件职责分析

#### Navbar（导航栏）
- 粘性定位 (`sticky top-0 + 毛玻璃效果 (`backdrop-blur-xl`)
- 负责主题切换回调
  - 负责所有页面导航跳转
- 响应式：小屏隐藏文字 Logo

#### UrlInput（URL 输入）
- 支持 Ctrl/Cmd+A 全选
- 回车键触发搜索
- 输入内容后显示清除按钮
- 无内容时搜索按钮禁用
- 搜索后将 URL 写入 Store 并跳转 `/download`

#### VideoFormatPanel / AudioFormatPanel（格式面板）
- 高度对称的组件，仅数据和图标不同
- 使用 radio 样式单选
- 选中项高亮（边框 + 背景色变化）
- 展示格式详情（分辨率/帧率/码率/编码/文件大小）
- 使用 lucide-react 图标增强可读性

#### DownloadConfigPanel（下载配置）
- **最复杂的组件**，涵盖：
  - 输出格式选择（按钮组，支持 MP4/MKV/WebM/AVI + 仅音频）
  - 输出目录输入
  - 文件名模板（使用等宽字体）
  - 复选框：下载字幕 + 下载缩略图
  - 模拟下载进度条（`setInterval` 随机增量）
  - 下载完成弹窗（含视频详情摘要）
- 状态机：`idle` → `downloading` → `completed`

#### HistoryList（历史记录）
- 展示最近下载记录列表
- 每条记录显示：状态图标（成功/失败）、标题、路径、时长、时间
- 点击某一项可将该 URL 回填至输入框

---

## 7. 状态管理

### 7.1 Zustand Store

**文件**: [store/downloadStore.ts](file:///Users/obaby/Desktop/yt-dlp/yt-dlp-web/src/store/downloadStore.ts)

使用 [Zustand](https://github.com/pmndrs/zustand) v5 实现，API 风格简洁：

```typescript
interface DownloadStore {
  currentUrl: string       // 当前正在处理的 URL（提交后存储）
  inputUrl: string         // 输入框中的 URL（实时绑定）
  selectedVideo: string | null  // 选中的视频格式 ID
  selectedAudio: string | null  // 选中的音频格式 ID
  config: DownloadConfig   // 下载配置对象
}
```

### 7.2 状态管理策略

| 策略 | 说明 |
|------|------|
| **全局单 Store** | 所有下载相关状态集中管理 |
| **不可变更新** | 使用 Zustand `set()` 结合展开运算符 |
| **部分更新** | `updateConfig()` 支持传入部分配置 |
| **一键重置** | `reset()` 恢复所有状态到默认值 |

### 7.3 与 React 状态的分工

- **全局状态**（需跨组件共享）→ Zustand Store
  - URL、格式选择、下载配置
- **局部状态**（组件内使用）→ React `useState`
  - 下载进度 (`progress`)
  - 下载状态 (`downloadState`: idle/downloading/completed)
  - 图片加载错误 (`imgError`)
  - 弹窗显隐 (`showPreview`)

---

8. 数据层设计

### 8.1 现状：Mock 数据

**文件**: [data/mockData.ts](file:///Users/obaby/Desktop/yt-dlp/yt-dlp-web/src/data/mockData.ts)

当前处于**纯 Mock 数据阶段**，完全没有后端 API 调用**。

| 数据 | 内容 |
|------|------|
| `mockVideoFormats` | 6 种视频格式（360p ~ 1080p60 HDR） |
| `mockAudioFormats` | 5 种音频格式（AAC 128k ~ Opus 50k） |
| `mockHistory` | 5 条下载记录（4 成功 + 1 失败） |
| `mockVideoInfo` | 视频标题、时长、缩略图 URL |

Mock 数据模拟了真实的 yt-dlp 输出格式，包括：
- 格式 ID（137, 136, 140 等与 YouTube 真实 ID 对应）
- 编码格式（avc1, vp9, mp4a, opus）
- 视频/音频分离选择

### 8.2 未来后端集成预期

基于当前架构，未来接入真实 yt-dlp 后端的可行方案：

```
前端请求 ──→ 后端 API ──→ yt-dlp CLI 调用 ──→ 返回结果
```

预期 API 接口：
- `POST /api/parse` - 解析 URL，返回视频信息和可用格式
- `POST /api/download` - 发起下载任务
- `GET /api/status/:id` - 查询下载进度
- `GET /api/history` - 获取历史记录

---

## 9. 样式系统与主题

### 9.1 方案概述

采用 **Tailwind CSS 3 + CSS 变量 + 暗色/亮色主题** 的三层样式架构。

### 9.2 CSS 变量主题

**文件**: [index.css](file:///Users/obaby/Desktop/yt-dlp/yt-dlp-web/src/index.css)

| CSS 变量 | 亮色模式 | 暗色模式 | 用途 |
|----------|----------|----------|------|
| `--bg-primary` | `#FFFFFF` | `#1A1A2E` | 主背景 |
| `--bg-secondary` | `#F5F5F7` | `#16213E` | 次要背景 |
| `--bg-card` | `#FFFFFF` | `#1E2A4A` | 卡片背景 |
| `--text-primary` | `#1D1D1F` | `#E8E8ED` | 主要文字 |
| `--text-secondary` | `#86868B` | `#9CA3AF` | 次要文字 |
| `--text-tertiary` | `#B0B0B8` | `#6B7280` | 辅助文字 |
| `--border-color` | `#E5E5EA` | `#2D3A5A` | 边框颜色 |
| `--accent` | `#3B82F6` | `#60A5FA` | 强调色（蓝色） |
| `--success` | `#10B981` | `#34D399` | 成功色（绿色） |
| `--error` | `#EF4444` | `#F87171` | 错误色（红色） |

### 9.3 主题切换

**文件**: [hooks/useTheme.ts](file:///Users/obaby/Desktop/yt-dlp/yt-dlp-web/src/hooks/useTheme.ts)

- 初始化检测 `localStorage` → 系统偏好 (`prefers-color-scheme`)
- CSS 变量通过 `.dark` class 切换
- 切换结果持久化到 `localStorage`

### 9.4 Tailwind 自定义配置

**文件**: [tailwind.config.js](file:///Users/obaby/Desktop/yt-dlp/yt-dlp-web/tailwind.config.js)

- **暗色模式**: `"class"` 策略（手动控制）
- **自定义颜色**: `accent`、`surface` 系列
- **自定义字体**: 优先中文（PingFang SC / Noto Sans SC / Microsoft YaHei）
- **自定义动画**: `fade-in`（淡入）、`slide-up`（上滑）

### 9.5 组件样式约定

在 `index.css` 中定义的组件层样式：

```css
.card        → 圆角卡片（rounded-2xl + 阴影 + 边框）
.card-hover  → 卡片悬浮效果（阴影加深 + 上移）
.btn-primary → 主按钮（accent 背景 + 缩放反馈）
.btn-ghost   → 幽灵按钮（hover 背景变暗）
```

组件内使用 `cn()` 工具函数合并 Tailwind 类名：

```typescript
// clsx + tailwind-merge 组合
cn('base-classes', condition && 'conditional-classes')
```

---

## 10. 类型系统

### 10.1 TypeScript 配置

**文件**: [tsconfig.json](file:///Users/obaby/Desktop/yt-dlp/yt-dlp-web/tsconfig.json)

| 配置项 | 值 | 说明 |
|--------|------|------|
| `strict` | `false` | 宽松模式 |
| `target` | `ES2020` | 编译目标 |
| `jsx ` | `react-jsx` | React 17+ JSX 转换 |
| `moduleResolution` | `bundler` | 现代模块解析 |
| `paths` | `@/*` → `./src/*` | 路径别名 |

### 10.2 类型定义

**文件**: [types/index.ts](file:///Users/obaby/Desktop/yt-dlp/yt-dlp-web/src/types/index.ts)

```typescript
// 视频格式
interface VideoFormat {
  id: string          // 格式标识 (如 '137')
  resolution: string  // 分辨率 (如 '1920x1080')
  fps: number         // 帧率
  filesize: string    // 文件大小 (如 '285.3 MiB')
  tbr: string         // 总比特率
  vcodec: string  c   // 视频编码
  note: string        // 人可读描述 (如 '1080p')
}

// 音频格式
interface AudioFormat {
  id: string
  bitrate: string     // 音频比特率
  filesize: string
  acodec: string      // 音频编码
  note: string
}

// 下载记录
interface DownloadRecord {
  id: string
  title: string
  url: string
  filePath: string    // 本地存路径
  duration: string    // 视频时长
  status: 'success' | 'failed'  // 下载状态
  downloadedAt: string  // 下载时间
}

// 下载配置
interface DownloadConfig {
  outputDir: string         // 输出目录
  outputFormat: string      // 输出容器格式
  filenameTemplate: string  // 文件名模板 (yt-dlp 语法)
  subtitleEnabled: boolean  // 是否下载字幕
  thumbnailEnabled: boolean // 是否下载缩略图
  audioOnly: boolean        // 仅提取音频
}
```

---

## 11. 构建工具链

### 11.1 Vite 配置

**文件**: [vite.config.ts](file:///Users/obaby/Desktop/yt-dlp/yt-dlp-web/vite.config.ts)

- **插件**:
  - `@vitejs/plugin-react` + Babel（含 Babel `react-dev-locator` 用于开发时组件定位）
  - `vite-plugin-trae-solo-badge`（右下角 Trae 品牌徽章，仅生产环境）
  - `vite-tsconfig-paths`（支持 `@/` 路径别名）
- **构建配置**: `sourcemap: 'hidden'`（生产环境隐藏源码映射）

### 11.2 脚本命令

| 命令 | 说明 |
|------|------|
| `npm run dev` | 启动开发服务器（Vite HMR） |
| `npm run build` | 类型检查 (`tsc -b`) + 生产构建 |
| `npm run preview` | 预览生产构建 |
| `npm run lint` | ESLint 检查 |
| `npm run check` | TypeScript 类型检查（不输出文件） |

### 11.3 代码质量

- **ESLint** 9.x + `typescript-eslint` + `eslint-plugin-react-hooks`
- **宽松的 TS 配置**: `strict: false`，适合快速原型开发
- **无单元测试**: 当前项目没有任何测试文件

---

## 12. 总结与建议

### 12.1 项目现状评估

| 维度 | 评价 |
|------|------|
| **UI/UX 设计** | 良好，风格统一，响应式适配，视觉精致 |
| **代码组织** | 较好，组件职责清晰，目录结构合理 |
| **技术选型** | 现代化，React 18 + Vite 6 + Zustand + Tailwind |
| **后端集成** | 未开始，全部使用 Mock 数据 |
| **测试覆盖** | 无测试 |
| **类型安全** | 中等（`strict: false`） |
| **可访问性** | 基础（原生语义化元素 + 键盘支持待完善） |

### 12.2 主要优势

1. **清晰的组件化设计**: 组件职责单一，关注点分离良好
2. **优秀的视觉设计**: 暗色/亮色双主题、响应式布局、动画过度
3. **现代化的工具链**: Vite 6 HMR 开发体验极佳
4. **轻量状态管理**: Zustand 相比 Redux 模板代码少
5. **图标系统**: lucide-react 提供统一高质量的图标

### 12.3 改进建议

| 优先级 | 建议 | 说明 |
|--------|------|------|
| **高** | 接入真实后端 API | 连接 yt-dlp CLI，替换 Mock 数据 |
| **高** | 添加加载状态 | 为解析、下载过程添加 loading/error 处理 |
| **中** | 启用 TypeScript Strict | 提升类型安全性 |
| **中** | 添加单元测试 | 至少覆盖 Store 逻辑和工具函数 |
| **中** | 增加无障碍支持 | aria 标签、键盘导航、焦点管理 |
| **中** | 添加国际化 (i18n) | 文本硬编码，未做多语言处理 |
| **中** | 下载管理增强 | 多任务 | 当前仅支持单任务顺序下载 |
| **低** | 添加 E2E 测试 | Playwright/Cypress 模拟完整下载流程 |
| **低** | 持续集成 | GitHub Actions 自动化构建 + 测试 |

### 12.4 技术栈小结

| 领域 | 技术选型 |
|------|----------|
| 框架 | React 18 |
| 语言 | TypeScript 5.8 |
| 构建 | Vite 6 |
| 路由 | React Router DOM v7 |
| 状态管理 | Zustand 5 |
| 样式 | Tailwind CSS 3 + CSS 变量 |
| 图标 | lucide-react |
| 工具函数 | clsx + tailwind-merge |
| 代码检查 | ESLint 9 + typescript-eslint |
| 开发插件 | react-dev-locator |
| 后端状态 | 未接入（Mock 数据阶段） |