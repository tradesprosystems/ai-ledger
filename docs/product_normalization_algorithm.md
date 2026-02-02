# 商品归一化算法 (Product Canonicalization)

## 🎯 问题定义

OCR识别出来的商品名称千奇百怪：
- "2% MILK 4L"
- "Milk 2% Jug 4 Litre"
- "DAIRYLAND 2% 4L"
- "Natrel Milk 2% 4000ml"
- "牛奶 2% 4升"

**目标**: 将它们都归一化为同一个canonical_name: `"Milk 2% 4L"`

## 🔧 归一化流程 (5步法)

```
OCR原始文本
  ↓
[1] 预处理清洗
  ↓
[2] 规则标准化
  ↓
[3] 实体提取
  ↓
[4] AI语义匹配 (可选)
  ↓
[5] 用户确认
  ↓
Canonical Name
```

---

## 步骤1: 预处理清洗

### 操作
```javascript
function preprocess(text) {
  // 1. 转大写
  text = text.toUpperCase();
  
  // 2. 移除特殊字符
  text = text.replace(/[^\w\s\d%.]/g, ' ');
  
  // 3. 规范化空格
  text = text.replace(/\s+/g, ' ').trim();
  
  // 4. 数字规范化
  text = text.replace(/(\d+)\s*LITRE/gi, '$1L');
  text = text.replace(/(\d+)\s*ML/gi, '$1ML');
  text = text.replace(/(\d+)\s*KG/gi, '$1KG');
  text = text.replace(/(\d+)\s*G\b/gi, '$1G');
  
  return text;
}
```

### 示例
```
"2% MILK 4 Litre"  → "2% MILK 4L"
"Milk  2%   4L"    → "MILK 2% 4L"
"牛奶 2% 4升"       → "牛奶 2% 4L" (如果有中文处理)
```

---

## 步骤2: 规则标准化

### 使用normalization_rules表

```javascript
function applyRules(text, rules) {
  // 按优先级排序
  rules.sort((a, b) => b.priority - a.priority);
  
  for (const rule of rules) {
    if (!rule.enabled) continue;
    
    const regex = new RegExp(rule.pattern, 'gi');
    
    switch (rule.rule_type) {
      case 'brand':
        // 移除品牌名
        text = text.replace(regex, '').trim();
        break;
        
      case 'standardize':
        // 标准化术语
        text = text.replace(regex, rule.replacement);
        break;
        
      case 'unit':
        // 统一单位
        text = text.replace(regex, rule.replacement);
        break;
        
      case 'remove':
        // 移除多余内容
        text = text.replace(regex, rule.replacement);
        break;
    }
  }
  
  return text.replace(/\s+/g, ' ').trim();
}
```

### 预定义规则示例

| 优先级 | 模式 | 替换 | 类型 | 说明 |
|--------|------|------|------|------|
| 100 | `2%\s*MILK` | `Milk 2%` | standardize | 标准化描述 |
| 90 | `4\s*L(?:ITRE)?` | `4L` | unit | 统一单位 |
| 80 | `DAIRYLAND\|NATREL` | `` | brand | 移除品牌 |
| 70 | `JUG\|CARTON\|BOTTLE` | `` | remove | 移除包装词 |
| 60 | `ORGANIC` | `Organic` | standardize | 标准化修饰词 |
| 50 | `\bWHOLE\b` | `Whole` | standardize | 全脂 |

### 示例
```
"DAIRYLAND 2% MILK 4 LITRE JUG"
  → [去除品牌] "2% MILK 4 LITRE JUG"
  → [标准化] "MILK 2% 4 LITRE JUG"
  → [统一单位] "MILK 2% 4L JUG"
  → [去除包装] "MILK 2% 4L"
```

---

## 步骤3: 实体提取

### 提取关键组件

