# 价格比较功能 - 完整实现指南

## 🎯 功能概述

价格比较功能让用户能够:
1. **横向比较**: 同一商品在不同商家的价格
2. **纵向分析**: 追踪商品价格随时间的变化趋势
3. **通胀监控**: 了解个人购物篮的通胀率
4. **价格提醒**: 在价格变化时及时通知

---

## 📋 实现路线图

### Phase 1: 基础设施 (1-2周)

#### Week 1: 数据库扩展
- [ ] 创建新表结构
  - [ ] product_catalog
  - [ ] product_aliases
  - [ ] merchant_products
  - [ ] price_history
  - [ ] normalization_rules
- [ ] 扩展现有表
  - [ ] receipt_items添加product_id等字段
- [ ] 创建视图
  - [ ] v_product_latest_prices
  - [ ] v_product_price_comparison
  - [ ] v_price_trends
- [ ] 创建触发器
  - [ ] 自动更新统计数据
  - [ ] 自动记录价格历史

#### Week 2: 商品归一化核心
- [ ] 实现预处理函数
- [ ] 实现规则引擎
- [ ] 实现实体提取
- [ ] 实现相似度匹配
- [ ] 初始化normalization_rules数据

### Phase 2: 商品归一化UI (1周)

#### Week 3: 用户交互
- [ ] 在小票审核页添加商品归一化提示
- [ ] 实现商品选择/确认界面
- [ ] 实现新商品创建界面
- [ ] 实现学习反馈机制

### Phase 3: 横向价格比较 (1-2周)

#### Week 4: 横向比较核心
- [ ] 实现价格查询API
- [ ] 实现商家价格排序
- [ ] 计算节省金额
- [ ] 生成购买建议

#### Week 5: 横向比较UI
- [ ] 商家价格条组件
- [ ] 价格排名展示
- [ ] 筛选和排序功能
- [ ] 省钱提示卡片

### Phase 4: 价格趋势 (1周)

#### Week 6: 趋势分析
- [ ] 实现趋势查询API
- [ ] 计算环比/同比
- [ ] 生成图表数据
- [ ] 实现趋势图组件
- [ ] 添加统计摘要

### Phase 5: 通胀分析 (1周)

#### Week 7: 通胀监控
- [ ] 计算购物篮通胀率
- [ ] 生成涨价排行榜
- [ ] 对比官方CPI(可选)
- [ ] 实现通胀分析UI

### Phase 6: 价格提醒 (1周)

#### Week 8: 提醒功能
- [ ] 实现price_alerts表
- [ ] 价格提醒条件检查
- [ ] 通知发送机制
- [ ] 提醒管理UI

### Phase 7: 优化与完善 (1-2周)

#### Week 9-10: 性能优化
- [ ] 添加缓存层
- [ ] 优化查询性能
- [ ] 批量处理优化
- [ ] AI模型集成(可选)

---

## 🛠️ 详细实现步骤

### 步骤1: 数据库迁移

```javascript
// migrations/001_add_price_comparison.js
export async function up(db) {
  // 创建product_catalog表
  await db.exec(`
    CREATE TABLE product_catalog (
      id TEXT PRIMARY KEY,
      canonical_name TEXT NOT NULL,
      category_id TEXT,
      unit TEXT,
      unit_size REAL,
      brand TEXT,
      aliases TEXT,
      avg_price REAL,
      min_price REAL,
      max_price REAL,
      last_price REAL,
      last_seen_at TEXT,
      times_purchased INTEGER DEFAULT 0,
      created_at TEXT,
      updated_at TEXT,
      UNIQUE(canonical_name, brand, unit_size)
    );
  `);
  
  // 创建索引
  await db.exec(`
    CREATE INDEX idx_product_catalog_canonical 
    ON product_catalog(canonical_name);
  `);
  
  // ... 其他表的创建
  
  // 扩展receipt_items表
  await db.exec(`
    ALTER TABLE receipt_items ADD COLUMN product_id TEXT;
    ALTER TABLE receipt_items ADD COLUMN product_confidence REAL;
    ALTER TABLE receipt_items ADD COLUMN product_matched_by TEXT;
    ALTER TABLE receipt_items ADD COLUMN unit_price REAL;
  `);
  
  // 创建视图
  await db.exec(`
    CREATE VIEW v_product_latest_prices AS
    SELECT 
      pc.id as product_id,
      pc.canonical_name,
      ph.price as latest_price,
      ph.merchant_id,
      m.canonical_name as merchant_name,
      ph.date as price_date
    FROM product_catalog pc
    LEFT JOIN price_history ph ON pc.id = ph.product_id
    LEFT JOIN merchants m ON ph.merchant_id = m.id
    WHERE ph.date = (
      SELECT MAX(date) 
      FROM price_history 
      WHERE product_id = pc.id
    );
  `);
  
  // 创建触发器
  await db.exec(`
    CREATE TRIGGER trg_update_product_stats
    AFTER INSERT ON price_history
    BEGIN
      UPDATE product_catalog
      SET 
        avg_price = (SELECT AVG(price) FROM price_history WHERE product_id = NEW.product_id),
        min_price = (SELECT MIN(price) FROM price_history WHERE product_id = NEW.product_id),
        max_price = (SELECT MAX(price) FROM price_history WHERE product_id = NEW.product_id),
        last_price = NEW.price,
        last_seen_at = NEW.date,
        times_purchased = times_purchased + 1,
        updated_at = datetime('now')
      WHERE id = NEW.product_id;
    END;
  `);
}

export async function down(db) {
  // 回滚逻辑
  await db.exec('DROP TRIGGER IF EXISTS trg_update_product_stats;');
  await db.exec('DROP VIEW IF EXISTS v_product_latest_prices;');
  await db.exec('DROP TABLE IF EXISTS product_catalog;');
  // ...
}
```

