// src/services/ocr-validation-engine.ts

export interface OcrItem {
  name: string;
  amount: number;
  quantity?: number;
  raw?: string;
  semanticRole?: 'item' | 'staff_info' | 'loyalty_info' | 'payment_info' | 'tax_info';
}

export interface OcrResult {
  merchant: string;
  date: string; // ISO 日期字符串
  items: OcrItem[];
  total: number;
  tax?: number;
  discount?: number;
}

export interface ValidationConflict {
  type: 'amount_mismatch' | 'date_inconsistency' | 'semantic_error' | 'currency_mismatch';
  severity: 'low' | 'medium' | 'high';
  message: string;
  suggestedFix: string;
}

export interface ValidationResult {
  items: OcrItem[];
  conflicts: ValidationConflict[];
  confidenceScore: number;
  recommendations: ValidationRecommendation[];
}

export interface ValidationRecommendation {
  type: 'correction' | 'categorization' | 'tax_deduction';
  message: string;
  action: () => void;
}

export class OcrValidationEngine {
  /**
   * 验证OCR结果的完整性和合理性
   */
  validateOcrResult(ocrResult: OcrResult): ValidationResult {
    const conflicts: ValidationConflict[] = [];
    
    // 1. 金额一致性检查
    const itemTotal = ocrResult.items.reduce((sum, item) => sum + item.amount, 0);
    if (Math.abs(itemTotal - ocrResult.total) > 0.01) {
      conflicts.push({
        type: 'amount_mismatch',
        severity: 'high',
        message: `项目合计(${itemTotal.toFixed(2)})与小票总额(${ocrResult.total.toFixed(2)})不符`,
        suggestedFix: '请确认是否包含税费或折扣'
      });
    }
    
    // 2. 日期格式验证
    const dateRegex = /^\d{4}-\d{2}-\d{2}/;
    if (!dateRegex.test(ocrResult.date)) {
      conflicts.push({
        type: 'date_inconsistency',
        severity: 'medium',
        message: `日期格式不正确: ${ocrResult.date}`,
        suggestedFix: '请手动修正日期格式'
      });
    }
    
    // 3. 语义角色识别
    const processedItems = ocrResult.items.map(item => {
      const enhancedItem = { ...item };
      
      // 识别员工信息
      if (this.isStaffInfo(item.name)) {
        enhancedItem.semanticRole = 'staff_info';
        conflicts.push({
          type: 'semantic_error',
          severity: 'low',
          message: `检测到员工信息: ${item.name}`,
          suggestedFix: '此项目将不会计入消费记录'
        });
      } 
      // 识别积分/优惠信息
      else if (this.isLoyaltyInfo(item.name)) {
        enhancedItem.semanticRole = 'loyalty_info';
        conflicts.push({
          type: 'semantic_error',
          severity: 'low',
          message: `检测到积分/优惠信息: ${item.name}`,
          suggestedFix: '此项目将不会计入消费记录'
        });
      }
      // 识别付款信息
      else if (this.isPaymentInfo(item.name)) {
        enhancedItem.semanticRole = 'payment_info';
        conflicts.push({
          type: 'semantic_error',
          severity: 'low',
          message: `检测到付款信息: ${item.name}`,
          suggestedFix: '此项目将不会计入消费记录'
        });
      }
      
      return enhancedItem;
    });
    
    // 4. 金额合理性检查
    for (const item of processedItems) {
      if (item.semanticRole === 'item' || !item.semanticRole) {
        if (typeof item.amount !== 'number' || item.amount <= 0) {
          conflicts.push({
            type: 'amount_mismatch',
            severity: 'high',
            message: `商品金额无效: ${item.name}, 金额: ${item.amount}`,
            suggestedFix: '请手动输入正确的金额'
          });
        }
        
        if (item.amount > 10000) { // 设置合理上限
          conflicts.push({
            type: 'amount_mismatch',
            severity: 'medium',
            message: `商品金额超出合理范围: ${item.name}, 金额: ${item.amount}`,
            suggestedFix: '请确认金额是否正确'
          });
        }
      }
    }
    
    // 计算总体置信度
    const confidenceScore = this.calculateConfidence(ocrResult, conflicts);
    
    // 生成建议
    const recommendations = this.generateRecommendations(conflicts, ocrResult);
    
    return {
      items: processedItems.filter(item => 
        !item.semanticRole || item.semanticRole === 'item'
      ), // 只返回有效项目
      conflicts,
      confidenceScore,
      recommendations
    };
  }
  
  /**
   * 识别是否为员工信息
   */
  private isStaffInfo(name: string): boolean {
    const staffKeywords = [
      'cashier', 'clerk', 'employee', 'served by', 'attendant', 'server',
      'caisse', 'employé', 'serveur', 'atendente', 'cajero'
    ];
    const lowerName = name.toLowerCase();
    return staffKeywords.some(keyword => lowerName.includes(keyword));
  }
  
  /**
   * 识别是否为积分/优惠信息
   */
  private isLoyaltyInfo(name: string): boolean {
    const loyaltyKeywords = [
      'points', 'rewards', 'balance', 'member', 'card', 'loyalty',
      'points', 'récompenses', 'carte', 'fidélité'
    ];
    const lowerName = name.toLowerCase();
    return loyaltyKeywords.some(keyword => lowerName.includes(keyword));
  }
  
  /**
   * 识别是否为付款信息
   */
  private isPaymentInfo(name: string): boolean {
    const paymentKeywords = [
      'payment', 'paid', 'card', 'visa', 'mastercard', 'amex', 'debit',
      'paiement', 'payé', 'carte de crédit', 'débit'
    ];
    const lowerName = name.toLowerCase();
    return paymentKeywords.some(keyword => lowerName.includes(keyword));
  }
  
  /**
   * 计算OCR结果的整体置信度
   */
  private calculateConfidence(ocrResult: OcrResult, conflicts: ValidationConflict[]): number {
    let baseScore = 1.0;
    
    // 根据冲突严重程度扣分
    for (const conflict of conflicts) {
      switch (conflict.severity) {
        case 'high':
          baseScore -= 0.3;
          break;
        case 'medium':
          baseScore -= 0.15;
          break;
        case 'low':
          baseScore -= 0.05;
          break;
      }
    }
    
    // 确保分数在0-1之间
    return Math.max(0, Math.min(1, baseScore));
  }
  
  /**
   * 生成处理建议
   */
  private generateRecommendations(conflicts: ValidationConflict[], ocrResult: OcrResult): ValidationRecommendation[] {
    const recommendations: ValidationRecommendation[] = [];
    
    // 如果有金额不匹配，建议检查税率
    const amountConflict = conflicts.find(c => c.type === 'amount_mismatch');
    if (amountConflict && ocrResult.tax) {
      recommendations.push({
        type: 'correction',
        message: `检测到金额差异，可能是由于税额(${ocrResult.tax})未正确分配`,
        action: () => {
          console.log('自动分配税额到各项目');
        }
      });
    }
    
    // 如果有日期问题，建议使用当前日期
    const dateConflict = conflicts.find(c => c.type === 'date_inconsistency');
    if (dateConflict) {
      recommendations.push({
        type: 'correction',
        message: `使用当前日期: ${new Date().toISOString().split('T')[0]} 作为交易日期`,
        action: () => {
          ocrResult.date = new Date().toISOString().split('T')[0];
        }
      });
    }
    
    return recommendations;
  }
}