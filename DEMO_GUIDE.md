# 功能演示指南 - 小票上传识别

## 应用访问

**Web 预览**：http://localhost:5176/

## 三种上传方式演示

### 1️⃣ 推荐：使用 "🧪 Mock Receipt" 演示（无需任何配置）

这是最快的方式，可以立即看到完整的小票识别和商品匹配流程。

**步骤**：
1. 打开应用：http://localhost:5176/
2. 点击顶部的 **"🧪 Mock Receipt"** 按钮
3. 页面会立即显示：
   - ✅ 商家名称：Superstore
   - ✅ 交易日期：Jan 31, 2026
   - ✅ 商品列表（2 个商品）

**显示内容**：
```
┌─────────────────────────────────────────────────────┐
│ Receipt Editor                                      │
├─────────────────────────────────────────────────────┤
│ Merchant: Superstore                                │
│ Date: Jan 31, 2026                                  │
│                                                     │
│ Items (2)                                           │
│                                                     │
│ ☐ DAIRYLAND 2% MILK 4 LITRE JUG                    │
│   AI Name: DAIRYLAND 2% MILK 4L                    │
│   $4.29 | 100% | matched by: rule                  │
│   [Match] [Edit]                                    │
│                                                     │
│ ☐ Banana 1kg                                        │
│   AI Name: Banana                                   │
│   $1.99 | 80% | matched by: ai                     │
│   [Match] [Edit]                                    │
│                                                     │
│ [Bulk Confirm All]                                  │
└─────────────────────────────────────────────────────┘
```

### 2️⃣ 使用 "📁 Upload Image" 上传本地图片

这种方式适合有现成小票图片的情况。

**前置条件**：
- 需要配置 Azure OCR (参考下一节)
- 或使用任何小票图片进行测试

**步骤**：
1. 点击 **"📁 Upload Image"** 按钮
2. 浏览器会弹出文件选择器
3. 选择本地的小票图片文件（JPG 或 PNG）
4. 显示进度：
   ```
   🔄 选择文件...
   🔄 上传到 Azure 进行识别...
   🔄 处理识别结果...
   ```
5. 识别完成后显示商品列表

**可用的测试图片**：
- 可使用任何真实小票的照片
- 或下载样本小票图片进行测试

### 3️⃣ 使用 "📷 Capture Receipt" 拍摄小票（移动设备）

这是最实用的方式，适合日常使用。

**前置条件**：
- 应用需要在真实移动设备上运行（Android/iOS）
- 需要 Capacitor 部署
- 需要配置 Azure OCR

**步骤**：
1. 部署应用到 Android 或 iOS 设备
2. 点击 **"📷 Capture Receipt"** 按钮
3. 系统相机应用打开
4. 拍摄小票照片
5. 显示进度提示
6. 识别完成后显示商品列表

**注意**：此功能在 Web 预览中不可用，会显示错误信息

## Azure OCR 配置指南

如需使用真实 OCR（相机拍摄或文件上传），需要配置 Azure。

### 配置步骤

#### 第 1 步：创建 Azure 账户
1. 访问 https://azure.microsoft.com
2. 注册免费账户（包含 $200 额度）

#### 第 2 步：创建 Form Recognizer 资源
1. Azure Portal → "创建资源"
2. 搜索 "Form Recognizer"
3. 点击 "创建"
4. 填写信息：
   - 资源组：新建或选择现有
   - 地区：选择最近的地区
   - 定价层：Free (F0) 或 Standard (S0)
5. 点击 "创建"

#### 第 3 步：获取 API 密钥
1. 等待资源创建完成
2. 点击 "转到资源"
3. 在左侧菜单选择 "Keys and Endpoint"
4. 复制以下信息：
   - **Key 1** (或 Key 2)
   - **Endpoint**