### 步骤2: 商品归一化服务

```javascript
// src/services/ProductNormalizationService.js
class ProductNormalizationService {
  constructor(db) {
    this.db = db;
  }
  
  /**
   * 归一化商品名称
   */
  async normalize(ocrText, merchantId = null) {
    // 1. 预处理
    const preprocessed = this.preprocess(ocrText);
    
    // 2. 应用规则
    const rules = await this.db.query(
      'SELECT * FROM normalization_rules WHERE enabled = 1 ORDER BY priority DESC'
    );
    const normalized = this.applyRules(preprocessed, rules);
    
    // 3. 提取实体
    const entities = this.extractEntities(normalized);
    
    // 4. 构建候选名称
    const candidateName = this.buildCanonicalName(entities);
    
    // 5. 查找相似商品
    const similarProducts = await this.findSimilarProducts(candidateName);
    
    if (similarProducts.length > 0 && similarProducts[0].score >= 0.85) {
      // 高置信度匹配
      return {
        product_id: similarProducts[0].id,
        canonical_name: similarProducts[0].canonical_name,
        confidence: similarProducts[0].score,
        matched_by: 'rule',
        is_new: false,
        suggestions: similarProducts.slice(1, 3)
      };
    }
    
    if (similarProducts.length > 0 && similarProducts[0].score >= 0.70) {
      // 中等置信度,需要用户确认
      return {
        product_id: null,
        canonical_name: candidateName,
        confidence: similarProducts[0].score,
        matched_by: 'suggest',
        is_new: false,
        suggestions: similarProducts,
        needs_user_confirmation: true
      };
    }
    
    // 新商品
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
  
  /**
   * 预处理文本
   */
  preprocess(text) {
    // 转大写
    text = text.toUpperCase();
    
    // 移除特殊字符
    text = text.replace(/[^\w\s\d%.]/g, ' ');
    
    // 规范化空格
    text = text.replace(/\s+/g, ' ').trim();
    
    // 单位标准化
    text = text.replace(/(\d+)\s*LITRE?S?/gi, '$1L');
    text = text.replace(/(\d+)\s*ML/gi, '$1ML');
    text = text.replace(/(\d+)\s*KG/gi, '$1KG');
    text = text.replace(/(\d+)\s*G\b/gi, '$1G');
    
    return text;
  }
  
  /**
   * 应用规则
   */
  applyRules(text, rules) {
    for (const rule of rules) {
      const regex = new RegExp(rule.pattern, 'gi');
      
      switch (rule.rule_type) {
        case 'brand':
          text = text.replace(regex, '').trim();
          break;
        case 'standardize':
          text = text.replace(regex, rule.replacement);
          break;
        case 'unit':
          text = text.replace(regex, rule.replacement);
          break;
        case 'remove':
          text = text.replace(regex, rule.replacement);
          break;
      }
    }
    
    return text.replace(/\s+/g, ' ').trim();
  }
  
  /**
   * 提取实体
   */
  extractEntities(text) {
    const entities = {
      product_type: null,
      attributes: [],
      size: null,
      unit: null,
      brand: null
    };
    
    // 提取单位和大小
    const sizePattern = /(\d+(?:\.\d+)?)\s*(L|ML|G|KG|LB|OZ|PACK)/i;
    const sizeMatch = text.match(sizePattern);
    if (sizeMatch) {
      entities.size = sizeMatch[1];
      entities.unit = sizeMatch[2].toUpperCase();
    }
    
    // 提取属性
    const attrPatterns = [
      /\d+%/,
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
    
    // 提取商品类型(使用字典)
    const productTypes = ['MILK', 'BREAD', 'EGGS', 'CHICKEN', 'BEEF', 'APPLE', 'BANANA'];
    for (const type of productTypes) {
      if (text.includes(type)) {
        entities.product_type = type;
        break;
      }
    }
    
    return entities;
  }
  
  /**
   * 构建标准名称
   */
  buildCanonicalName(entities) {
    const parts = [];
    
    if (entities.product_type) {
      parts.push(this.capitalize(entities.product_type));
    }
    
    if (entities.attributes.length > 0) {
      parts.push(...entities.attributes.sort());
    }
    
    if (entities.size && entities.unit) {
      parts.push(`${entities.size}${entities.unit}`);
    }
    
    return parts.join(' ');
  }
  
  /**
   * 查找相似商品
   */
  async findSimilarProducts(candidateName) {
    const products = await this.db.query(`
      SELECT * FROM product_catalog
      WHERE canonical_name LIKE ?
    `, [`%${candidateName.split(' ')[0]}%`]);
    
    const scored = products.map(product => ({
      ...product,
      score: this.calculateSimilarity(candidateName, product.canonical_name)
    }));
    
    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }
  
  /**
   * 计算相似度
   */
  calculateSimilarity(str1, str2) {
    const tokens1 = new Set(str1.split(' '));
    const tokens2 = new Set(str2.split(' '));
    
    const intersection = new Set([...tokens1].filter(x => tokens2.has(x)));
    const union = new Set([...tokens1, ...tokens2]);
    
    return intersection.size / union.size;
  }
  
  /**
   * 首字母大写
   */
  capitalize(text) {
    return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
  }
  
  /**
   * 用户确认后学习
   */
  async learnFromConfirmation(ocrText, productId, matchedBy) {
    // 创建别名
    await this.db.insert('product_aliases', {
      id: this.generateId(),
      product_id: productId,
      alias_text: ocrText,
      confidence: matchedBy === 'user' ? 1.0 : 0.8,
      source: matchedBy,
      times_matched: 1,
      created_at: new Date().toISOString()
    });
    
    // 提取并保存关键词
    const entities = this.extractEntities(ocrText);
    for (const attr of entities.attributes) {
      await this.db.insertOrIgnore('product_keywords', {
        id: this.generateId(),
        product_id: productId,
        keyword: attr,
        weight: 1.0,
        keyword_type: 'descriptor'
      });
    }
  }
  
  generateId() {
    return `prod_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