```javascript
function extractEntities(text) {
  const entities = {
    product_type: null,    // 商品类型: Milk, Bread, Eggs
    attributes: [],        // 属性: 2%, Organic, Whole
    size: null,            // 大小: 4L, 500g, 12 pack
    brand: null,           // 品牌
    unit: null             // 单位
  };
  
  // 1. 提取单位和大小
  const sizePattern = /(\d+(?:\.\d+)?)\s*(L|ML|G|KG|LB|OZ|PACK)/i;
  const sizeMatch = text.match(sizePattern);
  if (sizeMatch) {
    entities.size = sizeMatch[1];
    entities.unit = sizeMatch[2].toUpperCase();
  }
  
  // 2. 提取属性
  const attrPatterns = [
    /\d+%/,           // 2%, 1%
    /ORGANIC/i,
    /WHOLE/i,
    /SKIM/i,
    /LOW FAT/i
  ];
  
  for (const pattern of attrPatterns) {
    const match = text.match(pattern);
    if (match) {
      entities.attributes.push(match[0]);
    }
  }
  
  // 3. 提取商品类型(最难,可能需要字典)
  const productTypes = ['MILK', 'BREAD', 'EGGS', 'CHICKEN', 'BEEF', 'APPLE'];
  for (const type of productTypes) {
    if (text.includes(type)) {
      entities.product_type = type;
      break;
    }
  }
  
  return entities;
}
```

### 示例
```
"MILK 2% 4L"
→ {
    product_type: "MILK",
    attributes: ["2%"],
    size: "4",
    unit: "L",
    brand: null
  }
```

---

## 步骤4: 构建Canonical Name

### 标准格式

```
{Product Type} {Attributes} {Size}{Unit}
```

### 实现
```javascript
function buildCanonicalName(entities) {
  const parts = [];
  
  // 1. 商品类型
  if (entities.product_type) {
    parts.push(capitalize(entities.product_type));
  }
  
  // 2. 属性(排序)
  if (entities.attributes.length > 0) {
    const sorted = entities.attributes.sort();
    parts.push(...sorted);
  }
  
  // 3. 大小+单位
  if (entities.size && entities.unit) {
    parts.push(`${entities.size}${entities.unit}`);
  }
  
  return parts.join(' ');
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
}
```

### 示例
```
{ product_type: "MILK", attributes: ["2%"], size: "4", unit: "L" }
→ "Milk 2% 4L"

{ product_type: "BREAD", attributes: ["Whole Wheat"], size: "675", unit: "G" }
→ "Bread Whole Wheat 675G"
```

---

## 步骤5: 模糊匹配 (找到最接近的已存在商品)

### 相似度算法

```javascript
function findSimilarProduct(canonicalName, existingProducts) {
  const scores = existingProducts.map(product => ({
    product,
    score: calculateSimilarity(canonicalName, product.canonical_name)
  }));
  
  // 按相似度排序
  scores.sort((a, b) => b.score - a.score);
  
  // 阈值: 0.85以上认为是同一商品
  if (scores[0].score >= 0.85) {
    return scores[0].product;
  }
  
  return null;
}

function calculateSimilarity(str1, str2) {
  // Levenshtein距离
  const distance = levenshteinDistance(str1, str2);
  const maxLen = Math.max(str1.length, str2.length);
  return 1 - (distance / maxLen);
}

// 或使用更智能的方法
function calculateSmartSimilarity(str1, str2) {
  // 1. 完全匹配
  if (str1 === str2) return 1.0;
  
  // 2. Token级别匹配
  const tokens1 = new Set(str1.split(' '));
  const tokens2 = new Set(str2.split(' '));
  
  const intersection = new Set([...tokens1].filter(x => tokens2.has(x)));
  const union = new Set([...tokens1, ...tokens2]);
  
  const jaccardScore = intersection.size / union.size;
  
  // 3. 字符级别相似度
  const charScore = calculateSimilarity(str1, str2);
  
  // 加权平均
  return jaccardScore * 0.7 + charScore * 0.3;
}
```

---

## 步骤6: AI语义匹配 (可选,高级功能)

### 使用场景
- 规则无法处理的复杂情况
- 多语言商品
- 新商品首次出现

### Prompt设计

