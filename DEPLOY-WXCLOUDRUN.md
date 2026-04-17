# 挣两钱er 后端部署到微信云托管

## 使用目录

微信云托管部署目录使用：

```text
D:\worker\cfirst\backend
```

这个目录已经包含云托管需要的核心文件：

- `index.js`
- `package.json`
- `Dockerfile`
- `container.config.json`

## 1. 创建云托管服务

1. 打开微信云托管控制台
2. 创建服务
3. 服务名建议填写：

```text
zheng-liang-qian-er-api
```

4. 部署方式选择“本地代码上传”或“代码仓库部署”
5. 上传目录选择：

```text
backend
```

## 2. 配置环境变量

在微信云托管后台给服务配置以下环境变量：

```text
DB_HOST=你的 MySQL 地址
DB_PORT=3306
DB_USER=你的数据库用户名
DB_PASSWORD=你的数据库密码
DB_NAME=steady_sidejob
DB_POOL_LIMIT=10
```

## 3. 初始化数据库

建表脚本位置：

```text
backend/src/db/schema.sql
```

初始化脚本位置：

```text
backend/src/db/init.js
```

建议先在本地或云主机执行一次初始化，再部署云托管服务。

本地执行命令：

```powershell
cd D:\worker\cfirst\backend
& 'C:\Program Files\nodejs\node.exe' 'C:\Program Files\nodejs\node_modules\npm\bin\npm-cli.js' install
& 'C:\Program Files\nodejs\node.exe' 'C:\Program Files\nodejs\node_modules\npm\bin\npm-cli.js' run db:init
```

## 4. 小程序切换到云托管请求

修改文件：

```text
miniprogram/app.js
```

把下面这段：

```js
requestMode: "local",
cloudEnvId: "",
cloudService: "zheng-liang-qian-er-api"
```

改成：

```js
requestMode: "cloud",
cloudEnvId: "你的云开发环境 ID",
cloudService: "zheng-liang-qian-er-api"
```

## 5. 前端请求模式

当前前端已支持两种模式：

- `local`
  使用 `wx.request` 访问本地或外部 HTTP/HTTPS 接口
- `cloud`
  使用 `wx.cloud.callContainer` 访问微信云托管服务

## 6. 上线前检查

1. 云托管服务部署成功
2. `/api/health` 可以正常返回
3. MySQL 白名单允许云托管访问
4. 小程序 `requestMode` 已切到 `cloud`
5. `cloudEnvId` 与实际云环境一致
6. `cloudService` 与云托管服务名一致