export default ProductNormalizationService;
```

### 步骤3: 价格查询服务

```javascript
// src/services/PriceComparisonService.js
class PriceComparisonService {
  constructor(db) {
    this.db = db;
  }
  
  /**
   * 横向价格比较
   */
  async compareByMerchant(productId, timeRangeDays = 30) {
    const result = await this.db.query(`
      SELECT 
        pc.id as product_id,
        pc.canonical_name,
        mp.merchant_id,
        m.canonical_name as merchant_name,
        mp.last_price,
        mp.avg_price,
        mp.min_price,
        mp.max_price,
        mp.last_seen_at,
        mp.times_purchased,
        -- 计算相对最低价的差异
        mp.last_price - MIN(mp.last_price) OVER () as price_diff_from_min,
        -- 排名
        RANK() OVER (ORDER BY mp.last_price) as price_rank
      FROM product_catalog pc
      JOIN merchant_products mp ON pc.id = mp.product_id
      JOIN merchants m ON mp.merchant_id = m.id
      WHERE pc.id = ?
        AND mp.last_seen_at > date('now', '-' || ? || ' days')
      ORDER BY mp.last_price ASC
    `, [productId, timeRangeDays]);
    
    return {
      product_id: productId,
      product_name: result[0]?.canonical_name,
      merchants: result.map(r => ({
        merchant_id: r.merchant_id,
        merchant_name: r.merchant_name,
        current_price: r.last_price,
        avg_price: r.avg_price,
        min_price: r.min_price,
        max_price: r.max_price,
        last_seen: r.last_seen_at,
        purchase_count: r.times_purchased,
        price_diff_from_min: r.price_diff_from_min,
        rank: r.price_rank,
        is_best_price: r.price_rank === 1
      })),
      best_merchant: result[0]?.merchant_name,
      potential_savings: result.length > 1 
        ? result[result.length - 1].last_price - result[0].last_price 
        : 0
    };
  }
  