```javascript
const prompt = `
你是一个商品归一化助手。请将以下OCR识别的商品名称归一化为标准格式。

标准格式: {商品类型} {属性} {大小}{单位}
例如: "Milk 2% 4L", "Bread Whole Wheat 675G"

OCR文本: "${ocrText}"

已存在的相似商品:
${existingProducts.map((p, i) => `${i + 1}. ${p.canonical_name}`).join('\n')}

请回答:
1. 这是什么商品? (商品类型)
2. 有什么属性? (如: 2%, Organic, Whole等)
3. 大小和单位是什么?
4. 是否与已存在的商品相同? 如果是,是哪一个?

以JSON格式回答:
{
  "product_type": "...",
  "attributes": [...],
  "size": "...",
  "unit": "...",
  "canonical_name": "...",
  "matched_existing_id": "..." or null,
  "confidence": 0.0-1.0
}
`;
```

### 本地轻量模型(可选)
- 使用TensorFlow Lite / ONNX
- 训练简单分类模型
- 输入: OCR文本embedding
- 输出: product_id概率分布

---

## 完整归一化流程代码

```javascript
async function normalizeProduct(ocrText, merchantId = null) {
  // 1. 预处理
  let text = preprocess(ocrText);
  
  // 2. 应用规则
  const rules = await db.query('SELECT * FROM normalization_rules WHERE enabled = 1');
  text = applyRules(text, rules);
  
  // 3. 提取实体
  const entities = extractEntities(text);
  
  // 4. 构建候选canonical name
  const candidateName = buildCanonicalName(entities);
  
  // 5. 查找已存在的相似商品
  const existingProducts = await db.query(
    'SELECT * FROM product_catalog WHERE canonical_name LIKE ?',
    [`%${entities.product_type}%`]
  );
  
  const similarProduct = findSimilarProduct(candidateName, existingProducts);
  
  if (similarProduct && similarProduct.score >= 0.85) {
    // 找到高度匹配的商品
    return {
      product_id: similarProduct.product.id,
      canonical_name: similarProduct.product.canonical_name,
      confidence: similarProduct.score,
      matched_by: 'rule',
      is_new: false
    };
  }
  
  // 6. 如果没有找到,尝试AI匹配(可选)
  if (enableAI && similarProduct && similarProduct.score >= 0.7) {
    const aiResult = await aiSemanticMatch(ocrText, existingProducts);
    if (aiResult.confidence >= 0.85) {
      return {
        product_id: aiResult.matched_existing_id,
        canonical_name: aiResult.canonical_name,
        confidence: aiResult.confidence,
        matched_by: 'ai',
        is_new: false
      };
    }
  }
  
  // 7. 创建新商品(需要用户确认)
  return {
    product_id: null,
    canonical_name: candidateName,
    confidence: 0.6,
    matched_by: 'new',
    is_new: true,
    entities: entities,
    needs_user_confirmation: true
  };
}
```

---

## UI交互设计

### 场景1: 高置信度匹配
```
✅ 自动识别为: Milk 2% 4L
   (置信度: 95%)
   
   [确认] [修改]
```

### 场景2: 中等置信度
```
⚠️ 可能是以下商品之一:

○ Milk 2% 4L (85%相似)
○ Milk Whole 4L (72%相似)
○ 创建新商品: "Milk 2% 4000ML"

[选择]
```

### 场景3: 新商品
```
🆕 这似乎是新商品

商品类型: [Milk ▼]
属性: [2%] [+ 添加]
大小: [4] 单位: [L ▼]

标准名称: Milk 2% 4L

[保存] [取消]
```

---

## 自动学习机制

### 用户确认后自动创建别名

