# 价格比较功能 - UI设计方案

## 📱 整体导航结构

```
主界面
├── 📸 记账 (现有)
├── 📊 报表 (现有)
├── 💰 价格比较 (新增)
│   ├── 横向比较
│   ├── 价格趋势
│   ├── 通胀分析
│   └── 价格提醒
└── ⚙️ 设置 (现有)
```

---

## 🎨 页面1: 价格比较主页

### 布局设计

```
┌─────────────────────────────────────┐
│  💰 价格比较               [搜索🔍] │
├─────────────────────────────────────┤
│                                     │
│  🔥 最近涨价最多                    │
│  ┌─────────────────────────────┐  │
│  │ 🥛 Milk 2% 4L               │  │
│  │ 📈 +23% (过去30天)          │  │
│  │ Costco: $5.29  Walmart: $5.49│  │
│  └─────────────────────────────┘  │
│                                     │
│  💚 最佳购买机会                    │
│  ┌─────────────────────────────┐  │
│  │ 🍞 Bread Whole Wheat 675G   │  │
│  │ 📉 低于平均价15%            │  │
│  │ Superstore: $2.99 (通常$3.49)│  │
│  └─────────────────────────────┘  │
│                                     │
│  📊 我的常购商品                    │
│  ┌──────┬──────┬──────┬──────┐   │
│  │ Milk │Bread │Eggs  │Chicken│  │
│  │$5.29 │$2.99 │$4.49 │$12.99 │  │
│  │↑5%   │↓3%   │→0%   │↑12%  │  │
│  └──────┴──────┴──────┴──────┘   │
│                                     │
│  [查看全部商品 →]                  │
└─────────────────────────────────────┘
```

### 组件说明

#### 1. 涨价警报卡片
```jsx
<PriceAlertCard>
  <Icon>🔥</Icon>
  <ProductName>Milk 2% 4L</ProductName>
  <TrendBadge type="danger">+23% (30天)</TrendBadge>
  <PriceComparison>
    <Store>Costco: $5.29</Store>
    <Store>Walmart: $5.49</Store>
  </PriceComparison>
  <Action>查看详情 →</Action>
</PriceAlertCard>
```

#### 2. 购买机会卡片
```jsx
<OpportunityCard>
  <Icon>💚</Icon>
  <ProductName>Bread Whole Wheat 675G</ProductName>
  <SavingsBadge>低于平均价15%</SavingsBadge>
  <PriceInfo>
    <BestPrice>Superstore: $2.99</BestPrice>
    <UsualPrice>(通常 $3.49)</UsualPrice>
  </PriceInfo>
</OpportunityCard>
```

#### 3. 快速概览网格
```jsx
<QuickGrid>
  {frequentProducts.map(product => (
    <ProductTile key={product.id}>
      <ProductIcon>{product.emoji}</ProductIcon>
      <ProductName>{product.shortName}</ProductName>
      <CurrentPrice>${product.lastPrice}</CurrentPrice>
      <TrendIndicator trend={product.trend}>
        {product.trend > 0 ? '↑' : product.trend < 0 ? '↓' : '→'}
        {Math.abs(product.trend)}%
      </TrendIndicator>
    </ProductTile>
  ))}
</QuickGrid>
```

---

## 🎨 页面2: 横向价格比较

### 布局设计

```
┌─────────────────────────────────────┐
│  ← 返回   Milk 2% 4L      [收藏⭐]  │
├─────────────────────────────────────┤
│                                     │
│  📊 各商家价格 (最近30天)           │
│                                     │
│  ┌─────────────────────────────┐  │
│  │  Costco          🏆 最低价   │  │
│  │  $5.29                      │  │
│  │  ████████████████████ 100%  │  │
│  │  上次购买: 2天前             │  │
│  └─────────────────────────────┘  │
│                                     │
│  ┌─────────────────────────────┐  │
│  │  Superstore                 │  │
│  │  $5.39                      │  │
│  │  █████████████████████ 102% │  │
│  │  上次购买: 5天前             │  │
│  └─────────────────────────────┘  │
│                                     │
│  ┌─────────────────────────────┐  │
│  │  Walmart                    │  │
│  │  $5.49                      │  │
│  │  ███████████████████████ 104%│  │
│  │  上次购买: 1周前             │  │
│  └─────────────────────────────┘  │
│                                     │
│  ┌─────────────────────────────┐  │
│  │  T&T                        │  │
│  │  $5.79                      │  │
│  │  ██████████████████████████ 109%│
│  │  上次购买: 2周前             │  │
│  └─────────────────────────────┘  │
│                                     │
│  💡 建议                            │
│  在Costco购买可节省 $0.50 (9%)     │
│                                     │
└─────────────────────────────────────┘
```

