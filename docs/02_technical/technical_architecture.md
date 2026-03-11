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
- **数据库**: PostgreSQL (生产环境推荐) / SQLite (开发环境兼容)
- **缓存**: Redis (用于缓存配置、项目列表等热点数据)
- **对象存储**: S3 兼容存储 (AWS S3, MinIO, R2 等，用于存储生成的图片和参考图)
- **工具库**: `jszip` (打包下载), `date-fns` (日期处理), `sharp` (图片处理)

## 2. 系统架构

### 2.1 目录结构
```
promptree/
├── app/                  # Next.js App Router 页面与 API
│   ├── api/              # 后端接口 (RESTful)
│   ├── projects/         # 项目详情页
│   ├── settings/         # 设置页
│   ├── login/            # 登录页
│   ├── layout.tsx        # 全局布局
│   └── page.tsx          # 首页
├── components/           # React 组件
│   ├── ui/               # 基础 UI 组件 (Shadcn)
│   ├── VersionTree.tsx   # 版本树组件
│   ├── ImageList.tsx     # 图片列表组件
│   ├── ProjectOverview.tsx # 全览模式组件
│   └── ...
├── lib/                  # 工具函数 (prisma, redis, s3, utils)
├── prisma/               # 数据库 Schema
├── public/               # 静态资源
├── store/                # Zustand 状态管理
└── docs/                 # 项目文档
```

### 2.2 数据模型 (Prisma Schema)

#### Project (项目)
- `id`: UUID
- `title`: 项目名称
- `description`: 项目描述
- `createdAt`: 创建时间
- `updatedAt`: 更新时间
- `versions`: 关联的版本列表

#### Version (版本/节点)
- `id`: UUID
- `projectId`: 所属项目 ID
- `parentId`: 父版本 ID (自关联，形成树状结构)
- `prompt`: 提示词
- `config`: JSON 存储生成参数 (provider, model, width, height, referenceImages, etc.)
- `images`: 关联生成的图片
- `note`: 版本备注

#### Image (图片)
- `id`: UUID
- `versionId`: 所属版本 ID
- `url`: 图片路径 (S3 URL 或本地路径)
- `sizeKB`: 文件大小
- `width`: 图片宽度
- `height`: 图片高度

#### AIConfig (配置)
- `id`: UUID
- `name`: 配置名称
- `provider`: 服务商标识 (openai, gemini, grsai, aiping, custom 等)
- `apiKey`: 密钥
- `baseUrl`: 接口地址
- `models`: 支持的模型列表 (JSON)
- `isDefault`: 是否为默认配置

## 3. 核心流程

### 3.1 版本树构建
前端通过递归组件 `TreeNode` 渲染树状结构。数据从后端获取扁平列表，在前端组装成树。支持全览模式 (`ProjectOverview`)，以平铺方式展示所有版本节点及其图片。

### 3.2 图片生成流程
1. **配置选择**: 用户选择服务商配置和模型。
2. **参数设置**: 设置分辨率、比例、数量，可选上传参考图。
3. **请求发起**: 前端发送 POST 请求到 `/api/generate`。
4. **后端处理**:
   - 验证 Session (访客模式拦截)。
   - 读取配置信息 (优先从 Redis 缓存读取)。
   - 构造 AI 服务商请求 (支持文生图/图生图)。
   - 调用 AI 接口获取图片数据 (Base64 或 URL)。
5. **存储处理**:
   - 将图片数据上传至 S3 存储 (或本地 `/uploads` 作为降级)。
   - 在数据库创建 `Image` 记录。
   - 更新版本的图片计数。
6. **响应返回**: 返回图片信息，前端自动刷新列表。

### 3.3 访客模式
通过 `middleware.ts` 和后端 API 层的 Session 验证机制实现。
- **读操作**: 允许未登录用户访问 GET 接口 (如获取项目、版本、图片)。
- **写操作**: 拦截 POST/PUT/DELETE 接口，返回 401 Unauthorized。
- **前端控制**: 根据 `isLoggedIn` 状态禁用相关按钮 (新建、生成、删除)。

## 4. 性能优化
- **Redis 缓存**: 缓存 AI 配置信息、热门项目列表，减少数据库查询。
- **S3 存储**: 分离静态资源存储，减轻应用服务器压力，支持 CDN 加速。
- **图片懒加载**: 使用 `next/image` 组件，自动处理 WebP 格式和尺寸优化。
- **数据库查询**: 列表页仅查询必要字段，详情页按需加载；使用 Prisma 的 `include` 和 `select` 优化查询。
- **组件懒加载**: 使用 `next/dynamic` 动态加载重量级组件 (如全览模式、图表库)。
