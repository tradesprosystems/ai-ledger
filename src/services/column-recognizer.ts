// src/services/column-recognizer.ts
import type { ColumnMapping, BankConfig } from '../types/csv-import';

/**
 * 列名识别服务
 * 提供更精确的列名匹配算法
 */
export class ColumnRecognizer {
  /**
   * 使用模糊匹配算法识别列名
   */
  static recognizeColumns(headers: string[], config?: BankConfig): ColumnMapping {
    const mapping: ColumnMapping = {};
    
    // 如果有预设配置，优先使用配置中的列变体
    if (config && config.columnVariants) {
      for (const [standardCol, variants] of Object.entries(config.columnVariants)) {
        const matchedHeader = this.findBestMatch(headers, variants);
        if (matchedHeader) {
          (mapping as any)[standardCol] = matchedHeader;
        }
      }
    } else {
      // 使用通用关键词匹配
      for (const header of headers) {
        const similarity = this.calculateSimilarity(header.toLowerCase());

        // 找到最匹配的标准列名
        let bestMatch: string | null = null;
        let bestScore = 0;

        for (const [standardCol, keywords] of Object.entries(similarity)) {
          if (keywords.score > bestScore) {
            bestScore = keywords.score;
            bestMatch = standardCol;
          }
        }

        if (bestMatch && bestScore >= 0.5) { // 阈值为0.5
          (mapping as any)[bestMatch] = header;
        }
      }
    }

    return mapping;
  }

  /**
   * 查找最佳匹配的列头
   */
  private static findBestMatch(headers: string[], variants: string[]): string | null {
    let bestMatch: string | null = null;
    let bestScore = 0;

    for (const header of headers) {
      for (const variant of variants) {
        const score = this.stringSimilarity(header.toLowerCase(), variant.toLowerCase());
        
        if (score > bestScore && score >= 0.5) { // 至少50%相似度
          bestScore = score;
          bestMatch = header;
        }
      }
    }

    return bestMatch;
  }

  /**
   * 计算两个字符串的相似度
   */
  private static stringSimilarity(str1: string, str2: string): number {
    // 简化的相似度计算（Jaccard相似度的一种形式）
    const s1 = str1.trim();
    const s2 = str2.trim();
    
    if (s1 === s2) return 1.0;
    if (s1.length === 0 || s2.length === 0) return 0.0;
    
    // 使用字符级别的相似度
    const set1 = new Set(s1);
    const set2 = new Set(s2);
    
    const intersection = new Set([...set1].filter(x => set2.has(x)));
    const union = new Set([...set1, ...set2]);
    
    return intersection.size / union.size;
  }

  /**
   * 计算给定字符串与各标准列的相似度
   */
  private static calculateSimilarity(input: string): Record<string, { score: number; matches: string[] }> {
    const similarities: Record<string, { score: number; matches: string[] }> = {};
    
    // 定义各列的关键词
    const columnKeywords: Record<string, string[]> = {
      date: [
        'date', 'transaction date', 'txn date', 'post date', 'posting date', 
        'activity date', 'statement date', 'trans date', 'date posted',
        'dt', 'datum', 'fecha', 'jour', 'day'
      ],
      description: [
        'description', 'memo', 'payee', 'details', 'particulars', 'reference information',
        'reference', 'trans description', 'transaction description', 'name', 'payor',
        'desc', 'descr', 'comment', 'comments', 'notes', 'note'
      ],
      amount: [
        'amount', 'cad amount', 'usd amount', 'eur amount', 'cad', 'usd', 'eur',
        'cad$', 'usd$', 'eur$', 'trans amount', 'transaction amount', 'amt',
        'trans amt', 'transaction amt', 'sum', 'total', 'price', 'cost', 'value'
      ],
      credit: [
        'credit', 'credits', 'deposit', 'deposits', 'credit amount', 'deposit amount',
        'credited', 'deposited', 'positive', 'plus', 'inflow', 'income'
      ],
      debit: [
        'debit', 'debits', 'withdrawal', 'withdrawals', 'withdrawn', 'charged',
        'debit amount', 'withdrawal amount', 'negative', 'minus', 'outflow', 'expense'
      ],
      balance: [
        'balance', 'running balance', 'ending balance', 'current balance', 'bal',
        'account balance', 'available balance', 'ledger balance'
      ],
      category: [
        'category', 'categories', 'merchant category', 'mcc', 'tag', 'tags',
        'classification', 'class', 'type', 'group', 'sector'
      ],
      account: [
        'account', 'account number', 'account no', 'acct', 'account id',
        'account name', 'card', 'card number', 'card no'
      ],
      reference_number: [
        'reference', 'reference number', 'ref no', 'ref num', 'transaction id',
        'trans id', 'txn id', 'id', 'identifier', 'code', 'number'
      ]
    };

    // 计算与每个关键词组的相似度
    for (const [colName, keywords] of Object.entries(columnKeywords)) {
      let maxScore = 0;
      const matchedKeywords: string[] = [];

      for (const keyword of keywords) {
        const score = this.stringSimilarity(input, keyword);
        if (score > maxScore) {
          maxScore = score;
        }
        if (score > 0.6) { // 高相似度关键词
          matchedKeywords.push(keyword);
        }
      }

      similarities[colName] = {
        score: maxScore,
        matches: matchedKeywords
      };
    }

    return similarities;
  }

