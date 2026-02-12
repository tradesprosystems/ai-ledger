// src/stores/receiptStore-enhanced.ts
import { create } from 'zustand';
import { normalizeProduct } from '../ai/normalize';
import type { NormalizeResult, NormalizationRule } from '../ai/normalize';
import { getDbAsync } from '../db/init-enhanced';
import { enhancedOcrService, EnhancedOcrResult, EnhancedOcrItem } from '../services/ocr-enhanced';
// import { EnhancedOcrService } from '../services/ocr-fallback'; // 移除未使用的导入
import { commandHistory, UpdateItemNameCommand, UpdateItemAmountCommand, DeleteItemCommand, AddItemCommand, UpdateReceiptMerchantCommand, UpdateReceiptDateCommand } from '../services/undo-redo-service';

type ConfirmOptions = { 
    itemId: string; 
    chosenProductId?: string | null; // 如果用户选择已有 product 
    canonicalName?: string; // 如果用户创建新 product 
    confidence?: number; }; 
    
export type ReceiptStoreApi = { 
    // existing... 
    confirmItem: (opts: ConfirmOptions) => Promise<void>; createProductAndAssign: (itemId: string, canonicalName: string) => Promise<void>; 
    bulkConfirmAll: () => Promise<void>; 
    // 新增功能
    undo: () => void;
    redo: () => void;
    canUndo: () => boolean;
    canRedo: () => boolean;
    updateItemName: (itemId: string, newName: string) => void;
    updateItemAmount: (itemId: string, newAmount: number) => void;
    deleteItem: (itemId: string) => void;
    addItem: (item: Omit<ReceiptItem, 'id'>) => void;
    updateReceiptMerchant: (newMerchant: string) => void;
    updateReceiptDate: (newDate: string) => void;
    validateOcrResult: (ocrResult: OcrResult) => boolean;
    // 增强功能
    loadEnhancedOcrResult: (enhancedOcrResult: EnhancedOcrResult) => Promise<void>;
    setCurrency: (currency: string) => void;
    getCurrency: () => string;
    getTaxInsights: () => EnhancedOcrResult['taxInsights'];
};

// ---------- 类型定义 ----------
export type OcrItem = {
    name: string;
    amount: number;
    quantity?: number;
    raw?: string;
};

export type OcrResult = {
    merchant: string;
    date: string; // ISO 日期字符串
    items: OcrItem[];
};

export type ReceiptItem = {
    id: string;
    name: string;
    ai_name?: string;
    ai_amount?: number;
    product_id?: string | null;
    product_confidence?: number;
    product_matched_by?: string;
    unit_price?: number;
    quantity?: number;
    // 新增字段用于用户修改
    user_name?: string;
    user_amount?: number;
    override_name?: number;
    override_amount?: number;
    override_date?: number;
    // 增强字段
    tax_category?: string;
    tax_deductible?: boolean;
    original_currency?: string;
    converted_amount?: number;
    confidence?: number;
};

type Receipt = {
    ai_merchant?: string;
    ai_date?: string;
    currency?: string; // 新增货币字段
} | null;

type ReceiptState = {
    receipt: Receipt;
    items: ReceiptItem[];
    errors: string[];
    setReceipt: (r: Receipt) => void;
    setItems: (items: ReceiptItem[]) => void;
    setError: (error: string) => void;
    clearErrors: () => void;
    loadOcrResult: (ocrResult: OcrResult) => Promise<void>;
    // 新增状态
    hasUndo: boolean;
    hasRedo: boolean;
    undoStackSize: number;
    redoStackSize: number;
    // 增强状态
    currency: string;
    taxInsights: EnhancedOcrResult['taxInsights'];
};

// ---------- 辅助函数 ----------
function makeId(): string {
    // 使用 crypto.randomUUID 如果可用，否则回退到简单随机
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rnd = (globalThis as any).crypto?.randomUUID?.();
    return typeof rnd === 'string' ? rnd : Math.random().toString(36).slice(2);
}

