#!/bin/bash

# AI-Ledger 项目同步脚本
# 将 Linux WSL 版本的改进同步到 Windows D盘 版本

echo "开始同步 AI-Ledger 项目..."

# 定义路径
LINUX_PROJECT_PATH="/home/tradespro/projects/ai-ledger"
WINDOWS_PROJECT_PATH="/mnt/d/projects/ai-ledger"

# 检查目标目录是否存在
if [ ! -d "$WINDOWS_PROJECT_PATH" ]; then
    echo "错误: Windows项目目录不存在: $WINDOWS_PROJECT_PATH"
    exit 1
fi

echo "同步改进的文件..."

# 同步增强的 store 文件
cp "$LINUX_PROJECT_PATH/src/stores/receiptStore-enhanced.ts" "$WINDOWS_PROJECT_PATH/src/stores/receiptStore-enhanced.ts"
echo "✓ 同步 receiptStore-enhanced.ts"

# 同步改进的撤销/重做服务
cp "$LINUX_PROJECT_PATH/src/services/undo-redo-service.ts" "$WINDOWS_PROJECT_PATH/src/services/undo-redo-service.ts"
echo "✓ 同步 undo-redo-service.ts"

# 同步组件文件
cp "$LINUX_PROJECT_PATH/src/pages/ReceiptEditorEnhanced.tsx" "$WINDOWS_PROJECT_PATH/src/pages/ReceiptEditorEnhanced.tsx"
echo "✓ 同步 ReceiptEditorEnhanced.tsx"

# 创建并同步类型定义文件（如果不存在）
if [ ! -d "$WINDOWS_PROJECT_PATH/src/types" ]; then
    mkdir -p "$WINDOWS_PROJECT_PATH/src/types"
    echo "✓ 创建 types 目录"
fi

cp "$LINUX_PROJECT_PATH/src/types/shared-types.ts" "$WINDOWS_PROJECT_PATH/src/types/shared-types.ts"
echo "✓ 同步 shared-types.ts"

# 同步服务文件（修复重复声明问题）
cp "$LINUX_PROJECT_PATH/src/services/audit-service.ts" "$WINDOWS_PROJECT_PATH/src/services/audit-service.ts"
echo "✓ 同步 audit-service.ts (已修复重复声明)"

# 检查并同步 package.json（如果需要）
if cmp -s "$LINUX_PROJECT_PATH/package.json" "$WINDOWS_PROJECT_PATH/package.json"; then
    echo "- package.json 已经同步"
else
    cp "$LINUX_PROJECT_PATH/package.json" "$WINDOWS_PROJECT_PATH/package.json"
    echo "✓ 同步 package.json"
fi

# 检查并同步 package-lock.json（如果需要）
if cmp -s "$LINUX_PROJECT_PATH/package-lock.json" "$WINDOWS_PROJECT_PATH/package-lock.json"; then
    echo "- package-lock.json 已经同步"
else
    cp "$LINUX_PROJECT_PATH/package-lock.json" "$WINDOWS_PROJECT_PATH/package-lock.json"
    echo "✓ 同步 package-lock.json"
fi

echo ""
echo "文件同步完成！"

echo ""
echo "重要提醒：由于跨平台依赖问题，Windows项目可能需要重新安装依赖。"
echo "请在Windows命令提示符中执行以下步骤："
echo "1. cd D:\\projects\\ai-ledger"
echo "2. rmdir /s /q node_modules    # (删除旧的node_modules)"
echo "3. del package-lock.json       # (删除旧的package-lock.json)"
echo "4. npm install                 # (重新安装依赖)"
echo "5. npm run build               # (验证构建成功)"

echo ""
echo "在Linux/WSL中也可以尝试清理并重新安装依赖（可能不会解决所有问题）："
echo "cd '$WINDOWS_PROJECT_PATH' && rm -rf node_modules package-lock.json && npm install"

echo ""
echo "同步完成！Windows项目现在包含最新的功能改进。"