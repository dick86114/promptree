# 接口文档

## 1. 项目相关 (Projects)

### GET `/api/projects`
获取项目列表。

- **参数**:
  - `page`: 当前页码 (默认 1)
  - `limit`: 每页数量 (默认 12)
  - `sort`: 排序方式 (createdAt-desc, title-asc 等)
  - `search`: 搜索关键词
- **返回**:
  ```json
  {
    "data": [
      {
        "id": "uuid",
        "title": "Project Title",
        "description": "...",
        "createdAt": "...",
        "updatedAt": "...",
        "stats": { "versions": 5, "images": 20 },
        "coverImage": "url/to/image"
      }
    ],
    "metadata": { "total": 10, "page": 1, "totalPages": 1 }
  }
  ```

### GET `/api/projects/[id]`
获取单个项目详情。

- **参数**: `id` (path)
- **返回**: Project 对象

### POST `/api/projects`
创建新项目。

- **Body**: `{ "title": "New Project", "description": "..." }`
- **返回**: Project 对象

### PATCH `/api/projects/[id]`
更新项目信息。

- **Body**: `{ "title": "Updated Title", "description": "..." }`
- **返回**: Project 对象

### DELETE `/api/projects/[id]`
删除项目及所有关联数据（版本、图片、文件）。

- **返回**: `{ "success": true }`

---

## 2. 版本相关 (Versions)

### GET `/api/projects/[id]/versions`
获取项目下的所有版本节点。

- **参数**: `id` (projectId)
- **返回**: Version 对象数组 (扁平结构或树状结构，视具体实现)

### POST `/api/projects/[id]/versions`
创建新版本。

- **Body**:
  ```json
  {
    "prompt": "...",
    "parentId": "optional-uuid",
    "config": { "model": "dall-e-3", "width": 1024, "height": 1024 }
  }
  ```
- **返回**: Version 对象

### DELETE `/api/versions/[id]`
删除版本节点及其子节点和关联图片。

---

## 3. 图片相关 (Images)

### GET `/api/versions/[id]/images`
获取版本下的图片列表。

- **参数**: `id` (versionId)
- **返回**: Image 对象数组

### POST `/api/generate`
请求生成图片。

- **Body**:
  ```json
  {
    "prompt": "...",
    "versionId": "uuid",
    "configId": "optional-uuid",
    "model": "dall-e-3",
    ...configParams
  }
  ```
- **返回**: Image 对象或 `{ "error": "..." }`

### DELETE `/api/images/[id]`
删除单张图片。

---

## 4. 配置相关 (Configs)

### GET `/api/configs`
获取所有服务商配置。

### POST `/api/configs`
创建/更新配置。

- **Body**:
  ```json
  {
    "provider": "openai",
    "apiKey": "sk-...",
    "baseUrl": "...",
    "models": ["dall-e-3"]
  }
  ```
