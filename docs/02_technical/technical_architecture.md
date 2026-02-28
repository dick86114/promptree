# 技术开发文档

## 1. 技术栈

### 1.1 前端
- **框架**: Next.js 14+ (App Router)
- **语言**: TypeScript
- **样式**: Tailwind CSS
- **组件库**: Shadcn UI (基于 Radix UI)
- **状态管理**: Zustand
- **数据获取**: SWR
- **图标**: Lucide React

### 1.2 后端
- **框架**: Next.js API Routes (Serverless Functions)
- **数据库 ORM**: Prisma
- **数据库**: SQLite (开发环境/轻量级部署)
- **工具库**: `jszip` (打包下载), `date-fns` (日期处理)

## 2. 系统架构

### 2.1 目录结构
```
promptree/
├── app/                  # Next.js App Router 页面与 API
│   ├── api/              # 后端接口
│   ├── projects/         # 项目详情页
│   ├── settings/         # 设置页
│   ├── layout.tsx        # 全局布局
│   └── page.tsx          # 首页
├── components/           # React 组件
│   ├── ui/               # 基础 UI 组件 (Shadcn)
│   ├── VersionTree.tsx   # 版本树组件
│   ├── ImageList.tsx     # 图片列表组件
│   └── ...
├── lib/                  # 工具函数 (prisma, utils)
├── prisma/               # 数据库 Schema
├── public/               # 静态资源 (uploads)
├── store/                # Zustand 状态管理
└── docs/                 # 项目文档
```

### 2.2 数据模型 (Prisma Schema)

#### Project (项目)
- `id`: UUID
- `title`: 项目名称
- `versions`: 关联的版本列表

#### Version (版本/节点)
- `id`: UUID
- `projectId`: 所属项目 ID
- `parentId`: 父版本 ID (自关联，形成树状结构)
- `prompt`: 提示词
- `config`: JSON 存储生成参数 (model, width, height, etc.)
- `images`: 关联生成的图片

#### Image (图片)
- `id`: UUID
- `versionId`: 所属版本 ID
- `url`: 图片路径 (本地 /uploads 或远程 URL)
- `sizeKB`: 文件大小

#### AIConfig (配置)
- `provider`: 服务商标识 (openai, gemini 等)
- `apiKey`: 密钥
- `baseUrl`: 接口地址

## 3. 核心流程

### 3.1 版本树构建
前端通过递归组件 `TreeNode` 渲染树状结构。数据从后端获取扁平列表，在前端组装成树或直接由后端通过递归查询返回（目前采用扁平列表前端组装/后端层级查询结合）。

### 3.2 图片生成
1. 用户在前端选择版本节点，点击生成。
2. 前端发送请求到 `/api/generate`。
3. 后端读取对应版本的 Prompt 和 Config。
4. 后端调用配置好的 AI 服务商接口 (如 OpenAI DALL-E 3)。
5. 获取图片 URL 或 Base64，保存到本地 `public/uploads` (可选) 或直接存储 URL。
6. 数据库记录 `Image` 条目。
7. 前端通过 SWR 自动刷新图片列表。

## 4. 性能优化
- **图片懒加载**: 使用 `next/image` 组件，自动处理 WebP 格式和尺寸优化。
- **数据库查询**: 列表页仅查询必要字段，详情页按需加载。
- **文件大小缓存**: 图片文件大小在首次读取时写入数据库，减少后续 IO 操作。
