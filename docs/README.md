# AI记账App - 完整数据流图文档

## 📋 文档概览

本文档包含了AI记账App的完整数据流设计，共包含6个不同层面的流程图：

1. **主数据流图** - 从输入到输出的完整流程
2. **状态生命周期图** - 各个数据对象的状态变化
3. **决策流程图** - 系统如何处理边界情况和异常
4. **数据库架构图** - 所有表及其关系
5. **用户交互流程图** - 用户如何与系统交互
6. **系统架构图** - 整体技术架构

---

## 1. 主数据流图 (ledger_app_dataflow.mermaid)

### 用途
展示数据从输入到最终账本的完整流程，包括三个输入源的处理逻辑。

### 关键流程

#### 输入源
- **拍照**: 相机 → OCR → 原始数据
- **CSV**: 文件解析 → 字段映射 → 银行交易
- **手动**: 直接创建 → 用户审核

#### 数据层次
```
Raw Layer (原始层)
  ↓
AI Layer (推断层)
  ↓
User Review (审核层)
  ↓
Ledger Layer (账本层)
```

#### 核心特性
- **三层分离**: Raw → AI → Ledger 确保数据可追溯
- **用户审核**: 所有AI推断都需要用户确认
- **智能匹配**: 自动匹配银行交易和小票
- **批量操作**: 支持批量修改日期/分类

---

## 2. 状态生命周期图 (state_lifecycle.mermaid)

### 用途
展示每个数据对象从创建到归档的完整生命周期。

### 四个核心生命周期

#### Receipt生命周期
```
new → processing → pending_review → confirmed
                        ↓
                      error (可重试)
```

#### Item生命周期
```
AI推断 → 继承日期 → 用户覆盖 → 进入账本
        (date_overridden: 0)  (date_overridden: 1)
```

**关键设计**:
- 默认继承receipt日期
- 用户单独修改后不受receipt日期变化影响
- receipt日期变化时，只更新未覆盖的items

#### Bank Transaction生命周期
```
导入 → 匹配候选 → 用户确认 → 已对账
              ↓
           未匹配 (需手动处理)
```

#### Ledger Entry生命周期
```
生成 → 未对账 → 已对账 → 存档
```

---

## 3. 决策流程图 (decision_flow.mermaid)

### 用途
展示系统如何处理各种边界情况和异常，确保数据准确性。

### 关键决策点

#### 决策1: 账本来源选择
```
有items? 
  ├─ 是 → 有total? 
  │         ├─ 是 → sum = total?
  │         │        ├─ 是 → 使用items ✅
  │         │        └─ 否 → 异常提示 ⚠️
  │         └─ 否 → 使用items
  └─ 否 → 有total?
            ├─ 是 → 使用total
            └─ 否 → OCR失败 ❌
```

**这解决了你吐槽的"双倍总额"问题！**

#### 决策2: 日期合理性检查
```
日期合理?
  ├─ 是 → 继续
  ├─ >30天 → 标记异常
  ├─ <30天 → 建议今天
  └─ 未来 → 建议今天-1
```

#### 决策3: 自动分类
```
规则匹配
  ├─ 匹配成功 → 应用分类(显示confidence)
  └─ 匹配失败 → 保持未分类
```

#### 决策4: 智能匹配
```
候选数量?
  ├─ 0 → 无匹配
  ├─ 1 → 自动建议(high confidence)
  └─ >1 → 显示候选列表
```

---

## 4. 数据库架构图 (database_schema.mermaid)

### 用途
展示所有表结构及其关系，这是系统的核心基础。

### 表结构分层

#### 原始层 (Raw Layer)
- **receipts**: 小票主表
  - 存储OCR原始结果 (merchant_raw, date_raw, total_raw)
  - 保存图片路径
  - 状态管理 (new/processing/confirmed/error)

#### AI推断层 (AI Layer)
- **receipt_inference**: AI推断的字段
  - 包含置信度 (confidence)
  - 记录模型版本 (model_version)
  - 可重新计算

- **receipt_items**: 商品明细
  - **inherited_date**: 从receipt继承的日期
  - **effective_date**: 实际使用的日期
  - **date_overridden**: 是否被用户覆盖 (0/1)

- **receipt_summary**: 小票汇总信息
  - subtotal, tax, total
  - 支付方式 (payment_method, card_last4)
  - 其他信息 (loyalty_points, cashier_name)

#### 账本层 (Ledger Layer)
- **ledger_entries**: 最终账本
  - source_type: receipt/bank/manual
  - source_id: 关联到具体来源
  - reconciled: 是否已对账

#### 银行层 (Bank Layer)
- **bank_transactions**: 银行交易
  - raw_hash: 防止重复导入
  - needs_manual: 标记需要手动处理

