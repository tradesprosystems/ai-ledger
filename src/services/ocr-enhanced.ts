// src/services/ocr-enhanced.ts
import { recognizeReceipt, OcrResult as OriginalOcrResult, OcrItem as OriginalOcrItem } from './ocr';
import { OcrValidationEngine, OcrResult as ValidatedOcrResult, OcrItem as ValidatedOcrItem, ValidationResult } from './ocr-validation-engine';
import { TaxService } from './tax-service';
import { CurrencyService } from './currency-service';

export interface EnhancedOcrResult {
  merchant: string;
  date: string;
  items: EnhancedOcrItem[];
  total: number;
  tax?: number;
  discount?: number;
  currency: string;
  validation: ValidationResult;
  taxInsights: Array<{
    itemId: string;
    category: string;
    deductible: boolean;
    potentialSavings?: number;
  }>;
  confidenceScore: number;
}

export interface EnhancedOcrItem extends ValidatedOcrItem {
  id: string;
  taxCategory?: string;
  taxDeductible: boolean;
  convertedAmount?: number; // 金额转换后的值
  originalCurrency: string;
  confidence: number;
}

export class EnhancedOcrService {
  private validationEngine: OcrValidationEngine;
  private taxService: TaxService;
  private currencyService: CurrencyService;
  
  constructor() {
    this.validationEngine = new OcrValidationEngine();
    this.taxService = TaxService.getInstance();
    this.currencyService = CurrencyService.getInstance();
  }
  
  /**
   * 执行增强版OCR识别，包含验证、税务分析和货币转换
   */
  async recognizeReceiptEnhanced(imagePath: string, targetCurrency: string = 'CAD'): Promise<EnhancedOcrResult> {
    // 1. 执行基础OCR识别
    const originalResult = await recognizeReceipt(imagePath);
    
    // 2. 添加总金额（这里假设原始OCR结果中有总金额）
    const enhancedOriginal: ValidatedOcrResult = {
      ...originalResult,
      total: this.calculateTotal(originalResult.items),
      tax: undefined,
      discount: undefined
    };
    
    // 3. 验证OCR结果
    const validationResult = this.validationEngine.validateOcrResult(enhancedOriginal);
    
    // 4. 转换为增强版项目 (处理异步操作)
    const enhancedItemsPromises: Promise<EnhancedOcrItem>[] = validationResult.items.map(async (item) => {
      // 生成ID
      const itemId = this.generateId();
      
      // 获取税务信息
      const taxInfo = this.taxService.calculateTaxInfo(enhancedOriginal.merchant, item.name, item.amount);
      
      // 获取目标货币的转换金额
      const convertedAmount = await this.convertCurrencyIfNeeded(item.amount, 'CAD', targetCurrency);
      
      return {
        ...item,
        id: itemId,
        taxCategory: taxInfo?.category,
        taxDeductible: taxInfo?.deductible || false,
        convertedAmount,
        originalCurrency: 'CAD', // 假设OCR返回的是CAD
        confidence: this.calculateItemConfidence(item, validationResult.conflicts)
      };
    });
    
    const enhancedItems: EnhancedOcrItem[] = await Promise.all(enhancedItemsPromises);
    
    // 5. 准备税务洞察
    const taxInsights = enhancedItems
      .filter(item => item.taxDeductible)
      .map(item => ({
        itemId: item.id,
        category: item.taxCategory || 'unknown',
        deductible: item.taxDeductible,
        potentialSavings: item.taxDeductible ? item.amount * 0.25 : undefined // 假设计算潜在节省
      }));
    
    // 6. 构建最终结果
    return {
      merchant: enhancedOriginal.merchant,
      date: enhancedOriginal.date,
      items: enhancedItems,
      total: enhancedOriginal.total,
      currency: targetCurrency,
      validation: validationResult,
      taxInsights,
      confidenceScore: validationResult.confidenceScore
    };
  }
  
  /**
   * 计算项目总金额
   */
  private calculateTotal(items: ValidatedOcrItem[]): number {
    return items.reduce((sum, item) => {
      if (!item.semanticRole || item.semanticRole === 'item') {
        return sum + item.amount;
      }
      return sum;
    }, 0);
  }
  
  /**
   * 如需要，转换货币
   */
  private async convertCurrencyIfNeeded(amount: number, fromCurrency: string, toCurrency: string): Promise<number> {
    if (fromCurrency === toCurrency) {
      return amount;
    }
    
    return await this.currencyService.convertAmount(amount, fromCurrency, toCurrency);
  }
  
  /**
   * 计算单个项目置信度
   */
  private calculateItemConfidence(item: ValidatedOcrItem, conflicts: any[]): number {
    // 基础置信度为1.0，根据冲突减少
    let confidence = 1.0;
    
    // 检查与此项目相关的冲突
    const itemConflicts = conflicts.filter(conflict => 
      conflict.message.includes(item.name)
    );
    
    for (const conflict of itemConflicts) {
      switch (conflict.severity) {
        case 'high':
          confidence -= 0.4;
          break;
        case 'medium':
          confidence -= 0.2;
          break;
        case 'low':
          confidence -= 0.1;
          break;
      }
    }
    
    return Math.max(0, Math.min(1, confidence));
  }
  
  /**
   * 生成唯一ID
   */
  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
  }
  
  /**
   * 获取验证引擎实例
   */
  getValidationEngine(): OcrValidationEngine {
    return this.validationEngine;
  }
  
  /**
   * 获取税务服务实例
   */
  getTaxService(): TaxService {
    return this.taxService;
  }
  
  /**
   * 获取货币服务实例
   */
  getCurrencyService(): CurrencyService {
    return this.currencyService;
  }
}

// 导出单例实例
export const enhancedOcrService = new EnhancedOcrService();