# 银行CSV导入功能开发计划

## 目标
为AI-Ledger应用添加对加拿大和美国主流银行CSV交易记录的导入功能，支持自动识别列名和数据映射。

## 支持的银行列表
### 加拿大银行
- TD Bank
- RBC (Royal Bank of Canada)
- Scotiabank
- BMO (Bank of Montreal)
- CIBC (Canadian Imperial Bank of Commerce)
- HSBC Canada

### 美国银行
- Chase
- Bank of America
- Wells Fargo
- Citibank
- Capital One
- US Bank
- PNC Bank
- Discover

## CSV导入功能需求

### 1. CSV解析器
- 支持多种分隔符（逗号、分号、制表符）
- 自动检测编码格式（UTF-8, UTF-16, Latin-1）
- 处理引号包围的字段
- 支持不同日期格式

### 2. 列名识别与映射
- 自动检测常见列名变体
- 智能匹配交易字段（日期、描述、金额、余额等）
- 提供手动映射界面供用户校正

### 3. 数据标准化
- 将不同银行的格式统一为内部交易格式
- 处理正负金额表示（借方/贷方）
- 日期格式标准化

### 4. 用户界面
- CSV上传界面
- 列映射确认界面
- 预览和确认功能
- 导入进度指示

## 技术实现方案

### 1. CSV解析库
- 使用Papa Parse库进行高性能CSV解析
- 支持大型文件的流式处理

### 2. 银行配置文件
- 为每家银行创建配置文件，定义其CSV格式特征
- 包括列名模式、日期格式、金额格式等

### 3. 列名识别算法
- 基于关键词匹配的自动识别
- 模糊匹配处理拼写差异
- 学习用户映射习惯以改进准确性

## 开发步骤

### 阶段1: 基础CSV导入框架
- [x] 创建CSV导入组件
- [x] 实现基本CSV解析功能
- [x] 添加文件上传界面

### 阶段2: 银行配置系统
- [x] 设计银行配置文件结构
- [x] 实现配置加载和管理
- [x] 为8家主要银行创建配置 (TD, RBC, BMO, CIBC, Scotiabank, Chase, Bank of America, Wells Fargo)

### 阶段3: 列名识别算法
- [x] 实现基于关键词的识别
- [x] 添加模糊匹配功能
- [x] 创建手动映射界面

### 阶段4: 数据处理和存储
- [x] 实现数据标准化转换
- [ ] 集成到现有数据库系统
- [x] 添加导入状态跟踪

### 阶段5: 用户界面优化
- [x] 创建预览功能
- [x] 添加导入确认流程
- [x] 实现进度指示器

## 预期输出

### 文件结构
```
src/
├── services/
│   ├── csv-import.ts          # CSV解析和导入主服务
│   ├── bank-config.ts         # 银行配置管理
│   └── column-recognizer.ts   # 列名识别算法
├── components/
│   ├── CsvImportModal.tsx     # CSV导入主界面
│   ├── ColumnMapping.tsx      # 列映射界面
│   └── ImportPreview.tsx      # 导入预览界面
├── configs/
│   └── bank-formats/          # 各银行配置文件
└── types/
    └── csv-import.d.ts        # CSV导入相关类型定义
```

## 成功指标
- 能够正确识别和导入至少5家加拿大/美国主流银行的CSV格式
- 列名识别准确率达到90%以上
- 支持包含1000+交易的大文件
- 用户可以在3步内完成导入设置