#### 第 4 步：配置应用
1. 打开项目根目录的 `.env` 文件
2. 添加或修改以下内容：
   ```env
   VITE_AZURE_OCR_ENDPOINT=https://your-resource-name.cognitiveservices.azure.com
   VITE_AZURE_OCR_KEY=your-key-here
   ```
   
   *例子*：
   ```env
   VITE_AZURE_OCR_ENDPOINT=https://myreceipt.cognitiveservices.azure.com
   VITE_AZURE_OCR_KEY=abc123def456ghi789jkl
   ```

3. 保存文件

#### 第 5 步：重启开发服务器
```bash
# 停止当前服务器（Ctrl+C）
# 重新启动
npm run dev
```

### 验证配置
1. 打开应用
2. 尝试点击 "📁 Upload Image"
3. 如果配置正确，会显示 "上传到 Azure 进行识别..."
4. 如果配置错误，会显示错误提示

## 交互功能演示

### 商品匹配（Match）

每个商品旁边有 "Match" 或 "Edit" 按钮，用于调整商品匹配。

**步骤**：
1. 点击任何商品的 "Match" 按钮
2. 弹出模态框显示：
   - 原始商品名称
   - AI 建议的规范化名称
   - 匹配置信度
   - 已有商品列表（相似度排序）

3. 三种选择：
   - **选择现有商品**：从列表中选择已有产品
   - **创建新商品**：输入新的规范化名称
   - **取消**：关闭模态框

**示例**：
```
原始名称：DAIRYLAND 2% MILK 4 LITRE JUG
↓ (自动规范化)
AI 建议：DAIRYLAND 2% MILK 4L
↓ (匹配相似产品)
建议匹配：DAIRYLAND MILK（88% 相似）

选择：
□ DAIRYLAND MILK (88%)
□ MILK PRODUCTS (72%)
□ DAIRY (65%)
或创建新：DAIRYLAND 2% MILK
```

### 批量确认（Bulk Confirm All）

用于快速确认所有商品。

**步骤**：
1. 加载小票后，顶部会出现 "Bulk Confirm All" 按钮
2. 点击按钮
3. 系统会自动：
   - 对所有未匹配的商品创建新产品
   - 保存到数据库
   - 更新 UI 状态

## 数据持久化验证

识别的小票数据会保存到本地数据库。

### 验证数据已保存

1. **打开浏览器开发者工具**（F12）
2. **检查 Storage 选项卡**
   - IndexedDB → ai-ledger
   - 应该能看到数据库表

3. **刷新页面**（F5）
4. **检查数据是否保留**
   - 之前上传的小票数据应该仍然存在

### 清除本地数据

如需重新开始：
1. 开发者工具 → Application
2. Storage → Clear site data
3. 或手动删除 IndexedDB

## 错误处理演示

### 场景 1：Azure 配置缺失

**操作**：
1. 未配置 `.env` 文件
2. 点击 "📁 Upload Image" 并选择图片

**结果**：
```
Error: Azure OCR 配置缺失，请检查 .env 文件中的
VITE_AZURE_OCR_ENDPOINT 和 VITE_AZURE_OCR_KEY
```

### 场景 2：相机不可用（Web 预览）

**操作**：
1. 在 Web 浏览器中点击 "📷 Capture Receipt"

**结果**：
```
Error: Camera not available. Please run on a mobile 
device or use file upload instead.
```

### 场景 3：文件读取失败

**操作**：
1. 选择一个损坏或过大的文件

**结果**：
```
Error: File read error
```

## 完整工作流演示

### 终端用户完整操作流程

```
1. 用户打开应用
   URL: http://localhost:5176/

2. 用户看到三个上传按钮
   - 📷 Capture Receipt（灰色，Web 不可用）
   - 📁 Upload Image（蓝色，可用）
   - 🧪 Mock Receipt（蓝色，可用）

3. 用户点击 "🧪 Mock Receipt"
   页面显示进度条（1-2 秒）
   ↓
   显示小票摘要：
   - Merchant: Superstore
   - Date: Jan 31, 2026
   
   显示商品列表：
   - DAIRYLAND 2% MILK 4L ($4.29, 100% 匹配)
   - Banana 1kg ($1.99, 80% 匹配)

4. 用户点击第一个商品的 "Match" 按钮
   弹出匹配模态框
   显示相似产品列表
   
   用户选择 "创建新商品"
   输入规范化名称
   点击 "Save" 保存

5. 用户重复步骤 4 处理其他商品（可选）

6. 用户点击 "Bulk Confirm All"
   所有商品被确认并保存
   页面更新，显示完成状态

7. 用户刷新页面
   数据仍然存在（从 SQLite 数据库加载）

8. 用户点击 "Monthly Report"（未来功能）
   显示本月的所有小票汇总
```