### 交互设计

#### 1. 商家价格条
```jsx
<MerchantPriceBar>
  <MerchantHeader>
    <MerchantLogo src={merchant.logo} />
    <MerchantName>{merchant.name}</MerchantName>
    {isLowestPrice && <Badge>🏆 最低价</Badge>}
  </MerchantHeader>
  
  <PriceDisplay>
    <PrimaryPrice>${price.toFixed(2)}</PrimaryPrice>
    <UnitPrice>${unitPrice.toFixed(2)}/L</UnitPrice>
  </PriceDisplay>
  
  <PriceBar>
    <Bar 
      width={(price / maxPrice) * 100} 
      color={getColorByRank(rank)}
    />
    <Percentage>{((price / minPrice) * 100).toFixed(0)}%</Percentage>
  </PriceBar>
  
  <Metadata>
    <LastSeen>上次购买: {formatRelativeTime(lastSeenAt)}</LastSeen>
    {priceChange && (
      <PriceChange trend={priceChange > 0 ? 'up' : 'down'}>
        {priceChange > 0 ? '↑' : '↓'} ${Math.abs(priceChange).toFixed(2)}
      </PriceChange>
    )}
  </Metadata>
</MerchantPriceBar>
```

#### 2. 筛选和排序
```
┌─────────────────────────────────────┐
│  排序: [最低价▼] 时间: [30天▼]      │
└─────────────────────────────────────┘
```

```jsx
<FilterBar>
  <Select 
    value={sortBy}
    onChange={setSortBy}
    options={[
      { value: 'price_asc', label: '价格从低到高' },
      { value: 'price_desc', label: '价格从高到低' },
      { value: 'recent', label: '最近购买' },
      { value: 'frequent', label: '购买次数' }
    ]}
  />
  
  <Select
    value={timeRange}
    onChange={setTimeRange}
    options={[
      { value: 7, label: '最近7天' },
      { value: 30, label: '最近30天' },
      { value: 90, label: '最近3个月' },
      { value: 365, label: '最近1年' }
    ]}
  />
</FilterBar>
```

---

## 🎨 页面3: 价格趋势图

### 布局设计

```
┌─────────────────────────────────────┐
│  ← 返回   Milk 2% 4L                │
├─────────────────────────────────────┤
│                                     │
│  📈 价格趋势                        │
│                                     │
│  $6.00 ┐                            │
│        │         ╱─────╲            │
│  $5.50 ┤    ╱───╱       ╲           │
│        │   ╱             ╲──╲       │
│  $5.00 ┤──╱                  ╲──    │
│        │                             │
│  $4.50 ┴────────────────────────    │
│        1月  4月  7月  10月 1月      │
│                                     │
│  📊 统计摘要                        │
│  ┌────────┬────────┬────────┐      │
│  │平均价  │最低价  │最高价  │      │
│  │$5.39   │$4.99   │$5.79   │      │
│  └────────┴────────┴────────┘      │
│                                     │
│  📈 涨幅分析                        │
│  ┌─────────────────────────────┐  │
│  │ 月环比: +3.2%               │  │
│  │ 年同比: +23.1%              │  │
│  │ 最大涨幅: 2024年7月 (+15%) │  │
│  └─────────────────────────────┘  │
│                                     │
│  🏪 分商家趋势                      │
│  [Costco] [Walmart] [Superstore]   │
│  (点击切换显示)                     │
└─────────────────────────────────────┘
```

### 图表组件

