# 快速参考 - 小票上传功能

## 三个上传按钮对比

| 功能 | 📷 Capture Receipt | 📁 Upload Image | 🧪 Mock Receipt |
|------|------------------|-----------------|-----------------|
| **适用场景** | 移动设备拍摄 | 已有小票图片 | 测试演示 |
| **需要相机** | ✅ 是 | ❌ 否 | ❌ 否 |
| **需要 Azure** | ✅ 是 | ✅ 是 | ❌ 否 |
| **Web 可用** | ❌ 否 | ✅ 可 | ✅ 可 |
| **实时性** | ⭐ 最高 | ⭐⭐ 中 | ⭐⭐⭐ 立即 |
| **识别时间** | 5-15秒 | 5-15秒 | 即时 |

## API 流程

### Capture Receipt 流程
```
点击按钮 → Camera.getPhoto() → 图片 URI → recognizeReceipt() → 
Azure Form Recognizer → 轮询结果 → parseAzureResponse() → 
OcrResult → loadOcrResult() → 显示商品列表
```

### Upload Image 流程
```
点击按钮 → File chooser → FileReader.readAsDataURL() → Data URL → 
recognizeReceipt() → Azure Form Recognizer → 轮询结果 → 
parseAzureResponse() → OcrResult → loadOcrResult() → 显示商品列表
```

### Mock Receipt 流程
```
点击按钮 → 返回硬编码 OcrResult → loadOcrResult() → 显示商品列表
```

## 关键数据结构

### OcrResult
```typescript
interface OcrResult {
  merchant: string;           // 商家名称
  date: string;              // 日期 (ISO format)
  items: OcrItem[];          // 商品列表
}

interface OcrItem {
  name: string;              // 商品名称
  amount: number;            // 金额
  quantity: number;          // 数量
}
```

### ReceiptItem (存储在 Store)
```typescript
interface ReceiptItem {
  id: string;
  name: string;              // OCR 原始名称
  ai_name: string;           // 规范化名称
  ai_amount: number;         // OCR 识别的价格
  quantity: number;
  unit_price: number;
  product_id?: string;       // 关联产品 ID
  product_confidence: number;// 匹配置信度 (0-100)
  product_matched_by?: string;// 匹配方式: 'rule'|'ai'|'new'|'user'
}
```

## 环境变量配置

### `.env` 文件
```env
VITE_AZURE_OCR_ENDPOINT=https://your-resource-name.cognitiveservices.azure.com
VITE_AZURE_OCR_KEY=your-api-key
```

### 获取凭证步骤
1. Azure Portal → 创建 "Form Recognizer" 资源
2. 资源 → Keys and Endpoint
3. 复制 Endpoint 和 Key 到 `.env`
4. 重启开发服务器

## UI 组件

### ReceiptEditor.tsx
```tsx
// 三个上传按钮
<button onClick={handleUploadFromCamera}>📷 Capture Receipt</button>
<button onClick={handleUploadFromFile}>📁 Upload Image</button>
<button onClick={handleMockUpload}>🧪 Mock Receipt</button>

// 进度显示
{ocrProgress && (
  <div className="ocr-progress">
    <div className="spinner"></div>
    <p>{ocrProgress}</p>
  </div>
)}

// 小票摘要
{receipt && (
  <section className="receipt-summary">
    <div className="summary-row">
      <span className="label">Merchant:</span>
      <span className="value">{receipt.ai_merchant}</span>
    </div>
  </section>
)}

// 商品列表
{items.length > 0 && (
  <section className="items-section">
    <h2 className="section-title">Items ({items.length})</h2>
    <ul className="items-list">
      {items.map((item) => (
        <li key={item.id} className="item-row">
          {/* 商品项... */}
        </li>
      ))}
    </ul>
  </section>
)}
```

## 错误处理

### 相机错误
```typescript
try {
  const imagePath = await captureReceipt();
} catch (err) {
  setOcrProgress(`Error: ${err.message}`);
}
```

### Azure 错误
```typescript
try {
  const ocrResult = await recognizeReceipt(imagePath);
} catch (err) {
  // 显示: "Azure OCR 配置缺失..."
  // 或: "Azure OCR API 调用失败..."
}
```

### 文件读取错误
```typescript
try {
  reader.readAsDataURL(file);
} catch (err) {
  setOcrProgress(`Error: File read error`);
}
```

## 状态管理 (Zustand)

### useReceiptStore 方法
```typescript
// 加载 OCR 结果
await loadOcrResult(ocrResult);

// 确认单个商品
await confirmItem({ 
  itemId: string, 
  chosenProductId?: string, 
  canonicalName?: string, 
  confidence: number 
});

// 创建新产品并关联
await createProductAndAssign(itemId, canonicalName);

// 批量确认所有商品
await bulkConfirmAll();
```

