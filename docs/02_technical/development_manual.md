# 开发部署手册

## 1. 环境要求
- **Node.js**: v18.17.0 或更高版本
- **包管理器**: npm, yarn, pnpm (推荐 pnpm)
- **数据库**: SQLite (默认), PostgreSQL/MySQL (可选，需修改 Prisma Schema)

## 2. 本地开发

### 2.1 克隆项目
```bash
git clone https://github.com/your-username/promptree.git
cd promptree
```

### 2.2 安装依赖
```bash
npm install
# 或
pnpm install
```

### 2.3 数据库初始化
```bash
# 生成 Prisma Client
npx prisma generate

# 迁移数据库 (创建表结构)
npx prisma migrate dev --name init
```

### 2.4 启动开发服务器
```bash
npm run dev
# 或
pnpm dev
```
访问 http://localhost:3000

## 3. 生产部署

### 3.1 构建项目
```bash
npm run build
```

### 3.2 启动生产服务
```bash
npm start
```
默认端口为 3000。可通过 `PORT` 环境变量修改。

### 3.3 Docker 部署 (推荐)

创建 `Dockerfile`:
```dockerfile
FROM node:18-alpine AS base

# Install dependencies only when needed
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
RUN npm run build

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app
ENV NODE_ENV production
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE 3000
ENV PORT 3000
CMD ["node", "server.js"]
```

构建并运行:
```bash
docker build -t promptree .
docker run -p 3000:3000 promptree
```

## 4. 注意事项
- **图片存储**: 默认存储在 `public/uploads`。Docker 部署时需挂载此目录以持久化保存生成的图片。
- **数据库**: SQLite 文件默认位于 `prisma/dev.db`。Docker 部署时同样需挂载持久化卷，或者修改 `schema.prisma` 使用外部 PostgreSQL/MySQL 数据库。
- **环境变量**: 
  - `DATABASE_URL`: 数据库连接串
  - `NEXTAUTH_SECRET`: (如果使用了 NextAuth) 会话加密密钥