```javascript
async function learnFromUserConfirmation(ocrText, productId, matchedBy) {
  // 记录别名
  await db.insert('product_aliases', {
    id: generateId(),
    product_id: productId,
    alias_text: ocrText,
    confidence: matchedBy === 'user' ? 1.0 : 0.8,
    source: matchedBy,
    times_matched: 1,
    created_at: new Date().toISOString()
  });
  
  // 更新商品关键词
  const entities = extractEntities(ocrText);
  for (const attr of entities.attributes) {
    await db.insertOrIgnore('product_keywords', {
      id: generateId(),
      product_id: productId,
      keyword: attr,
      weight: 1.0,
      keyword_type: 'descriptor'
    });
  }
}
```

### 批量学习

如果多个用户都把 "DAIRYLAND 2% 4L" 确认为 "Milk 2% 4L"，系统会:
1. 增加该别名的confidence
2. 自动生成normalization_rule
3. 下次遇到类似文本直接匹配

---

## 性能优化

### 1. 缓存策略
```javascript
// LRU缓存最近归一化结果
const normalizationCache = new LRUCache(1000);

function normalizeProductCached(ocrText) {
  const cacheKey = preprocess(ocrText);
  
  if (normalizationCache.has(cacheKey)) {
    return normalizationCache.get(cacheKey);
  }
  
  const result = normalizeProduct(ocrText);
  normalizationCache.set(cacheKey, result);
  
  return result;
}
```

### 2. 批量处理
```javascript
async function normalizeReceiptItems(items) {
  // 并行处理所有items
  const results = await Promise.all(
    items.map(item => normalizeProduct(item.name))
  );
  
  return results;
}
```

### 3. 预建索引
```sql
-- 为模糊搜索创建三字母索引(trigram)
CREATE INDEX idx_product_trigram ON product_catalog 
USING gin (canonical_name gin_trgm_ops);

-- 或使用FTS(全文搜索)
CREATE VIRTUAL TABLE product_fts USING fts5(
  canonical_name,
  aliases,
  content=product_catalog
);
```

---

## 多语言支持

### 中英文商品处理

```javascript
function detectLanguage(text) {
  const chineseChars = text.match(/[\u4e00-\u9fa5]/g);
  if (chineseChars && chineseChars.length > text.length * 0.3) {
    return 'zh';
  }
  return 'en';
}

function normalizeMultilingual(ocrText) {
  const lang = detectLanguage(ocrText);
  
  if (lang === 'zh') {
    // 中文商品处理
    // 1. 翻译为英文(可选)
    // 2. 保留中文别名
    // 3. 创建双语canonical_name
  }
  
  // 继续标准流程...
}
```

### 示例
```
"牛奶 2% 4升"
→ canonical_name: "Milk 2% 4L"
→ aliases: ["牛奶 2% 4升", "牛奶 2% 4L"]
```

---

## 测试用例

```javascript
describe('Product Normalization', () => {
  test('standard milk variations', () => {
    expect(normalize("2% MILK 4L")).toBe("Milk 2% 4L");
    expect(normalize("DAIRYLAND 2% 4 LITRE")).toBe("Milk 2% 4L");
    expect(normalize("Milk 2% Jug 4L")).toBe("Milk 2% 4L");
    expect(normalize("NATREL MILK 2% 4000ML")).toBe("Milk 2% 4L");
  });
  
  test('bread variations', () => {
    expect(normalize("WHOLE WHEAT BREAD 675G")).toBe("Bread Whole Wheat 675G");
    expect(normalize("Dempster's Whole Wheat 675g")).toBe("Bread Whole Wheat 675G");
  });
  
  test('unit conversions', () => {
    expect(normalize("MILK 4000ML")).toBe("Milk 4L");
    expect(normalize("CHICKEN 1000G")).toBe("Chicken 1KG");
  });
});
```

---

## 总结

这套归一化算法的优势:
1. **渐进式智能**: 规则优先,AI辅助,用户兜底
2. **自动学习**: 用户确认后自动生成规则和别名
3. **高性能**: 缓存+索引+批量处理
4. **可扩展**: 支持新规则,新语言,新商品类型
5. **用户可控**: 始终给用户最终确认权

下一步可以实现的功能:
- 商品图片识别(更准确)
- 商家特定模板(每个商家的格式固定)
- 社区共享规则库