## 开发者工具使用

### 打开开发者工具（F12 或 Ctrl+Shift+I）

**Console 标签**：
- 显示任何 JavaScript 错误
- 显示 OCR 调试日志
- 显示数据库操作日志

```javascript
// 在 Console 中可以看到类似的日志
[OCR] Starting recognition...
[OCR] Uploaded to Azure, polling...
[OCR] Result received: {"merchant": "Superstore", ...}
[DB] Database initialized
[DB] Saved 2 items to receipt_items
```

**Network 标签**：
- 显示 HTTP 请求
- 可以看到对 Azure API 的请求
- 查看请求和响应内容

**Storage 标签**：
- IndexedDB：查看本地数据库
- LocalStorage：应用配置
- Cookies：会话信息

## 建议的演示顺序

### 快速演示（5 分钟）
1. 打开应用
2. 点击 "🧪 Mock Receipt"
3. 查看商品列表
4. 点击 "Match" 演示匹配功能
5. 点击 "Bulk Confirm All"

### 完整演示（10-15 分钟）
1. 展示三个上传方式
2. 使用 Mock Receipt 演示流程
3. 展示小票摘要显示
4. 演示商品匹配模态框
5. 展示数据持久化（刷新页面）
6. 展示浏览器开发者工具中的数据库内容

### 技术演示（20+ 分钟）
1. 讲解 Azure OCR 集成原理
2. 演示上传图片的完整流程
3. 展示代码实现（编辑器中）
4. 演示错误处理和降级方案
5. 讨论未来改进计划

## 常见问题（FAQ）

**Q：为什么 "📷 Capture Receipt" 按钮在浏览器中不工作？**  
A：相机功能需要 Capacitor 框架和真实设备。在 Web 浏览器中不可用。请使用 "📁 Upload Image" 代替。

**Q：Mock Receipt 是真实数据吗？**  
A：不是。Mock Receipt 是硬编码的示例数据，用于演示和测试。真实数据需要使用相机或文件上传。

**Q：识别失败了怎么办？**  
A：
1. 检查网络连接
2. 验证 Azure 配置
3. 确保图片清晰
4. 查看浏览器控制台错误

**Q：数据会丢失吗？**  
A：不会。数据保存在本地 SQLite 数据库中。即使关闭应用或刷新页面，数据仍然存在。清除浏览器数据时会丢失。

**Q：可以上传多张小票吗？**  
A：当前版本支持逐个上传。未来版本会支持批量上传。

**Q：可以编辑已上传的小票吗？**  
A：当前版本支持编辑商品匹配。完整的小票编辑功能计划在 Phase 2 中实现。

## 下一步

演示完成后，可以：

1. **查看代码**
   - 打开 `src/pages/ReceiptEditor.tsx` 查看主页面
   - 打开 `src/services/ocr.ts` 查看 OCR 集成
   - 打开 `src/stores/receiptStore.ts` 查看状态管理

2. **阅读文档**
   - `QUICK_REFERENCE.md` - 快速参考
   - `RECEIPT_UPLOAD_GUIDE.md` - 用户指南
   - `IMPLEMENTATION_SUMMARY.md` - 实现细节

3. **部署应用**
   - 按照 `QUICK_REFERENCE.md` 中的步骤部署到移动设备
   - 在真实环境中测试相机功能

4. **贡献和改进**
   - 提出新功能建议
   - 报告发现的问题
   - 贡献代码改进

---

祝您演示顺利！如有任何问题，请参考相关文档。
