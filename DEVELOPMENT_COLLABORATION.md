# WSL与Windows协同开发指南

## 工作分工

### WSL环境（Linux子系统）
- 代码编写和重构
- 依赖管理和包管理
- 构建和单元测试
- 静态分析和类型检查
- 文档生成

### Windows环境
- 真机设备测试（Android/iOS）
- 相机和硬件API测试
- 生产构建和发布
- 本地调试
- 性能分析

## 协同流程

### 1. 日常开发流程
1. WSL端：进行代码开发、重构和构建测试
2. WSL端：提交代码到本地仓库
3. Windows端：拉取最新代码并进行设备测试
4. Windows端：如有问题，反馈到WSL端进行修复
5. 两端定期同步（每天至少一次）

### 2. Git工作流
- WSL端：feature分支开发
- Windows端：device-test分支进行设备测试
- 定期合并到master分支

### 3. 环境配置同步
确保两个环境的配置一致：
- .env文件仅包含占位符，不包含敏感信息
- package.json保持同步
- 依赖版本保持一致

## 工具链集成

### WSL端
- 代码编辑：可通过Windows VS Code连接WSL
- 构建测试：npm run build, npm run dev
- 代码质量：ESLint, TypeScript检查

### Windows端
- 设备测试：capacitor run android/ios
- 调试工具：Chrome DevTools, Xcode, Android Studio
- 发布构建：capacitor build

## 通信协议

### 代码注释约定
- 在代码中注明"WSL_DEV"表示此功能在WSL中开发
- 注明"WIND_TEST"表示此功能需要在Windows中测试

### 提交信息规范
- feat(wsl): 在WSL中开发的新功能
- fix(wind): 在Windows中发现并修复的bug
- test(device): 设备测试相关更新

## 状态同步

### 每日同步检查点
- 早上：同步master分支
- 中午：同步feature分支
- 晚上：合并当天开发成果

### 问题跟踪
- 使用GitHub Issues跟踪跨环境问题
- 记录环境特定的问题标签

## 紧急情况处理

### 如果WSL端出现问题
1. 暂时将开发任务转移至Windows端
2. 修复WSL环境
3. 同步代码和状态

### 如果Windows端无法测试
1. WSL端继续开发不依赖设备的功能
2. 使用模拟器作为临时替代
3. 优先修复设备测试环境

## 最佳实践

1. 频繁提交小的变更，便于跨环境调试
2. 保持两个环境的依赖版本同步
3. 详细记录环境特定的配置要求
4. 定期进行两端代码同步和集成测试