// ---------- Store 实现 ----------
export const useReceiptStore = create<ReceiptState & ReceiptStoreApi>((set, get) => ({
    receipt: null,
    items: [],
    errors: [],
    hasUndo: false,
    hasRedo: false,
    undoStackSize: 0,
    redoStackSize: 0,
    currency: 'CAD', // 默认加拿大元
    taxInsights: [],
    setReceipt: (r) => set({ receipt: r }),
    setItems: (items) => set({ items }),
    setError: (error) => set(state => ({ errors: [...state.errors, error] })),
    clearErrors: () => set({ errors: [] }),
    setCurrency: (currency) => set({ currency }),
    getCurrency: () => get().currency,
    getTaxInsights: () => get().taxInsights,

    validateOcrResult: (ocrResult: OcrResult): boolean => {
        // 验证必要字段
        if (!ocrResult.merchant || !ocrResult.date) {
            console.warn('OCR结果缺少必要字段：merchant或date');
            return false;
        }
        
        // 验证日期格式
        const dateRegex = /^\d{4}-\d{2}-\d{2}/;
        if (!dateRegex.test(ocrResult.date)) {
            console.warn('OCR结果日期格式不正确');
            return false;
        }
        
        // 验证金额合理性
        for (const item of ocrResult.items) {
            if (typeof item.amount !== 'number' || item.amount <= 0) {
                console.warn(`商品金额无效: ${item.name}, 金额: ${item.amount}`);
                return false;
            }
            
            if (item.amount > 10000) { // 设置合理上限
                console.warn(`商品金额超出合理范围: ${item.name}, 金额: ${item.amount}`);
                return false;
            }
            
            if (typeof item.name !== 'string' || !item.name.trim()) {
                console.warn(`商品名称无效: ${JSON.stringify(item)}`);
                return false;
            }
        }
        
        return true;
    },

    loadEnhancedOcrResult: async (enhancedOcrResult: EnhancedOcrResult) => {
        // 更新货币设置
        set({ currency: enhancedOcrResult.currency });
        
        // 更新税务洞察
        set({ taxInsights: enhancedOcrResult.taxInsights });
        
        // 处理验证冲突
        if (enhancedOcrResult.validation.conflicts.length > 0) {
            const errorMessages = enhancedOcrResult.validation.conflicts.map(c => c.message);
            set({ errors: errorMessages });
        } else {
            set({ errors: [] });
        }
        
        // 读取现有产品目录
        let existingProducts: Array<{ id: string; canonical_name: string }> = [];
        try {
            const db = await getDbAsync();
            if (db) {
                const res = await db.query('SELECT id, canonical_name FROM product_catalog');
                const data = (res.values ?? res) as unknown as Array<Record<string, unknown>>;
                if (Array.isArray(data)) {
                    existingProducts = data.map((r: Record<string, unknown>) => ({ 
                        id: r.id as string, 
                        canonical_name: r.canonical_name as string 
                    }));
                }
            }
        } catch (dbErr) {
            console.warn('Failed to load existing products from DB:', dbErr);
            existingProducts = [];
        }

        // 读取规范化规则
        let rules: Array<{ pattern: string; replacement: string; rule_type?: string; priority?: number }> = [];
        try {
            const db = await getDbAsync();
            if (db) {
                const rr = await db.query('SELECT pattern, replacement, rule_type, priority FROM normalization_rules WHERE enabled = 1');
                const data = (rr.values ?? rr) as unknown as Array<Record<string, unknown>>;
                if (Array.isArray(data)) {
                    rules = data.map((r: Record<string, unknown>) => {
                        const ruleType = r.rule_type as string | undefined;
                        let validType: 'brand' | 'standardize' | 'unit' | 'remove' | undefined = undefined;
                        if (ruleType === 'brand' || ruleType === 'standardize' || ruleType === 'unit' || ruleType === 'remove') {
                            validType = ruleType;
                        }
                        return {
                            pattern: r.pattern as string,
                            replacement: r.replacement as string,
                            rule_type: validType,
                            priority: r.priority as number | undefined
                        };
                    });
                }
            }
        } catch (dbErr) {
            console.warn('Failed to load normalization rules from DB:', dbErr);
            rules = [];
        }

        // 转换增强版OCR项目为Store项目
        const normalizedItems: ReceiptItem[] = await Promise.all(
            enhancedOcrResult.items.map(async (enhancedItem: EnhancedOcrItem): Promise<ReceiptItem> => {
                // 调用归一化函数
                let norm: NormalizeResult;
                try {
                    norm = await normalizeProduct(enhancedItem.name, existingProducts, rules as NormalizationRule[]);
                } catch (normErr) {
                    console.warn('Normalization failed for item:', enhancedItem.name, normErr);
                    norm = { product_id: null, canonical_name: enhancedItem.name, confidence: 0.0, matched_by: 'new' };
                }

                const quantity = typeof enhancedItem.quantity === 'number' && enhancedItem.quantity > 0 ? enhancedItem.quantity : 1;
                const unit_price = (typeof enhancedItem.amount === 'number' ? enhancedItem.amount : 0) / quantity;

                return {
                    id: enhancedItem.id,
                    name: enhancedItem.name,
                    ai_name: enhancedItem.name,
                    ai_amount: enhancedItem.amount,
                    product_id: norm.product_id,
                    product_confidence: norm.confidence,
                    product_matched_by: norm.matched_by,
                    unit_price,
                    quantity,
                    // 增强字段
                    tax_category: enhancedItem.taxCategory,
                    tax_deductible: enhancedItem.taxDeductible,
                    original_currency: enhancedItem.originalCurrency,
                    converted_amount: enhancedItem.convertedAmount,
                    confidence: enhancedItem.confidence
                };
            })
        );

        // 更新store状态
        set({
            receipt: { 
                ai_merchant: enhancedOcrResult.merchant, 
                ai_date: enhancedOcrResult.date,
                currency: enhancedOcrResult.currency
            },
            items: normalizedItems,
            errors: [] // 清除之前的错误
        });

        console.log('Enhanced OCR result loaded:', { 
            receipt: enhancedOcrResult, 
            items: normalizedItems,
            taxInsights: enhancedOcrResult.taxInsights
        });
    },

    undo: () => {
        const success = commandHistory.undo();
        if (success) {
            set({
                hasUndo: commandHistory.canUndo(),
                hasRedo: commandHistory.canRedo(),
                undoStackSize: commandHistory.getCurrentIndex() + 1,
                redoStackSize: commandHistory.getHistoryLength() - commandHistory.getCurrentIndex() - 1
            });
        }
    },

    redo: () => {
        const success = commandHistory.redo();
        if (success) {
            set({
                hasUndo: commandHistory.canUndo(),
                hasRedo: commandHistory.canRedo(),
                undoStackSize: commandHistory.getCurrentIndex() + 1,
                redoStackSize: commandHistory.getHistoryLength() - commandHistory.getCurrentIndex() - 1
            });
        }
    },

    canUndo: () => commandHistory.canUndo(),
    canRedo: () => commandHistory.canRedo(),

    updateItemName: (itemId: string, newName: string) => {
        const items = [...get().items];
        const item = items.find(i => i.id === itemId);
        if (!item) return;

        const command = new UpdateItemNameCommand(item, newName);
        commandHistory.executeCommand(command);
        set({
            hasUndo: commandHistory.canUndo(),
            hasRedo: commandHistory.canRedo(),
            undoStackSize: commandHistory['currentIndex'] + 1,
            redoStackSize: commandHistory['history'].length - commandHistory['currentIndex'] - 1
        });
    },

    updateItemAmount: (itemId: string, newAmount: number) => {
        const items = [...get().items];
        const item = items.find(i => i.id === itemId);
        if (!item) return;

        const command = new UpdateItemAmountCommand(item, newAmount);
        commandHistory.executeCommand(command);
        set({
            hasUndo: commandHistory.canUndo(),
            hasRedo: commandHistory.canRedo(),
            undoStackSize: commandHistory.getCurrentIndex() + 1,
            redoStackSize: commandHistory.getHistoryLength() - commandHistory.getCurrentIndex() - 1
        });
    },

    deleteItem: (itemId: string) => {
        const items = [...get().items];
        const item = items.find(i => i.id === itemId);
        if (!item) return;

        const command = new DeleteItemCommand(items, item);
        commandHistory.executeCommand(command);
        set({
            hasUndo: commandHistory.canUndo(),
            hasRedo: commandHistory.canRedo(),
            undoStackSize: commandHistory.getCurrentIndex() + 1,
            redoStackSize: commandHistory.getHistoryLength() - commandHistory.getCurrentIndex() - 1
        });
    },

    addItem: (newItemData: Omit<ReceiptItem, 'id'>) => {
        const newItem = { ...newItemData, id: makeId() } as ReceiptItem;
        const items = [...get().items];
        const command = new AddItemCommand(items, newItem);
        commandHistory.executeCommand(command);
        set({
            hasUndo: commandHistory.canUndo(),
            hasRedo: commandHistory.canRedo(),
            undoStackSize: commandHistory.getCurrentIndex() + 1,
            redoStackSize: commandHistory.getHistoryLength() - commandHistory.getCurrentIndex() - 1
        });
    },

    updateReceiptMerchant: (newMerchant: string) => {
        const receipt = get().receipt;
        if (!receipt) return;

        const command = new UpdateReceiptMerchantCommand(receipt, newMerchant);
        commandHistory.executeCommand(command);
        set({
            hasUndo: commandHistory.canUndo(),
            hasRedo: commandHistory.canRedo(),
            undoStackSize: commandHistory.getCurrentIndex() + 1,
            redoStackSize: commandHistory.getHistoryLength() - commandHistory.getCurrentIndex() - 1
        });
    },

    updateReceiptDate: (newDate: string) => {
        const receipt = get().receipt;
        if (!receipt) return;

        const command = new UpdateReceiptDateCommand(receipt, newDate);
        commandHistory.executeCommand(command);
        set({
            hasUndo: commandHistory.canUndo(),
            hasRedo: commandHistory.canRedo(),
            undoStackSize: commandHistory.getCurrentIndex() + 1,
            redoStackSize: commandHistory.getHistoryLength() - commandHistory.getCurrentIndex() - 1
        });
    },

    confirmItem: async ({ itemId, chosenProductId, canonicalName, confidence = 1.0 }: ConfirmOptions) => {
        const items = get().items;
        const item = items.find(i => i.id === itemId);
        if (!item) return;

        // 情况1: 用户选择已有 product
        if (chosenProductId) {
            const updated = { ...item, product_id: chosenProductId, product_confidence: confidence, product_matched_by: 'user' };
            set({ items: items.map(i => i.id === itemId ? updated : i) });

            try {
                const db = await getDbAsync();
                if (db) {
                    // 插入 alias 记录用户对此商品的选择
                    await db.run(
                        'INSERT INTO product_aliases (id, product_id, alias_text, confidence, source, created_at) VALUES (?, ?, ?, ?, ?, ?)',
                        [makeId(), chosenProductId, item.name, confidence, 'user', new Date().toISOString()]
                    );
                    // 更新 receipt_items 表
                    await db.run(
                        'UPDATE receipt_items SET product_id = ?, product_confidence = ?, product_matched_by = ? WHERE id = ?',
                        [chosenProductId, confidence, 'user', itemId]
                    );
                }
            } catch {
                // 忽略 DB 错误
            }
            return;
        }

        // 情况2: 用户提供新的 canonical_name -> 创建 product 并关联
        if (canonicalName) {
            const newPid = makeId();
            const updated = { ...item, product_id: newPid, ai_name: canonicalName, product_confidence: confidence, product_matched_by: 'user' };
            set({ items: items.map(i => i.id === itemId ? updated : i) });

            try {
                const db = await getDbAsync();
                if (db) {
                    // 创建新商品
                    await db.run(
                        'INSERT INTO product_catalog (id, canonical_name, created_at) VALUES (?, ?, ?)',
                        [newPid, canonicalName, new Date().toISOString()]
                    );
                    // 为新商品插入 alias
                    await db.run(
                        'INSERT INTO product_aliases (id, product_id, alias_text, confidence, source, created_at) VALUES (?, ?, ?, ?, ?, ?)',
                        [makeId(), newPid, item.name, 1.0, 'user', new Date().toISOString()]
                    );
                    // 更新 receipt_items
                    await db.run(
                        'UPDATE receipt_items SET product_id = ?, ai_name = ?, product_confidence = ?, product_matched_by = ? WHERE id = ?',
                        [newPid, canonicalName, confidence, 'user', itemId]
                    );
                    // 插入价格历史
                    if (item.ai_amount) {
                        const phId = makeId();
                        await db.run(
                            'INSERT INTO price_history (id, product_id, price, unit_price, quantity, date, receipt_item_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                            [phId, newPid, item.ai_amount, item.unit_price ?? (item.ai_amount / (item.quantity ?? 1)), item.quantity ?? 1, new Date().toISOString(), itemId, new Date().toISOString()]
                        );
                    }
                }
            } catch {
                // 忽略 DB 错误
            }
            return;
        }
    },

    createProductAndAssign: async (itemId: string, canonicalName: string) => {
        await get().confirmItem({ itemId, canonicalName, confidence: 1.0 });
    },

    bulkConfirmAll: async () => {
        const items = get().items;
        for (const it of items) {
            // 如果已匹配且置信度高，跳过
            if (it.product_id && (it.product_confidence ?? 0) >= 0.85) continue;
            // 对于未匹配项，按 ai_name 创建新商品
            await get().createProductAndAssign(it.id, it.ai_name ?? it.name);
        }
    },

    // loadOcrResult: 将 OCR 结果标准化并写入 store（并可扩展为写入 SQLite）
    loadOcrResult: async (ocrResult: OcrResult) => {
        // 首先验证OCR结果
        if (!get().validateOcrResult(ocrResult)) {
            set({ errors: ['OCR结果包含无效数据，请检查后重试'] });
            return;
        }

        // 1) 读取现有 product_catalog（示例：从 DB 获取 id + canonical_name）
        let existingProducts: Array<{ id: string; canonical_name: string }> = [];
        try {
            const db = await getDbAsync();
            if (db) {
                const res = await db.query('SELECT id, canonical_name FROM product_catalog');
                // db.query 返回的结构可能不同，下面做一次安全映射
                const data = (res.values ?? res) as unknown as Array<Record<string, unknown>>;
                if (Array.isArray(data)) {
                    existingProducts = data.map((r: Record<string, unknown>) => ({ 
                        id: r.id as string, 
                        canonical_name: r.canonical_name as string 
                    }));
                }
            }
        } catch (dbErr) {
            // 如果 DB 不可用，保持 existingProducts 为空（normalizeProduct 仍能工作）
            console.warn('Failed to load existing products from DB:', dbErr);
            existingProducts = [];
        }

        // 2) 读取 normalization rules（可选）
        let rules: Array<{ pattern: string; replacement: string; rule_type?: string; priority?: number }> = [];
        try {
            const db = await getDbAsync();
            if (db) {
                const rr = await db.query('SELECT pattern, replacement, rule_type, priority FROM normalization_rules WHERE enabled = 1');
                const data = (rr.values ?? rr) as unknown as Array<Record<string, unknown>>;
                if (Array.isArray(data)) {
                    rules = data.map((r: Record<string, unknown>) => {
                        const ruleType = r.rule_type as string | undefined;
                        let validType: 'brand' | 'standardize' | 'unit' | 'remove' | undefined = undefined;
                        if (ruleType === 'brand' || ruleType === 'standardize' || ruleType === 'unit' || ruleType === 'remove') {
                            validType = ruleType;
                        }
                        return {
                            pattern: r.pattern as string,
                            replacement: r.replacement as string,
                            rule_type: validType,
                            priority: r.priority as number | undefined
                        };
                    });
                }
            }
        } catch (dbErr) {
            console.warn('Failed to load normalization rules from DB:', dbErr);
            rules = [];
        }

        // 3) 并行归一化每个 item（类型安全）
        const normalizedItems: ReceiptItem[] = await Promise.all(
            ocrResult.items.map(async (it: OcrItem): Promise<ReceiptItem> => {
                // 调用 normalizeProduct（返回 NormalizeResult）
                let norm: NormalizeResult;
                try {
                    // normalizeProduct(ocrText, existingProducts, rules)
                    norm = await normalizeProduct(it.name, existingProducts, rules as NormalizationRule[]);
                } catch (normErr) {
                    console.warn('Normalization failed for item:', it.name, normErr);
                    norm = { product_id: null, canonical_name: it.name, confidence: 0.0, matched_by: 'new' };
                }

                const quantity = typeof it.quantity === 'number' && it.quantity > 0 ? it.quantity : 1;
                const unit_price = (typeof it.amount === 'number' ? it.amount : 0) / quantity;

                const item: ReceiptItem = {
                    id: makeId(),
                    name: it.name,
                    ai_name: it.name,
                    ai_amount: it.amount,
                    product_id: norm.product_id,
                    product_confidence: norm.confidence,
                    product_matched_by: norm.matched_by,
                    unit_price,
                    quantity
                };

                return item;
            })
        );

        // 4) 更新 store（并可在此处写入 receipt_items 表）
        set({
            receipt: { ai_merchant: ocrResult.merchant, ai_date: ocrResult.date },
            items: normalizedItems,
            errors: [] // 清除之前的错误
        });

        console.log('OCR result loaded:', { receipt: ocrResult, items: normalizedItems });
    }
}));