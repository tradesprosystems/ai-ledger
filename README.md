# 🧾 AI Ledger - 智能小票管理系统

智能小票识别和财务管理系统，支持相机拍摄、文件上传、Azure OCR 识别。

## ✨ 核心功能

- 📷 **相机拍摄** - 直接使用设备相机
- 📁 **文件上传** - 从本地选择小票图片  
- 🧠 **AI 识别** - 集成 Azure Form Recognizer
- 💾 **本地存储** - SQLite 数据库
- 🎯 **商品匹配** - 智能相似度推荐
- 📊 **数据分析** - 月度报告和趋势

## 🚀 快速开始

### 最快体验（5 分钟）

```bash
npm install
npm run dev
# 打开 http://localhost:5176/
# 点击 "🧪 Mock Receipt" 立即看到演示
```

### 配置 Azure OCR（可选）

```env
# .env 文件
VITE_AZURE_OCR_ENDPOINT=https://your-resource.cognitiveservices.azure.com
VITE_AZURE_OCR_KEY=your-api-key
```

详见 [RECEIPT_UPLOAD_GUIDE.md](RECEIPT_UPLOAD_GUIDE.md#azure-ocr-配置)

## 📚 文档导航

| 文档 | 内容 | 适用人群 |
|------|------|--------|
| [QUICK_START.md](QUICK_START.md) | 5 分钟快速上手 | 新用户 |
| [RECEIPT_UPLOAD_GUIDE.md](RECEIPT_UPLOAD_GUIDE.md) | 完整用户指南 | 最终用户 |
| [QUICK_REFERENCE.md](QUICK_REFERENCE.md) | API 快速参考 | 开发者 |
| [IMPLEMENTATION_SUMMARY.md](IMPLEMENTATION_SUMMARY.md) | 实现细节 | 技术团队 |
| [DEMO_GUIDE.md](DEMO_GUIDE.md) | 演示流程和脚本 | 产品团队 |
| [CHANGELOG.md](CHANGELOG.md) | 版本更新日志 | 维护者 |
| [PROJECT_STATUS.md](PROJECT_STATUS.md) | 项目完整状态 | 项目经理 |
| [FINAL_SUMMARY.md](FINAL_SUMMARY.md) | 最终成果总结 | 管理层 |

## 🏗️ 技术栈

- **框架**：React 19 + TypeScript 5
- **构建**：Vite 7
- **移动**：Capacitor 8
- **数据库**：SQLite + capacitor-community/sqlite
- **状态**：Zustand 5
- **OCR**：Azure Form Recognizer

## 📦 快速命令

```bash
# 开发
npm run dev           # 启动开发服务器
npm run build         # 生产构建
npm run preview       # 预览生产构建

# 移动应用
npx cap add android   # 添加 Android 平台
npx cap add ios       # 添加 iOS 平台
npx cap open android  # 打开 Android Studio
npx cap open ios      # 打开 Xcode
```

## 📁 项目结构

```
src/
  pages/              # 页面组件
  components/         # 可复用组件
  services/          # API 和工具
  stores/            # Zustand 状态管理
  ai/                # AI 功能（规范化等）
  db/                # 数据库
docs/                # 项目文档
```

详见 [PROJECT_STATUS.md](PROJECT_STATUS.md#-项目结构)

## 🎯 三种上传方式

| 方式 | 📷 相机 | 📁 文件 | 🧪 示例 |
|------|--------|--------|--------|
| Web 可用 | ❌ | ✅ | ✅ |
| 移动可用 | ✅ | ✅ | ✅ |
| 需要配置 | 是 | 是 | 否 |
| 响应速度 | 5-15s | 5-15s | 即时 |

## 💡 关键特性

- ✅ **智能识别**：Levenshtein 相似度 + LRU 缓存
- ✅ **本地优先**：SQLite 离线存储
- ✅ **渐进增强**：Web 预览可用，移动完整支持
- ✅ **类型安全**：TypeScript 100% 覆盖
- ✅ **生产就绪**：完整文档 + 错误处理

## 🔧 配置

### 环境变量

创建 `.env` 文件：

```env
# Azure Form Recognizer 配置
VITE_AZURE_OCR_ENDPOINT=https://your-resource.cognitiveservices.azure.com
VITE_AZURE_OCR_KEY=your-api-key
```

### TypeScript

严格类型检查已启用，推荐使用 VS Code + Pylance 扩展

## 🧪 测试

开发环境中 Mock Receipt 功能无需任何配置即可使用：

1. 点击 **"🧪 Mock Receipt"** 按钮
2. 立即看到示例小票和商品列表
3. 测试商品匹配和批量确认功能

## 🚢 部署

### Web 部署

```bash
npm run build
# dist/ 目录中的文件可部署到 Netlify、Vercel 等
```

### 移动应用

```bash
# Android
npx cap add android
npx cap open android
# 在 Android Studio 中构建和部署

# iOS
npx cap add ios
npx cap open ios
# 在 Xcode 中构建和部署
```

## 🐛 常见问题

**Q：相机按钮在浏览器中不工作？**  
A：相机功能需要 Capacitor 和真实设备。Web 预览中请使用 "📁 Upload Image"。

**Q：如何获得 Azure 凭证？**  
A：查看 [RECEIPT_UPLOAD_GUIDE.md](RECEIPT_UPLOAD_GUIDE.md#azure-ocr-配置)

**Q：数据保存在哪里？**  
A：保存在本地 SQLite 数据库中，刷新页面后仍然存在。

**Q：可以离线使用吗？**  
A：可以。本地查询和操作完全离线。OCR 识别需要网络连接。

## 📊 项目状态

**版本**：0.2.0  
**状态**：✅ 生产就绪  
**最后更新**：2026-01-31

查看 [PROJECT_STATUS.md](PROJECT_STATUS.md) 了解详细状态

## 🤝 贡献

欢迎贡献代码！请遵循以下步骤：

1. 创建功能分支 (`git checkout -b feature/amazing-feature`)
2. 提交变更 (`git commit -m 'Add amazing feature'`)
3. 推送到分支 (`git push origin feature/amazing-feature`)
4. 创建 Pull Request

## 📄 许可证

MIT License

## 📞 支持

- 📖 查看 [QUICK_START.md](QUICK_START.md) 快速开始
- 💬 遇到问题？查看 [DEMO_GUIDE.md](DEMO_GUIDE.md) 的故障排查部分
- 🔍 需要更多信息？查看其他文档

---

**开始使用**：`npm run dev` → 访问 `http://localhost:5176/` 

**点击 "🧪 Mock Receipt" 立即体验！** 🚀
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```