#### 1. 价格趋势线图
```jsx
<PriceTrendChart>
  <LineChart
    data={priceHistory}
    xAxis={{ dataKey: 'date', tickFormatter: formatDate }}
    yAxis={{ 
      domain: ['dataMin - 0.5', 'dataMax + 0.5'],
      tickFormatter: (val) => `$${val.toFixed(2)}`
    }}
  >
    <Line 
      type="monotone" 
      dataKey="avgPrice" 
      stroke="#3b82f6" 
      strokeWidth={2}
      dot={{ r: 3 }}
      activeDot={{ r: 5 }}
    />
    
    {/* 显示各商家的线 */}
    {showMerchants && merchants.map(merchant => (
      <Line
        key={merchant.id}
        type="monotone"
        dataKey={`price_${merchant.id}`}
        stroke={merchant.color}
        strokeWidth={1.5}
        strokeDasharray="5 5"
      />
    ))}
    
    <Tooltip content={<CustomTooltip />} />
    <ReferenceArea 
      y1={minPrice} 
      y2={maxPrice} 
      fill="#10b981" 
      fillOpacity={0.1}
      label="历史价格区间"
    />
  </LineChart>
</PriceTrendChart>
```

#### 2. 自定义Tooltip
```jsx
function CustomTooltip({ active, payload, label }) {
  if (!active || !payload) return null;
  
  return (
    <TooltipContainer>
      <TooltipDate>{formatDate(label)}</TooltipDate>
      <TooltipPrice>${payload[0].value.toFixed(2)}</TooltipPrice>
      
      {payload[0].payload.merchants && (
        <MerchantPrices>
          {payload[0].payload.merchants.map(m => (
            <MerchantRow key={m.id}>
              <MerchantName>{m.name}</MerchantName>
              <MerchantPrice>${m.price.toFixed(2)}</MerchantPrice>
            </MerchantRow>
          ))}
        </MerchantPrices>
      )}
      
      {payload[0].payload.priceChange && (
        <PriceChange trend={payload[0].payload.priceChange > 0 ? 'up' : 'down'}>
          {payload[0].payload.priceChange > 0 ? '↑' : '↓'}
          {Math.abs(payload[0].payload.priceChange).toFixed(2)}
          ({Math.abs(payload[0].payload.priceChangePct).toFixed(1)}%)
        </PriceChange>
      )}
    </TooltipContainer>
  );
}
```

---

## 🎨 页面4: 通胀分析

### 布局设计

```
┌─────────────────────────────────────┐
│  💸 通胀分析                        │
├─────────────────────────────────────┤
│                                     │
│  📊 我的购物篮通胀率                │
│                                     │
│  ┌─────────────────────────────┐  │
│  │      年同比: +18.3%         │  │
│  │      月环比: +2.1%          │  │
│  │                             │  │
│  │  你的通胀率 vs 官方CPI:     │  │
│  │  🔴 你: 18.3%               │  │
│  │  🔵 加拿大CPI: 3.1%         │  │
│  └─────────────────────────────┘  │
│                                     │
│  🔥 涨价最多的商品 (过去12个月)     │
│                                     │
│  1. 🥚 Eggs Large Dozen             │
│     $6.49 → $8.29 (+27.7%)         │
│                                     │
│  2. 🥛 Milk 2% 4L                  │
│     $4.29 → $5.29 (+23.3%)         │
│                                     │
│  3. 🍞 Bread Whole Wheat 675G      │
│     $2.79 → $3.39 (+21.5%)         │
│                                     │
│  4. 🍗 Chicken Breast 1kg          │
│     $10.99 → $12.99 (+18.2%)       │
│                                     │
│  📉 降价的商品                      │
│                                     │
│  1. 🍎 Apples Gala 3lb             │
│     $5.99 → $4.99 (-16.7%)         │
│                                     │
│  💡 省钱建议                        │
│  - 考虑用植物奶替代牛奶            │
│  - Costco的鸡肉价格更稳定          │
│  - 苹果在Superstore更便宜          │
└─────────────────────────────────────┘
```

### 组件设计

