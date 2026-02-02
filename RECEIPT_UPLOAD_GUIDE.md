# 小票上传和识别指南

## 功能概述

Receipt Editor 现已支持三种小票上传方式：

### 1. 📷 Capture Receipt（相机拍摄）
- 使用设备相机直接拍摄小票
- 自动上传到 Azure Form Recognizer 进行 OCR 识别
- **前提条件**：Capacitor 需要相机权限

**流程**：
```
点击 "📷 Capture Receipt" 
→ 启动相机 
→ 拍摄小票 
→ 上传 Azure OCR 
→ 显示识别结果和商品列表
```

### 2. 📁 Upload Image（文件上传）
- 从设备存储选择小票图片文件
- 支持 JPG、PNG 等常见图片格式
- 自动上传到 Azure Form Recognizer 进行识别

**流程**：
```
点击 "📁 Upload Image" 
→ 打开文件选择器 
→ 选择小票图片 
→ 上传 Azure OCR 
→ 显示识别结果和商品列表
```

### 3. 🧪 Mock Receipt（示例小票）
- 用于测试和演示
- 加载预设的示例小票数据
- 无需相机或 Azure 配置

**流程**：
```
点击 "🧪 Mock Receipt" 
→ 加载示例数据 
→ 立即显示商品列表
```

## Azure OCR 配置

如果要使用真实小票识别（相机或文件上传），需要配置 Azure Form Recognizer：

### 1. 在 `.env` 文件中设置凭证：

```env
VITE_AZURE_OCR_ENDPOINT=https://your-resource-name.cognitiveservices.azure.com
VITE_AZURE_OCR_KEY=your-api-key
```

### 2. 获取凭证步骤：

1. 在 Azure Portal 创建 "Form Recognizer" 资源
2. 获取资源的 **Endpoint** 和 **Key**
3. 复制到 `.env` 文件

### 3. 验证配置：

应用启动时，如果相机或文件上传会检查环境变量。如果缺失，会显示错误提示。

## OCR 识别结果

识别成功后，会显示：

```
┌─────────────────────────────────────────┐
│ Merchant: Superstore                    │
│ Date: Jan 31, 2026                      │
│                                         │
│ Items (2)                               │
│ ├─ DAIRYLAND 2% MILK 4L                 │
│ │  └─ $4.29 | 100% | matched by: rule   │
│ │     [Edit] [Match] [Delete]           │
│ │                                       │
│ └─ Banana 1kg                           │
│    └─ $1.99 | 85% | matched by: ai     │
│       [Edit] [Match] [Delete]          │
│                                        │
│ [Bulk Confirm All] [Delete Selected]  │
└─────────────────────────────────────────┘
```

## 识别过程状态

上传时会显示进度提示：

| 状态 | 说明 |
|------|------|
| 启动相机... | 打开相机应用 |
| 上传到 Azure 进行识别... | 发送图片到 Azure Form Recognizer |
| 处理识别结果... | 解析 Azure 返回的数据 |
| 完成 | 识别成功，显示商品列表 |

如果出现错误（如网络问题或 Azure 配置缺失），会显示：
```
Error: Azure OCR 配置缺失，请检查 .env 文件...
```

## 商品匹配和规范化

识别后的每个商品会自动进行：

1. **名称规范化**：
   - 去除特殊字符和多余空格
   - 标准化品牌名称
   - 提取数量和单位

2. **产品匹配**：
   - 与本地产品目录比对（Levenshtein 相似度）
   - 显示匹配置信度（0-100%）
   - 显示匹配来源（`rule`、`ai`、`new`）

3. **用户确认**：
   - 点击 `[Match]` 按钮修改商品匹配
   - 选择已有商品或创建新商品
   - 批量确认所有商品

## 工作流示例

### 完整小票处理流程

1. **上传**：点击 "📷 Capture Receipt" 拍摄小票
   
2. **识别**：显示进度条，等待 Azure OCR 识别（通常 5-15 秒）

3. **查看结果**：显示商家名称、日期、商品列表

4. **匹配商品**（可选）：
   - 大多数商品会自动匹配
   - 点击 `[Match]` 调整不准确的匹配
   - 选择已有商品或创建新商品

5. **批量确认**：点击 `[Bulk Confirm All]` 快速确认所有商品

6. **数据保存**：商品信息保存到 SQLite 数据库

## 数据结构

识别到的商品信息包括：

```typescript
interface ReceiptItem {
  id: string;                    // 唯一标识
  name: string;                  // OCR 识别的原始名称
  ai_name: string;              // 规范化后的名称
  ai_amount: number;            // OCR 识别的价格
  quantity: number;             // 数量（默认 1）
  unit_price: number;           // 单价
  product_id?: string;          // 关联的产品 ID（匹配后）
  product_confidence: number;   // 匹配置信度（0-100）
  product_matched_by?: string;  // 匹配方式：'rule'|'ai'|'new'|'user'
}
```

所有数据保存在本地 SQLite 数据库中：
- `receipts` - 小票基本信息
- `receipt_items` - 小票商品
- `product_catalog` - 产品目录
- `product_aliases` - 产品别名记录

## 常见问题

### Q: Azure OCR 识别失败，显示 "配置缺失"
**A**: 检查 `.env` 文件中是否正确配置了 `VITE_AZURE_OCR_ENDPOINT` 和 `VITE_AZURE_OCR_KEY`

### Q: 相机按钮不工作
**A**: 
- 确认应用有相机权限（Capacitor 需要系统级权限）
- 在 Android/iOS 设备上运行（Web 预览不支持相机）

### Q: 识别结果不准确
**A**:
- 确保小票拍摄清晰，文字可读
- 避免拍摄过倾斜或过暗的小票
- 尝试用 "📁 Upload Image" 上传已保存的清晰图片

### Q: 批量确认后数据没有保存
**A**: 数据已保存到本地 SQLite，会在 Monthly Report 中显示

## 相关文件

- `src/pages/ReceiptEditor.tsx` - 主页面组件
- `src/services/ocr.ts` - Azure OCR 集成
- `src/services/camera.ts` - 相机拍摄
- `src/stores/receiptStore.ts` - 状态管理
- `src/ai/normalize.ts` - 商品规范化
- `src/db/init.ts` - 数据库操作

## 下一步

- [ ] 实现实际的 Azure OCR API 测试
- [ ] 添加小票图片预览
- [ ] 支持批量上传多张小票
- [ ] 添加小票编辑功能（修改日期、商家等）
- [ ] 集成价格比较功能
