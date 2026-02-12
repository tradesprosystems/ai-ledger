#!/bin/bash
# 同步AI记账应用增强版到Windows项目

echo "🔄 开始同步AI记账应用增强版到Windows项目..."

# Windows路径 (通过WSL访问)
WINDOWS_PROJECT_PATH="/mnt/d/projects/ai-ledger"

# 检查Windows项目是否存在
if [ ! -d "$WINDOWS_PROJECT_PATH" ]; then
    echo "❌ Windows项目不存在: $WINDOWS_PROJECT_PATH"
    echo "请确保Windows项目已正确设置"
    exit 1
fi

echo "📦 同步增强版文件到Windows项目..."

# 从当前项目目录同步src目录下的所有增强文件
rsync -av --progress \
    --exclude='*.log' \
    --exclude='node_modules' \
    --exclude='.git' \
    --exclude='dist' \
    --exclude='build' \
    /home/tradespro/projects/ai-ledger/src/ "$WINDOWS_PROJECT_PATH/src/"

# 同步package.json和其他配置文件
cp /home/tradespro/projects/ai-ledger/package.json "$WINDOWS_PROJECT_PATH/"
cp /home/tradespro/projects/ai-ledger/tsconfig.json "$WINDOWS_PROJECT_PATH/"
cp /home/tradespro/projects/ai-ledger/tsconfig.app.json "$WINDOWS_PROJECT_PATH/"
cp /home/tradespro/projects/ai-ledger/tsconfig.node.json "$WINDOWS_PROJECT_PATH/"
cp /home/tradespro/projects/ai-ledger/vite.config.ts "$WINDOWS_PROJECT_PATH/"
cp /home/tradespro/projects/ai-ledger/capacitor.config.ts "$WINDOWS_PROJECT_PATH/"

# 同步所有文档文件
cp /home/tradespro/projects/ai-ledger/README.md "$WINDOWS_PROJECT_PATH/"
cp /home/tradespro/projects/ai-ledger/PROJECT_STATUS_UPDATED.md "$WINDOWS_PROJECT_PATH/"
cp /home/tradespro/projects/ai-ledger/ENHANCEMENT_SHOWCASE.md "$WINDOWS_PROJECT_PATH/"
cp /home/tradespro/projects/ai-ledger/COMPLETION_SUMMARY.md "$WINDOWS_PROJECT_PATH/"
cp /home/tradespro/projects/ai-ledger/FINAL_SUMMARY.md "$WINDOWS_PROJECT_PATH/"

# 同步所有增强版相关文档
DOC_DIR="/home/tradespro/projects/ai-ledger/"
for doc in "$DOC_DIR"*.md; do
    filename=$(basename "$doc")
    if [[ "$filename" == *"ENHANCE"* || "$filename" == *"FINAL"* || "$filename" == *"COMPLETION"* || "$filename" == *"UPDATED"* ]]; then
        cp "$doc" "$WINDOWS_PROJECT_PATH/" 2>/dev/null || true
    fi
done

# 同步scripts目录
mkdir -p "$WINDOWS_PROJECT_PATH/scripts/"
cp -r /home/tradespro/projects/ai-ledger/scripts/sync-workspace.sh "$WINDOWS_PROJECT_PATH/scripts/" 2>/dev/null || true

echo "🔍 验证同步的增强版文件..."

# 验证关键增强文件是否存在
ENHANCED_FILES=(
    "$WINDOWS_PROJECT_PATH/src/services/undo-redo-service.ts"
    "$WINDOWS_PROJECT_PATH/src/services/audit-service.ts"
    "$WINDOWS_PROJECT_PATH/src/services/ocr-fallback.ts"
    "$WINDOWS_PROJECT_PATH/src/stores/receiptStore-enhanced.ts"
    "$WINDOWS_PROJECT_PATH/src/pages/ReceiptEditorEnhanced.tsx"
    "$WINDOWS_PROJECT_PATH/src/components/BatchOperations.tsx"
    "$WINDOWS_PROJECT_PATH/src/components/BatchToolbar.tsx"
)

missing_files=()
for file in "${ENHANCED_FILES[@]}"; do
    if [ ! -f "$file" ]; then
        missing_files+=("$file")
    fi
done

if [ ${#missing_files[@]} -eq 0 ]; then
    echo "✅ 所有增强版文件已成功同步到Windows项目"
else
    echo "⚠️  以下文件未能同步:"
    printf '%s\n' "${missing_files[@]}"
fi

echo "📋 同步的增强版功能清单:"
echo "   - 撤销/重做系统 (undo-redo-service.ts)"
echo "   - 批量操作功能 (BatchOperations.tsx, BatchToolbar.tsx)"
echo "   - 审计日志系统 (audit-service.ts)"
echo "   - OCR容错机制 (ocr-fallback.ts)"
echo "   - 增强版状态管理 (receiptStore-enhanced.ts)"
echo "   - 增强版收据编辑器 (ReceiptEditorEnhanced.tsx)"

echo "💡 现在可以在Windows环境中测试增强版功能"
echo "   1. 进入Windows项目目录: cd D:/projects/ai-ledger"
echo "   2. 安装依赖: npm install"
echo "   3. 启动开发服务器: npm run dev"
echo "   4. 访问: http://localhost:5173/"

echo "✨ 同步完成!"