#### 1. 通胀率仪表盘
```jsx
<InflationGauge>
  <MainMetric>
    <MetricLabel>年同比通胀率</MetricLabel>
    <MetricValue trend="danger">+18.3%</MetricValue>
  </MainMetric>
  
  <Comparison>
    <ComparisonBar>
      <YourInflation 
        width={18.3 / 20 * 100}
        color="#ef4444"
      >
        你: 18.3%
      </YourInflation>
      <OfficialCPI
        width={3.1 / 20 * 100}
        color="#3b82f6"
      >
        CPI: 3.1%
      </OfficialCPI>
    </ComparisonBar>
  </Comparison>
  
  <Insight>
    你的购物篮通胀率是官方CPI的 <strong>5.9倍</strong>
  </Insight>
</InflationGauge>
```

#### 2. 涨价排行榜
```jsx
<PriceIncreaseRanking>
  {topInflationProducts.map((product, index) => (
    <RankingItem key={product.id} rank={index + 1}>
      <Rank>{index + 1}</Rank>
      <ProductInfo>
        <ProductIcon>{product.emoji}</ProductIcon>
        <ProductName>{product.name}</ProductName>
      </ProductInfo>
      <PriceChange>
        <OldPrice>${product.oldPrice.toFixed(2)}</OldPrice>
        <Arrow>→</Arrow>
        <NewPrice>${product.newPrice.toFixed(2)}</NewPrice>
      </PriceChange>
      <InflationBadge trend="danger">
        +{product.inflationPct.toFixed(1)}%
      </InflationBadge>
    </RankingItem>
  ))}
</PriceIncreaseRanking>
```

---

## 🎨 页面5: 价格提醒设置

### 布局设计

```
┌─────────────────────────────────────┐
│  🔔 价格提醒                        │
├─────────────────────────────────────┤
│                                     │
│  活跃提醒 (3)                       │
│                                     │
│  ┌─────────────────────────────┐  │
│  │ 🥛 Milk 2% 4L          [●] │  │
│  │ 降至 $4.99 或更低时提醒     │  │
│  │ 当前: $5.29                 │  │
│  │ [编辑] [删除]               │  │
│  └─────────────────────────────┘  │
│                                     │
│  ┌─────────────────────────────┐  │
│  │ 🍞 Bread WW 675G       [●] │  │
│  │ 涨幅超过 10% 时提醒         │  │
│  │ 当前: $2.99 (↓3%)           │  │
│  │ [编辑] [删除]               │  │
│  └─────────────────────────────┘  │
│                                     │
│  已触发提醒 (1)                     │
│                                     │
│  ┌─────────────────────────────┐  │
│  │ ✅ Eggs Large Dozen         │  │
│  │ 在Superstore降至 $6.49      │  │
│  │ 2天前                       │  │
│  │ [查看] [关闭]               │  │
│  └─────────────────────────────┘  │
│                                     │
│  [+ 添加新提醒]                     │
└─────────────────────────────────────┘
```

### 添加提醒界面

```
┌─────────────────────────────────────┐
│  ← 返回   添加价格提醒              │
├─────────────────────────────────────┤
│                                     │
│  选择商品                           │
│  ┌─────────────────────────────┐  │
│  │ 🔍 搜索商品...              │  │
│  └─────────────────────────────┘  │
│                                     │
│  常购商品:                          │
│  [Milk 2% 4L] [Bread WW] [Eggs]    │
│                                     │
│  提醒类型                           │
│  ○ 价格降至目标价                  │
│    └─ 目标价: $___              │  │
│                                     │
│  ○ 价格下降                        │
│    └─ 下降幅度: ____%           │  │
│                                     │
│  ○ 价格上涨                        │
│    └─ 上涨幅度: ____%           │  │
│                                     │
│  ○ 低于平均价                      │
│    └─ 低于: ____%               │  │
│                                     │
│  通知方式                           │
│  ☑ App内通知                       │
│  ☐ 邮件通知                        │
│                                     │
│  [取消]              [保存提醒]    │
└─────────────────────────────────────┘
```

---

## 🎨 集成到现有流程

### 在小票审核页面添加价格提示

