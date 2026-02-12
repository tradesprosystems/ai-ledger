# 银行CSV格式配置

此目录包含各个银行的CSV导出格式配置文件。每个配置文件定义了特定银行CSV文件的格式特征，包括列名变化、日期格式、金额格式等。

## 配置文件结构

每个银行配置文件应包含以下属性：

- `id`: 银行唯一标识符
- `name`: 银行全名
- `dateFormat`: 日期格式模式
- `amountFormat`: 金额格式（'signed' 或 'separate'）
- `hasHeader`: 是否包含标题行
- `columnVariants`: 列名变体映射
- `skipRows`: 需要跳过的行数
- `delimiter`: CSV分隔符
- `encoding`: 字符编码

## 支持的银行

目前已配置的银行：
- TD Bank (Canada)
- RBC (Canada)
- Chase (USA)
- Bank of America (USA)