# 运维指南

## 1. 部署环境要求
- **操作系统**: Linux (推荐 Ubuntu 20.04+), Windows Server, macOS
- **Node.js**: v18+
- **内存**: >= 1GB (推荐 2GB+)
- **磁盘空间**: >= 10GB (取决于生成的图片数量)

## 2. 日常维护

### 2.1 日志查看
- **应用日志**: 查看 Next.js 启动输出或 pm2 日志。
- **数据库日志**: 查看 `prisma` 相关日志（如配置了 query log）。

### 2.2 数据备份
- **SQLite**: 定期备份 `prisma/dev.db` 文件。
  ```bash
  cp prisma/dev.db prisma/backups/dev_$(date +%Y%m%d).db
  ```
- **图片备份**: 定期备份 `public/uploads` 目录。
  ```bash
  tar -czvf backups/uploads_$(date +%Y%m%d).tar.gz public/uploads
  ```

### 2.3 数据恢复
- **SQLite**: 将备份文件覆盖回 `prisma/dev.db`。
- **图片**: 解压备份文件到 `public/uploads`。

## 3. 故障排除

### 3.1 无法启动
- 检查端口是否被占用 (默认 3000)。
- 检查 `DATABASE_URL` 环境变量是否正确。
- 检查 `node_modules` 是否完整，尝试重新 `npm install`。

### 3.2 图片无法加载
- 检查 `public/uploads` 目录是否存在且有读写权限。
- 检查图片 URL 是否正确（是否包含域名或相对路径）。
- 检查 Next.js 的 `images.remotePatterns` 配置是否允许该域名。

### 3.3 生成失败
- 检查 AI 服务商 API Key 是否有效。
- 检查网络连接是否正常（部分服务商需配置代理）。
- 查看后端日志获取详细错误信息。

## 4. 更新升级
1. 拉取最新代码: `git pull`
2. 安装依赖: `npm install`
3. 迁移数据库: `npx prisma migrate deploy`
4. 重启服务: `npm restart` 或 `pm2 restart promptree`