#### 对账层 (Reconciliation)
- **reconciliations**: 对账关系表
  - 多对多关系 (bank_tx ↔ ledger_entry)
  - confidence: 匹配置信度
  - matched_by: system/user

#### 辅助系统
- **categories**: 分类体系 (支持父子关系)
- **category_rules**: 自动分类规则
- **merchants**: 商家字典 (别名管理)
- **match_candidates**: 匹配候选缓存
- **user_preferences**: 用户配置
- **csv_templates**: CSV导入模板
- **audit_log**: 审计日志

### 关键关系

```
receipts (1) ──→ (N) receipt_items
receipts (1) ──→ (1) receipt_inference
receipts (1) ──→ (1) receipt_summary

receipt_items (N) ──→ (N) ledger_entries
receipts (1) ──→ (N) ledger_entries  [total模式]

bank_transactions (N) ──→ (N) ledger_entries  [through reconciliations]

categories (1) ──→ (N) ledger_entries
categories (1) ──→ (N) merchants
categories (1) ──→ (N) categories  [父子关系]
```

---

## 5. 用户交互流程图 (user_interaction.mermaid)

### 用途
展示用户如何与系统交互，包括6个主要场景。

### 场景1: 拍照记账
```
用户拍照 
  → 保存图片
  → OCR识别 (本地/云端)
  → 规则处理
  → 显示待审核界面
```

**时长**: 3-5秒

### 场景2: 用户审核和修改
这是**最重要**的交互，直接解决你吐槽的问题：

#### 修改小票日期
```
用户修改日期
  ↓
弹窗确认: "是否同步修改所有未单独修改的项目?"
  ↓
用户确认
  ↓
批量更新 inherited_date (仅date_overridden=0的项)
  ↓
显示更新结果
```

#### 单独修改某个item
```
用户修改某个item的日期
  ↓
设置 date_overridden=1
  ↓
该item不再受receipt日期变化影响
```

#### 处理总额异常
```
系统检测: 明细合计 ≠ 总额
  ↓
显示提示: "明细合计$48.75 ≠ 总额$50.00"
  ↓
用户选择: [使用明细] [使用总额]
  ↓
标记选择并生成账本
```

### 场景3: CSV导入
```
选择文件
  ↓
首次导入? 
  ├─ 是 → 显示字段映射界面 → 保存模板
  └─ 否 → 使用已保存模板
  ↓
解析CSV
  ↓
计算hash去重
  ↓
批量插入
  ↓
触发智能匹配
```

### 场景4: 智能匹配
```
查询未对账交易
  ↓
For each 银行交易:
  查找候选 (日期±1天, 金额±0.02)
    ├─ 1个候选 → 显示建议
    ├─ 多个候选 → 显示列表
    └─ 无候选 → 标记"未匹配"
  ↓
用户确认
  ↓
创建reconciliation
  ↓
更新reconciled=1
```

### 场景5: 查看报表
```
选择日期范围
  ↓
查询ledger_entries
  ↓
计算统计 (按分类汇总, 按商家排序, 税额计算)
  ↓
显示图表和列表
  ↓
可选: 导出CSV/PDF
```

### 场景6: 云端同步 (可选)
```
用户启用同步
  ↓
上传增量数据 (加密)
  ↓
其他设备登录
  ↓
下载数据
  ↓
解密并合并到本地数据库
```

**重要**: 离线模式下完全可用，无需网络。

---

## 6. 系统架构图 (system_architecture.mermaid)

### 用途
展示整体技术架构和各层职责。

### 架构分层

#### UI层
- Camera组件
- ReceiptList组件
- EditForm组件
- Reports组件
- Settings组件

#### 状态管理层 (Zustand)
- ReceiptState
- LedgerState
- BankState
- UIState

#### 业务逻辑层
- **OCRService**: OCR识别服务
- **RuleEngine**: 规则引擎 (字段分类、总额判断)
- **MatchEngine**: 匹配引擎 (银行交易匹配)
- **LedgerEngine**: 账本引擎 (生成规则执行)
- **ExportService**: 导出服务 (CSV/PDF)

#### 数据访问层
- DB_API: 数据库操作抽象
- Storage_API: 文件存储抽象
- Sync_API: 同步服务抽象

#### 持久化层
- SQLite (iOS/Android)
- IndexedDB (Web)
- FileSystem (图片存储)

#### 原生API
- Camera API
- Vision Framework (iOS)
- ML Kit (Android)
- File System API

#### 云端服务 (可选)
- Cloud OCR (Azure/Google)
- Cloud AI (GPT/Claude)
- Cloud Storage (S3/Supabase)
- Cloud Sync

### 核心设计原则

1. **本地优先 (Local-First)**
   - 所有数据先保存在本地
   - 云端只是可选的增强和备份

