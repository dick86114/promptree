# Promptree 🌳

Promptree 是一个基于 Next.js 开发的 AI 绘画 Prompt 可视化管理与版本控制工具。它通过树状结构清晰地展示 Prompt 的演变历史，帮助创作者高效管理、迭代和优化 Prompt，同时提供一站式的 AI 图片生成与管理功能。

![Screenshot Placeholder](https://img.860114.xyz/promptree_1000.png)

## 📅 更新日志

### Promptree v3.0 更新日志（2026/03/02）

1.  **新增 访客模式**：未登录用户可浏览公开项目与详情，体验核心功能（受限操作）。
2.  **新增 图生图支持**：支持上传参考图进行生图，满足文生图、图生图等多种创作需求。
3.  **新增 架构升级**：全面支持 PostgreSQL 数据库、Redis 缓存、S3 对象存储，性能与稳定性大幅提升。
4.  **新增 多服务商支持**：支持无限添加自定义服务提供商，兼容 OpenAI 格式接口。
5.  **新增 更多模型接入**：原生支持 Grsai、AiPing 等服务商，配置更简单。
6.  **新增 全览模式**：在项目详情页提供全览视图，一站式查看所有版本信息和生成结果。
7.  **新增 模型清单排序**：支持对模型列表进行自定义排序。
8.  **优化 交互体验**：重构图片生成按钮区域，交互逻辑更符合直觉。
9.  **优化 结果展示**：优化生成结果的图片展示，大图/小图信息一目了然。
10. **优化 批量操作**：改进图片批量管理逻辑，操作更流畅。
11. **优化 细节打磨**：修复了多处 UI/UX 问题，提升整体使用体验。

## ✨ 核心特性

- **🌳 树状版本控制**: 直观展示 Prompt 的迭代路径，支持创建分支，轻松回溯历史。
- **🎨 多模型支持**: 集成 OpenAI (DALL-E), Gemini, Anthropic, Grsai, AiPing 等主流 AI 绘图接口，支持自定义服务商。
- **🖼️ 图片管理**: 自动关联 Prompt 与生成图片，支持网格/列表视图、预览、批量下载、批量删除。
- **⚡ 极致性能**: 基于 Next.js App Router 构建，结合 Redis 缓存与 S3 存储，响应迅速。
- **🔒 安全私有**: 支持本地部署与 S3 存储，数据自主掌控，支持访问密码保护与访客模式。
- **📱 响应式设计**: 完美适配桌面端与移动端，随时随地捕捉灵感。

## 📚 项目文档

我们提供了详尽的文档以支持开发、测试与运维：

- **📁 01_规划文档**
  - [项目需求文档 (PRD)](docs/01_planning/project_requirements.md)
  - [任务工时排期表](docs/01_planning/task_schedule.md)
  - [里程碑计划表](docs/01_planning/milestones.md)

- **🔧 02_技术文档**
  - [技术架构说明](docs/02_technical/technical_architecture.md)
  - [接口文档 (API)](docs/02_technical/api_documentation.md)
  - [开发与部署手册](docs/02_technical/development_manual.md)

- **🧪 03_测试文档**
  - [测试规范](docs/03_testing/test_specification.md)
  - [测试用例](docs/03_testing/test_cases.md)
  - [测试报告](docs/03_testing/test_report.md)

- **📖 04_产品文档**
  - [用户操作手册](docs/04_product/user_manual.md)
  - [产品详细说明](docs/04_product/product_description.md)
  - [产品宣传手册](docs/04_product/marketing_brochure.md)

- **🛠️ 05_运维文档**
  - [运维指南](docs/05_operations/operations_guide.md)

## 🚀 快速开始

### 1. 环境准备
- Node.js >= 18.0.0
- npm / pnpm / yarn

### 2. 安装依赖
```bash
git clone https://github.com/your-username/promptree.git
cd promptree
npm install
# 或 pnpm install
```

### 3. 初始化数据库
```bash
npx prisma generate
npx prisma migrate dev --name init
```

### 4. 启动开发服务器
```bash
npm run dev
# 或 pnpm dev
```
访问 [http://localhost:3000](http://localhost:3000) 即可开始使用。

## 🤝 贡献指南
欢迎提交 Issue 和 Pull Request！请参考 [开发手册](docs/02_technical/development_manual.md) 了解更多细节。

## 📄 许可证
[MIT License](LICENSE)