  /**
   * 价格趋势分析
   */
  async getPriceTrend(productId, months = 12) {
    const result = await this.db.query(`
      SELECT 
        strftime('%Y-%m', date) as year_month,
        AVG(price) as avg_price,
        MIN(price) as min_price,
        MAX(price) as max_price,
        COUNT(*) as purchase_count
      FROM price_history
      WHERE product_id = ?
        AND date >= date('now', '-' || ? || ' months')
      GROUP BY year_month
      ORDER BY year_month ASC
    `, [productId, months]);
    
    // 计算环比和同比
    const withChanges = result.map((row, index) => {
      const prev = result[index - 1];
      const yearAgo = result.find(r => {
        const current = new Date(row.year_month + '-01');
        const check = new Date(r.year_month + '-01');
        return (current - check) / (1000 * 60 * 60 * 24 * 365) >= 0.95 
            && (current - check) / (1000 * 60 * 60 * 24 * 365) <= 1.05;
      });
      
      return {
        ...row,
        mom_change: prev ? row.avg_price - prev.avg_price : null,
        mom_change_pct: prev ? ((row.avg_price - prev.avg_price) / prev.avg_price) * 100 : null,
        yoy_change: yearAgo ? row.avg_price - yearAgo.avg_price : null,
        yoy_change_pct: yearAgo ? ((row.avg_price - yearAgo.avg_price) / yearAgo.avg_price) * 100 : null
      };
    });
    
    return {
      product_id: productId,
      time_series: withChanges,
      summary: {
        current_price: withChanges[withChanges.length - 1]?.avg_price,
        avg_price: result.reduce((sum, r) => sum + r.avg_price, 0) / result.length,
        min_price: Math.min(...result.map(r => r.min_price)),
        max_price: Math.max(...result.map(r => r.max_price)),
        latest_mom: withChanges[withChanges.length - 1]?.mom_change_pct,
        latest_yoy: withChanges[withChanges.length - 1]?.yoy_change_pct
      }
    };
  }
  
  /**
   * 通胀分析
   */
  async calculateInflation(months = 12) {
    // 获取用户常购商品
    const frequentProducts = await this.db.query(`
      SELECT 
        product_id,
        COUNT(*) as purchase_count,
        SUM(price) as total_spent
      FROM price_history
      WHERE date >= date('now', '-' || ? || ' months')
      GROUP BY product_id
      HAVING purchase_count >= 3
      ORDER BY purchase_count DESC
    `, [months]);
    
    // 计算每个商品的价格变化
    const inflationData = await Promise.all(
      frequentProducts.map(async (fp) => {
        const trend = await this.getPriceTrend(fp.product_id, months);
        return {
          product_id: fp.product_id,
          purchase_count: fp.purchase_count,
          yoy_inflation: trend.summary.latest_yoy || 0
        };
      })
    );
    
    // 加权平均通胀率
    const totalPurchases = inflationData.reduce((sum, d) => sum + d.purchase_count, 0);
    const weightedInflation = inflationData.reduce((sum, d) => {
      return sum + (d.yoy_inflation * d.purchase_count / totalPurchases);
    }, 0);
    
    return {
      weighted_inflation_rate: weightedInflation,
      basket_size: frequentProducts.length,
      top_inflators: inflationData
        .sort((a, b) => b.yoy_inflation - a.yoy_inflation)
        .slice(0, 10),
      deflators: inflationData
        .filter(d => d.yoy_inflation < 0)
        .sort((a, b) => a.yoy_inflation - b.yoy_inflation)
    };
  }
}

export default PriceComparisonService;
```

### 步骤4: React组件示例

```jsx
// src/components/PriceComparison/MerchantPriceBar.jsx
import { motion } from 'framer-motion';