## 数据库操作

### 异步获取数据库
```typescript
// 新方式：自动等待初始化
const db = await getDbAsync();
if (db) {
  await db.query('SELECT * FROM product_catalog');
}
```

### 插入操作
```typescript
await db.run(
  'INSERT INTO product_aliases (id, product_id, alias_text) VALUES (?, ?, ?)',
  [id, productId, aliasText]
);
```

### 查询操作
```typescript
const result = await db.query('SELECT * FROM product_catalog');
const items = result.values || [];
```

## CSS 类

### 进度显示
```css
.ocr-progress {
  display: flex;
  gap: 12px;
  padding: 20px;
  background: #f0f9ff;
  border-radius: 8px;
}

.spinner {
  width: 20px;
  height: 20px;
  border: 3px solid #bfdbfe;
  border-top-color: #0369a1;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
```

### 小票摘要
```css
.receipt-summary {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 16px;
}

.summary-row {
  display: flex;
  justify-content: space-between;
  padding: 6px 0;
}

.summary-row .label {
  font-weight: 600;
  color: #475569;
}

.summary-row .value {
  color: #0f172a;
}
```

## 关键函数

### recognizeReceipt(imagePath: string): Promise<OcrResult>
- 接收图片 URI（相机返回）或 Data URL（文件上传）
- 调用 Azure Form Recognizer API
- 轮询获取结果（最多 30 次）
- 解析并返回 OcrResult

### captureReceipt(): Promise<string>
- 打开系统相机
- 返回拍摄照片的 URI
- Web 预览中会抛出错误

### loadOcrResult(ocrResult: OcrResult): Promise<void>
- 规范化商品名称
- 从数据库查询相似产品
- 更新 Zustand Store
- 自动等待数据库初始化

## 完整工作流代码示例

### 相机拍摄流程
```typescript
const handleUploadFromCamera = async () => {
  setLoading(true);
  setOcrProgress('启动相机...');
  try {
    // 1. 启动相机
    const imagePath = await captureReceipt();
    
    // 2. 上传到 Azure OCR
    setOcrProgress('上传到 Azure 进行识别...');
    const ocrResult = await recognizeReceipt(imagePath);
    
    // 3. 加载结果
    setOcrProgress('处理识别结果...');
    await loadOcrResult(ocrResult);
    
    // 4. 完成
    setOcrProgress('');
    await loadCatalogAndRules();
  } catch (err) {
    setOcrProgress(`Error: ${err.message}`);
  } finally {
    setLoading(false);
  }
};
```

## 性能优化建议

- 实现图片压缩（在上传前）
- 缓存已识别的商品匹配结果
- 使用 Service Worker 离线支持
- 批量上传多张小票
- 预加载产品目录到内存

## 测试命令

```bash
# 启动开发服务器
npm run dev

# 构建生产版本
npm run build

# 构建后预览
npm run preview

# 添加 Capacitor 平台
npx cap add android
npx cap add ios
```

## 相关文件位置

```
src/
  pages/
    ReceiptEditor.tsx              # 主页面
    ReceiptEditor.css              # 页面样式
    OcrProcessing.tsx              # 进度页面
  services/
    ocr.ts                         # Azure OCR 集成
    camera.ts                      # 相机拍摄
  stores/
    receiptStore.ts                # Zustand 状态管理
  db/
    init.ts                        # 数据库初始化
  ai/
    normalize.ts                   # 商品规范化

.env                               # 环境变量配置
.env.local                         # 本地覆盖配置
```

## 故障排查

### 相机不工作
- ✅ 检查运行环境（必须是移动设备或 Capacitor）
- ✅ 检查浏览器权限
- ✅ 使用 "📁 Upload Image" 替代

### Azure 认证失败
- ✅ 检查 `.env` 中的 ENDPOINT 和 KEY
- ✅ 验证 API KEY 是否过期
- ✅ 检查 Azure 资源是否已启用
- ✅ 尝试在 Portal 测试 API

### 识别结果为空
- ✅ 确保图片清晰可读
- ✅ 避免拍摄过倾斜或过暗的小票
- ✅ 尝试上传高分辨率图片

### 数据没有保存
- ✅ 检查浏览器开发者工具中的 SQLite
- ✅ 检查数据库初始化是否完成
- ✅ 查看浏览器控制台错误信息

### 商品匹配不准确
- ✅ 手动编辑商品名称
- ✅ 点击 "[Match]" 按钮选择正确的产品
- ✅ 创建新产品（系统会记住别名）
