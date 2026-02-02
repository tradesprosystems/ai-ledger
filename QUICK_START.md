# 🚀 快速开始指南

## 5 分钟快速上手

### 1️⃣ 启动应用

```bash
npm run dev
```

打开浏览器：**http://localhost:5176/**

### 2️⃣ 立即体验（无需配置）

点击页面顶部的 **"🧪 Mock Receipt"** 按钮

看到商品列表立即出现！

### 3️⃣ 交互体验

- 点击 **"[Match]"** 按钮测试商品匹配
- 点击 **"Bulk Confirm All"** 批量确认
- 刷新页面验证数据持久化

## 功能三板斧

| 按钮 | 功能 | 何时使用 |
|------|------|--------|
| 📷 Capture | 用相机拍摄 | 有移动设备 |
| 📁 Upload | 从文件上传 | 有小票图片 |
| 🧪 Mock | 示例演示 | 快速体验 |

## 配置 Azure OCR（可选）

### 只需 3 步

1. **获取凭证**
   - Azure Portal → Form Recognizer
   - 复制 Endpoint 和 Key

2. **配置应用**
   ```env
   VITE_AZURE_OCR_ENDPOINT=https://your-resource.cognitiveservices.azure.com
   VITE_AZURE_OCR_KEY=your-key
   ```

3. **重启应用**
   ```bash
   npm run dev
   ```

现在可以上传真实小票！

## 核心特性速览

### ✨ 智能识别
- 自动识别商家、日期、商品
- 与 Azure OCR 深度集成
- 本地相似度匹配

### 💾 本地存储
- SQLite 数据库
- 离线可用
- 数据永久保存

### 🎯 商品匹配
- 自动推荐相似商品
- 手动确认选择
- 学习用户偏好

### 📊 批量操作
- 快速批量确认
- 批量编辑日期/分类
- 选择和删除

## 关键文件位置

```
src/
  pages/ReceiptEditor.tsx           ← 主页面
  services/ocr.ts                   ← Azure 集成
  stores/receiptStore.ts            ← 状态管理
  db/init.ts                        ← 数据库

.env                                ← 配置文件
docs/                               ← 项目文档
```

## 常用命令

```bash
# 启动开发服务器
npm run dev

# 构建生产版本
npm run build

# 预览生产构建
npm run preview

# 添加 Android 支持
npx cap add android

# 添加 iOS 支持
npx cap add ios
```

## 遇到问题？

### 问题 1：相机按钮不工作
**解决**：相机只在移动设备上可用，改用 "📁 Upload Image"

### 问题 2：Azure 配置错误
**解决**：检查 `.env` 文件中的 Endpoint 和 Key

### 问题 3：数据没有保存
**解决**：刷新页面后应该能看到数据（保存在 SQLite）

## 了解更多

| 想了解 | 查看文件 |
|--------|--------|
| 用户使用指南 | `RECEIPT_UPLOAD_GUIDE.md` |
| 快速 API 参考 | `QUICK_REFERENCE.md` |
| 完整实现细节 | `IMPLEMENTATION_SUMMARY.md` |
| 演示流程 | `DEMO_GUIDE.md` |
| 项目状态 | `PROJECT_STATUS.md` |

## 下一步

- [ ] 在 Web 上测试所有功能
- [ ] 配置 Azure OCR（可选）
- [ ] 上传真实小票体验
- [ ] 阅读其他文档了解详情
- [ ] 部署到移动设备（可选）

---

就这么简单！开始探索吧 🎉

有问题？查看完整文档或查看 `DEMO_GUIDE.md` 的故障排查部分。