  /**
   * 验证列映射的完整性
   */
  static validateColumnMapping(mapping: ColumnMapping, requiredColumns: string[] = ['date', 'description', 'amount']): { isValid: boolean; missingColumns: string[] } {
    const missingColumns: string[] = [];

    for (const col of requiredColumns) {
      if (!(mapping as any)[col]) {
        missingColumns.push(col);
      }
    }

    return {
      isValid: missingColumns.length === 0,
      missingColumns
    };
  }

  /**
   * 获取推荐的列映射（基于CSV样本数据）
   */
  static suggestColumnMapping(csvSample: { headers: string[]; rows: string[][] }, config?: BankConfig): ColumnMapping {
    // 首先使用配置或自动识别
    const recognizedMapping = this.recognizeColumns(csvSample.headers, config);
    
    // 如果没有足够的匹配，尝试基于数据内容推断
    if (!recognizedMapping.date || !recognizedMapping.amount) {
      // 尝试通过数据内容推断
      const inferredMapping = this.inferFromData(csvSample);
      
      // 合并识别结果和推断结果
      return {
        ...recognizedMapping,
        ...inferredMapping
      };
    }
    
    return recognizedMapping;
  }

  /**
   * 从数据内容推断列映射
   */
  private static inferFromData(csvSample: { headers: string[]; rows: string[][] }): ColumnMapping {
    const mapping: ColumnMapping = {};
    const sampleRows = csvSample.rows.slice(0, 10); // 只检查前10行
    
    // 检查每一列的数据特征
    for (let colIndex = 0; colIndex < csvSample.headers.length; colIndex++) {
      const header = csvSample.headers[colIndex];
      const columnValues = sampleRows.map(row => row[colIndex]).filter(v => v !== undefined);
      
      if (this.looksLikeDate(columnValues)) {
        mapping.date = header;
      } else if (this.looksLikeAmount(columnValues)) {
        mapping.amount = header;
      } else if (this.looksLikeDescription(columnValues)) {
        mapping.description = header;
      } else if (this.looksLikeCredit(columnValues)) {
        mapping.credit = header;
      } else if (this.looksLikeDebit(columnValues)) {
        mapping.debit = header;
      }
    }
    
    return mapping;
  }

  /**
   * 检查列是否像日期列
   */
  private static looksLikeDate(values: string[]): boolean {
    let dateCount = 0;
    
    for (const value of values) {
      if (!value) continue;
      
      // 尝试解析为日期
      const date = new Date(value);
      if (!isNaN(date.getTime())) {
        dateCount++;
      }
    }
    
    return dateCount / values.length >= 0.7; // 70%以上的值是有效日期
  }

  /**
   * 检查列是否像金额列
   */
  private static looksLikeAmount(values: string[]): boolean {
    let amountCount = 0;
    
    for (const value of values) {
      if (!value) continue;
      
      // 移除常见的货币符号和分隔符
      const cleanValue = value.replace(/[^\d.-]/g, '');
      const numericValue = parseFloat(cleanValue);
      
      if (!isNaN(numericValue)) {
        amountCount++;
      }
    }
    
    return amountCount / values.length >= 0.7; // 70%以上的值是有效数字
  }

  /**
   * 检查列是否像描述列
   */
  private static looksLikeDescription(values: string[]): boolean {
    let textCount = 0;
    
    for (const value of values) {
      if (!value) continue;
      
      // 检查是否包含字母和长度
      if (/[a-zA-Z]/.test(value) && value.trim().length > 2) {
        textCount++;
      }
    }
    
    return textCount / values.length >= 0.7; // 70%以上的值包含文本
  }

  /**
   * 检查列是否像贷方金额列
   */
  private static looksLikeCredit(values: string[]): boolean {
    let positiveCount = 0;
    let numericCount = 0;
    
    for (const value of values) {
      if (!value) continue;
      
      const cleanValue = value.replace(/[^\d.-]/g, '');
      const numericValue = parseFloat(cleanValue);
      
      if (!isNaN(numericValue)) {
        numericCount++;
        if (numericValue > 0) {
          positiveCount++;
        }
      }
    }
    
    // 如果大部分数值为正数，可能是贷方列
    return numericCount > 0 && (positiveCount / numericCount) >= 0.7;
  }

  /**
   * 检查列是否像借方金额列
   */
  private static looksLikeDebit(values: string[]): boolean {
    let negativeCount = 0;
    let numericCount = 0;
    
    for (const value of values) {
      if (!value) continue;
      
      const cleanValue = value.replace(/[^\d.-]/g, '');
      const numericValue = parseFloat(cleanValue);
      
      if (!isNaN(numericValue)) {
        numericCount++;
        if (numericValue < 0) {
          negativeCount++;
        }
      }
    }
    
    // 如果大部分数值为负数，可能是借方列
    return numericCount > 0 && (negativeCount / numericCount) >= 0.7;
  }
}