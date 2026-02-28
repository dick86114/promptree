# Promptree 🌳

Promptree 是一个基于 Next.js 开发的 AI 绘画 Prompt 可视化管理与版本控制工具。它通过树状结构清晰地展示 Prompt 的演变历史，帮助创作者高效管理、迭代和优化 Prompt，同时提供一站式的 AI 图片生成与管理功能。

![Screenshot Placeholder](https://img.860114.xyz/promptree_1000.png)

## ✨ 核心特性

- **🌳 树状版本控制**: 直观展示 Prompt 的迭代路径，支持创建分支，轻松回溯历史。
- **🎨 多模型支持**: 集成 OpenAI (DALL-E), Gemini, Anthropic 等主流 AI 绘图接口。
- **🖼️ 图片管理**: 自动关联 Prompt 与生成图片，支持网格/列表视图、预览、批量下载。
- **⚡ 极致性能**: 基于 Next.js App Router 构建，支持图片懒加载，响应迅速。
- **🔒 安全私有**: 本地部署，数据自主掌控，支持访问密码保护。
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
