# 加拿大和美国银行CSV导入功能

## 概述
AI-Ledger现在支持从加拿大和美国主流银行导入CSV格式的交易记录。该功能允许用户上传银行导出的CSV文件，自动识别银行格式，匹配列名，并将交易数据标准化后导入系统。

## 支持的银行

### 加拿大银行
- TD Bank (TD 银行)
- Royal Bank of Canada (RBC 皇家银行)
- Scotiabank (丰业银行)
- Bank of Montreal (BMO 蒙特利尔银行)
- CIBC (加拿大帝国商业银行)
- HSBC Canada (汇丰银行加拿大)

### 美国银行
- Chase (大通银行)
- Bank of America (美国银行)
- Wells Fargo (富国银行)
- Citibank (花旗银行)
- Capital One (第一资本)
- US Bank (美国合众银行)
- PNC Bank (宾夕法尼亚国民银行)
- Discover (发现卡)

## 功能特点

### 1. 自动格式检测
- 自动检测CSV文件的银行来源
- 识别不同的日期格式、金额格式和列名变体
- 支持多种分隔符和编码格式

### 2. 智能列名识别
- 使用模糊匹配算法识别列名
- 支持同义词和变体识别
- 提供手动映射界面供用户校正

### 3. 数据标准化
- 将不同银行的格式统一为内部交易格式
- 标准化日期格式为ISO 8601格式
- 处理不同金额表示方式（正负数、分开的借贷列等）

### 4. 用户友好的界面
- 三步导入流程：上传 → 预览 → 映射
- 实时进度指示
- 错误和警告提示
- 交易预览功能

## 技术架构

### 文件结构
```
src/
├── services/
│   ├── csv-import.ts           # CSV解析和导入主服务
│   ├── bank-config.ts          # 银行配置管理
│   ├── column-recognizer.ts    # 列名识别算法
│   └── id-generator.ts         # ID生成工具
├── components/
│   ├── CsvImportModal.tsx      # CSV导入主界面
│   └── CsvImportModal.css      # 样式文件
├── configs/
│   └── bank-formats/           # 各银行配置文件
└── types/
    └── csv-import.d.ts         # CSV导入相关类型定义
```

### 核心服务

#### CsvImportService
- 解析CSV文件内容
- 自动识别银行格式
- 转换数据为内部格式
- 验证数据完整性

#### BankConfigService
- 管理预定义的银行配置
- 根据CSV头部信息推荐银行配置
- 支持动态添加新银行配置

#### ColumnRecognizer
- 使用关键词匹配识别列名
- 实现模糊匹配算法
- 验证列映射完整性

## 使用方法

1. 从支持的银行下载CSV格式的交易记录
2. 在AI-Ledger应用中打开CSV导入功能
3. 上传CSV文件
4. 应用自动识别银行格式和列名
5. 如需要，手动调整列名映射
6. 预览并确认交易数据
7. 完成导入

## 支持的CSV格式特征

### 日期格式
- MM/dd/yyyy (美国格式)
- dd/MM/yyyy (加拿大格式)
- yyyy-MM-dd (ISO格式)

### 金额格式
- 带符号金额（正数为收入，负数为支出）
- 分离的借方/贷方列

### 列名变体
支持以下标准列的各种变体：
- 日期：Date, Transaction Date, Txn Date, Posting Date等
- 描述：Description, Memo, Payee, Details等
- 金额：Amount, CAD, USD, CAD$, Transaction Amount等

## 扩展性

系统设计具有良好的扩展性，可以轻松添加新的银行配置：
1. 在 `src/configs/bank-formats/` 创建新的银行配置文件
2. 定义该银行的列名变体和格式特征
3. 系统将自动支持该银行的CSV导入

## 已知限制

- 目前支持最多10,000条交易记录的CSV文件
- 需要包含日期、描述和金额的基本列
- 某些特殊银行格式可能需要手动列映射

## 未来增强计划

- 支持更多银行格式
- 添加Excel文件支持
- 实现交易分类自动匹配
- 增加重复交易检测