function MerchantPriceBar({ merchant, isLowestPrice, maxPrice }) {
  const barWidth = (merchant.current_price / maxPrice) * 100;
  
  return (
    <motion.div
      className="merchant-price-bar"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="merchant-header">
        <div className="merchant-info">
          <img src={merchant.logo} alt={merchant.merchant_name} />
          <span className="merchant-name">{merchant.merchant_name}</span>
        </div>
        {isLowestPrice && (
          <span className="best-price-badge">🏆 最低价</span>
        )}
      </div>
      
      <div className="price-display">
        <span className="primary-price">${merchant.current_price.toFixed(2)}</span>
        {merchant.unit_price && (
          <span className="unit-price">${merchant.unit_price.toFixed(2)}/L</span>
        )}
      </div>
      
      <div className="price-bar-container">
        <motion.div
          className={`price-bar ${isLowestPrice ? 'best' : ''}`}
          initial={{ width: 0 }}
          animate={{ width: `${barWidth}%` }}
          transition={{ duration: 0.5, delay: 0.2 }}
        />
        <span className="percentage">{merchant.rank}位</span>
      </div>
      
      <div className="metadata">
        <span className="last-seen">
          上次购买: {formatRelativeTime(merchant.last_seen)}
        </span>
        {merchant.price_diff_from_min > 0 && (
          <span className="price-diff">
            贵 ${merchant.price_diff_from_min.toFixed(2)}
          </span>
        )}
      </div>
    </motion.div>
  );
}

export default MerchantPriceBar;
```

---

## 🧪 测试策略

### 单元测试
```javascript
describe('ProductNormalizationService', () => {
  test('normalize standard milk names', async () => {
    const service = new ProductNormalizationService(db);
    
    const test Cases = [
      { input: '2% MILK 4L', expected: 'Milk 2% 4L' },
      { input: 'DAIRYLAND 2% 4 LITRE', expected: 'Milk 2% 4L' },
      { input: 'Natrel Milk 2% 4000ML', expected: 'Milk 2% 4L' }
    ];
    
    for (const tc of testCases) {
      const result = await service.normalize(tc.input);
      expect(result.canonical_name).toBe(tc.expected);
    }
  });
});
```

### 集成测试
```javascript
describe('Price Comparison Flow', () => {
  test('complete price comparison workflow', async () => {
    // 1. 创建小票
    const receipt = await createTestReceipt();
    
    // 2. OCR识别
    const items = await ocrService.process(receipt.image_path);
    
    // 3. 商品归一化
    for (const item of items) {
      const normalized = await normalizationService.normalize(item.name);
      item.product_id = normalized.product_id;
    }
    
    // 4. 记录价格
    await priceService.recordPrices(items);
    
    // 5. 查询价格比较
    const comparison = await priceService.compareByMerchant(items[0].product_id);
    
    expect(comparison.merchants.length).toBeGreaterThan(0);
    expect(comparison.best_merchant).toBeDefined();
  });
});
```

---

## 📊 性能优化建议

### 1. 缓存策略
```javascript
class CachedPriceComparisonService {
  constructor(db, cache) {
    this.service = new PriceComparisonService(db);
    this.cache = cache; // LRU Cache
  }
  
  async compareByMerchant(productId, timeRangeDays = 30) {
    const cacheKey = `comparison:${productId}:${timeRangeDays}`;
    
    // 检查缓存
    const cached = await this.cache.get(cacheKey);
    if (cached) return cached;
    
    // 查询数据库
    const result = await this.service.compareByMerchant(productId, timeRangeDays);
    
    // 缓存结果(5分钟)
    await this.cache.set(cacheKey, result, 300);
    
    return result;
  }
}
```

### 2. 批量处理
```javascript
async function batchNormalizeProducts(items) {
  // 并行处理
  const results = await Promise.all(
    items.map(item => normalizationService.normalize(item.name))
  );
  
  return results;
}
```

### 3. 索引优化
```sql
-- 为高频查询创建组合索引
CREATE INDEX idx_price_history_product_date 
ON price_history(product_id, date DESC);

CREATE INDEX idx_merchant_products_product_price
ON merchant_products(product_id, last_price);
```

---

## 🚀 部署检查清单

- [ ] 数据库迁移已测试
- [ ] 归一化规则已初始化
- [ ] 所有触发器正常工作
- [ ] 缓存层已配置
- [ ] 性能测试通过
- [ ] UI组件响应式适配
- [ ] 错误处理完善
- [ ] 日志记录到位

---

## 📈 成功指标

### 技术指标
- 归一化准确率 > 85%
- 查询响应时间 < 500ms
- 缓存命中率 > 70%

### 产品指标
- 用户使用价格比较功能的比例 > 40%
- 价格提醒设置转化率 > 15%
- 功能满意度 > 4.5/5

---

## 💡 未来扩展

- [ ] 图片识别商品
- [ ] 社区价格数据共享
- [ ] 自动优惠券匹配
- [ ] 预测价格走势(ML模型)
- [ ] 多币种支持
- [ ] 批量采购建议

---

这份指南提供了完整的实现路径,从数据库设计到UI组件,应该能让你顺利地将价格比较功能集成到现有的记账App中!