2. **用户可控 (User Control)**
   - AI只提供建议，不自动决定
   - 用户可以推翻任何AI推断

3. **可审核性 (Auditability)**
   - 保留原始数据 (Raw Layer)
   - 记录所有修改历史 (audit_log)

4. **离线可用 (Offline Ready)**
   - 核心功能完全离线
   - 网络只用于可选增强

5. **隐私保护 (Privacy First)**
   - 数据默认不上云
   - 云端数据加密存储

### 技术栈

```
前端: React + TypeScript + Tailwind CSS + Framer Motion
状态: Zustand
路由: React Router
数据库: SQLite (移动端) / IndexedDB (Web)
ORM: Drizzle
构建: Vite + Capacitor
测试: Vitest
```

---

## 🎯 设计亮点

### 1. 三层数据模型
```
Raw Layer    → 永不修改，可重新处理
AI Layer     → 可推翻，可重新计算
Ledger Layer → 用户确认的最终数据
```

### 2. 继承+覆盖模式
```
inherited_date + effective_date + date_overridden
```
完美解决"改一个日期要改17次"的问题！

### 3. 总额vs明细的智能处理
```
有items + 有total → 验证sum=total
  ├─ 相等 → 使用items ✅
  └─ 不等 → 用户选择 ⚠️
```
彻底避免"双倍总额"bug！

### 4. 智能匹配算法
```
金额匹配 (±0.02) + 日期匹配 (±1天) + 商家名模糊匹配
  ↓
生成候选列表 (按confidence排序)
  ↓
用户确认
```

### 5. 批量操作支持
- 批量修改日期
- 批量修改分类
- 批量删除
- 批量对账

### 6. 隐私和安全
- 本地优先架构
- 可选云端同步
- 数据加密存储
- 审计日志

---

## 🚀 实现路线图

### Phase 1: MVP (2-3个月)
- ✅ 基础UI框架
- ✅ 本地OCR (Vision/ML Kit)
- ✅ Raw → AI → Ledger 数据流
- ✅ 继承+覆盖日期模式
- ✅ 手动纠错界面
- ✅ 基础统计报表

### Phase 2: 增强功能 (1-2个月)
- ✅ CSV导入
- ✅ 智能匹配
- ✅ 自动分类
- ✅ 批量操作
- ✅ 导出功能

### Phase 3: 云端集成 (可选)
- ⏸️ 云端OCR增强
- ⏸️ 云端AI辅助
- ⏸️ 数据备份
- ⏸️ 多设备同步

### Phase 4: 高级功能
- ⏸️ 税务报表
- ⏸️ 家庭共享
- ⏸️ 预算管理
- ⏸️ 消费分析

---

## 📊 与市场产品对比

| 功能 | 本设计 | 市面产品 |
|------|--------|----------|
| 日期修正 | ✅ 批量+单独 | ❌ 只能逐个改 |
| 总额处理 | ✅ 智能判断 | ❌ 经常重复 |
| 离线使用 | ✅ 完全可用 | ⚠️ 功能受限 |
| 数据可追溯 | ✅ 三层分离 | ❌ 直接覆盖 |
| 纠错体验 | ✅ 一流设计 | ❌ 普遍较差 |
| 银行对账 | ✅ 智能匹配 | ⚠️ 少数有 |
| 隐私保护 | ✅ 本地优先 | ❌ 强制上云 |

---

## 🔑 关键文件

1. `ledger_app_dataflow.mermaid` - 主数据流
2. `state_lifecycle.mermaid` - 状态生命周期
3. `decision_flow.mermaid` - 决策逻辑
4. `database_schema.mermaid` - 数据库结构
5. `user_interaction.mermaid` - 用户交互
6. `system_architecture.mermaid` - 系统架构

---

## 💡 下一步建议

### 立即可做
1. 根据 `database_schema.mermaid` 创建数据库迁移脚本
2. 根据 `decision_flow.mermaid` 实现规则引擎
3. 根据 `user_interaction.mermaid` 设计UI原型

### 需要验证
1. 用真实小票测试OCR准确率
2. 找5-10个海外华人内测
3. 验证CSV导入兼容性 (TD/RBC/Scotiabank)

### 可以优化
1. 添加undo/redo功能
2. 优化匹配算法 (机器学习)
3. 支持多币种

---

## 📝 总结

这套数据流设计的核心思想是：

> **"AI帮忙，但不做主；用户可控，数据可追溯"**

通过三层数据模型、继承+覆盖模式、智能决策流程，我们彻底解决了你吐槽的所有问题：

1. ✅ 改日期不用改17次
2. ✅ 不会出现双倍总额
3. ✅ 错误可以批量修正
4. ✅ 所有数据可追溯
5. ✅ 完全离线可用
6. ✅ 隐私得到保护

这不是"能跑"的设计，而是"好用"的设计。