```
┌─────────────────────────────────────┐
│  小票详情                           │
├─────────────────────────────────────┤
│                                     │
│  Costco  2025-01-28                 │
│                                     │
│  商品列表:                          │
│                                     │
│  🥛 Milk 2% 4L          $5.29      │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━        │
│  💡 价格提示:                       │
│  比上次购买(7天前)涨价 $0.30 (↑6%) │
│  Walmart当前价格: $5.49 (↑4%)      │
│  [查看价格趋势 →]                  │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━        │
│                                     │
│  🍞 Bread WW 675G       $2.99      │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━        │
│  💚 好价格!                         │
│  低于平均价 15%                     │
│  [设置价格提醒 →]                  │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━        │
│                                     │
│  Total: $8.28                       │
│                                     │
│  [确认]                             │
└─────────────────────────────────────┘
```

---

## 🎯 交互细节

### 1. 手势交互
- **左滑商家卡片**: 快速收藏/取消收藏
- **右滑商家卡片**: 设置价格提醒
- **长按商品**: 显示完整价格历史

### 2. 动画效果
- 价格变化数字跳动动画
- 图表数据加载渐入动画
- 涨跌指示器的颜色过渡

### 3. 空状态
```
┌─────────────────────────────────────┐
│                                     │
│          📊                         │
│                                     │
│    开始记录更多小票                 │
│    以查看价格比较                   │
│                                     │
│    需要至少2次同一商品的            │
│    购买记录才能显示趋势             │
│                                     │
│    [去记账 →]                       │
│                                     │
└─────────────────────────────────────┘
```

---

## 📱 通知设计

### 价格提醒通知

```
┌─────────────────────────────────────┐
│  🔔 价格提醒                        │
│                                     │
│  Milk 2% 4L 在 Costco 降价了!      │
│                                     │
│  现价: $4.99 (↓6%)                 │
│  之前: $5.29                        │
│                                     │
│  [查看详情]        [关闭提醒]      │
└─────────────────────────────────────┘
```

### 异常涨价通知

```
┌─────────────────────────────────────┐
│  ⚠️ 价格异常                        │
│                                     │
│  Eggs Large Dozen 大幅涨价          │
│                                     │
│  涨幅: +27% (过去7天)               │
│  现价: $8.29                        │
│                                     │
│  可能原因: 禽流感影响供应           │
│                                     │
│  [了解更多]                         │
└─────────────────────────────────────┘
```

---

## 🎨 主题配色

### 价格趋势颜色
- **价格上涨**: `#ef4444` (红色)
- **价格下降**: `#10b981` (绿色)
- **价格持平**: `#6b7280` (灰色)
- **最低价**: `#3b82f6` (蓝色)
- **好价格**: `#10b981` (绿色)
- **高价格**: `#f59e0b` (橙色)

### 图表配色
- **主线**: `#3b82f6`
- **Costco**: `#ef4444`
- **Walmart**: `#3b82f6`
- **Superstore**: `#10b981`
- **T&T**: `#f59e0b`

---

## 💡 省钱提示算法

```javascript
function generateSavingsTips(userPurchaseHistory) {
  const tips = [];
  
  // 1. 商家选择建议
  const merchantSavings = calculateMerchantSavings();
  if (merchantSavings.potential > 50) {
    tips.push({
      type: 'merchant_switch',
      message: `在 ${merchantSavings.bestMerchant} 购买这些商品每月可省 $${merchantSavings.potential.toFixed(2)}`,
      products: merchantSavings.products
    });
  }
  
  // 2. 替代品建议
  const alternatives = findCheaperAlternatives();
  if (alternatives.length > 0) {
    tips.push({
      type: 'alternative',
      message: '这些替代品更实惠:',
      alternatives: alternatives
    });
  }
  
  // 3. 批量购买建议
  const bulkOpportunities = findBulkOpportunities();
  if (bulkOpportunities.length > 0) {
    tips.push({
      type: 'bulk',
      message: '批量购买这些商品可省:',
      opportunities: bulkOpportunities
    });
  }
  
  return tips;
}
```

---

## 总结

这套UI设计的核心理念:
1. **即时可见**: 价格变化一目了然
2. **对比直观**: 横向纵向比较清晰
3. **行动导向**: 每个insight都有actionable建议
4. **渐进披露**: 主页概览 → 详情页深入
5. **非侵入式**: 提醒可控,不打扰用户

下一步实现建议:
- 先做横向比较(最简单,最有价值)
- 再加价格趋势图
- 最后完善通胀分析和提醒功能
