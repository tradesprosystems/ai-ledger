# WSL与Windows协同开发设置

## 环境配置

### WSL环境（Ubuntu）
- 代码开发和构建
- 运行命令: `npm run dev`, `npm run build`
- 代码编辑: 可使用 VS Code WSL 远程开发
- 依赖管理: 在WSL中运行 `npm install`

### Windows环境
- 真机设备测试
- 运行命令: `npx cap run android`, `npx cap run ios`
- 调试工具: Chrome DevTools, Android Studio, Xcode
- 发布构建

## 工作流程

### 1. 开发阶段（WSL）
```bash
# 启动开发服务器
npm run dev

# 构建测试
npm run build

# 提交代码
git add .
git commit -m "feat: 新功能描述"
git push origin main
```

### 2. 测试阶段（Windows）
```cmd
# 拉取最新代码
git pull origin main

# 安装依赖
npm install

# 在设备上运行
npx cap run android
# 或
npx cap run ios
```

## 同步机制

### 每日同步流程
1. WSL端完成代码开发和测试
2. WSL端提交代码到GitHub
3. Windows端拉取最新代码
4. Windows端进行设备测试
5. 如有问题，反馈到WSL端修复

### 紧急修复流程
1. WSL端修复问题
2. 直接提交hotfix分支
3. Windows端测试hotfix分支
4. 合并到main分支

## 注意事项

1. **敏感信息**: 不要在任何环境中提交敏感密钥到版本控制
2. **依赖同步**: 两个环境的package.json应保持一致
3. **构建测试**: WSL端确保构建通过后再提交
4. **设备测试**: 关键功能必须在Windows端的真实设备上测试

## 工具脚本

运行同步脚本：
```bash
./scripts/sync-workspace.sh
```

该脚本会自动：
- 检查当前代码状态
- 提交未保存的更改
- 拉取最新代码
- 显示当前状态

## 故障排除

### WSL构建问题
- 检查权限：`ls -la` 确认文件权限
- 清除缓存：`npm ci`

### Windows设备连接问题
- 检查USB调试是否开启
- 验证设备是否被识别：`adb devices`

### Git同步问题
- 确保两个环境都使用相同的远程仓库URL
- 使用`git status`检查本地更改状态