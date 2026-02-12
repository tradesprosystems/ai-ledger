// src/services/csv-import.ts
import type { BankTransaction, ColumnMapping, CsvParseResult, CsvImportProgress, BankConfig } from '../types/csv-import';
import { BankConfigService } from './bank-config';
import { ColumnRecognizer } from './column-recognizer';
import { makeId } from './id-generator'; // Assuming we have an id generator utility

/**
 * CSV导入服务
 */
export class CsvImportService {
  /**
   * 解析CSV内容并尝试自动识别银行格式
   */
  static async parseCsv(
    csvContent: string,
    onProgress?: (progress: CsvImportProgress) => void
  ): Promise<CsvParseResult> {
    // 更新进度
    onProgress?.({ 
      stage: 'parsing', 
      progress: 10, 
      message: 'Detecting CSV format...' 
    });

    // 首先尝试解析CSV
    const parsedData = this.parseRawCsv(csvContent);
    
    if (!parsedData.headers || parsedData.rows.length === 0) {
      return {
        transactions: [],
        detectedConfig: {},
        columnMapping: {},
        errors: ['Unable to parse CSV content'],
        warnings: []
      };
    }

    // 更新进度
    onProgress?.({ 
      stage: 'parsing', 
      progress: 30, 
      message: 'Analyzing column structure...' 
    });

    // 尝试识别银行配置
    const suggestedConfig = BankConfigService.suggestConfig(parsedData.headers) || undefined;
    
    // 更新进度
    onProgress?.({ 
      stage: 'parsing', 
      progress: 50, 
      message: 'Mapping columns...' 
    });

    // 自动映射列
    const columnMapping = this.autoMapColumns(parsedData.headers, suggestedConfig);
    
    // 转换数据为内部格式
    const transactions = this.convertToTransactions(parsedData.rows, columnMapping);
    
    // 更新进度
    onProgress?.({ 
      stage: 'parsing', 
      progress: 80, 
      message: 'Validating transactions...' 
    });

    // 验证数据
    const validation = this.validateTransactions(transactions);
    
    // 更新进度
    onProgress?.({ 
      stage: 'completed', 
      progress: 100, 
      message: `Parsed ${transactions.length} transactions` 
    });

    return {
      transactions,
      detectedConfig: suggestedConfig ? { id: suggestedConfig.id, name: suggestedConfig.name } : {},
      columnMapping,
      errors: validation.errors,
      warnings: validation.warnings
    };
  }

  /**
   * 解析原始CSV内容
   */
  private static parseRawCsv(csvContent: string): { headers: string[], rows: string[][] } {
    // 简单的CSV解析实现（实际项目中可能使用PapaParse库）
    const lines = csvContent.split(/\r?\n/).filter(line => line.trim() !== '');
    
    if (lines.length === 0) {
      return { headers: [], rows: [] };
    }

    // 简单的CSV行解析（处理带引号的字段）
    const headers = CsvImportService.parseCsvLine(lines[0]);
    
    const rows: string[][] = [];
    for (let i = 1; i < lines.length; i++) {
      const row = CsvImportService.parseCsvLine(lines[i]);
      if (row.length > 0) {
        rows.push(row);
      }
    }

    return { headers, rows };
  }

  /**
   * 解析单行CSV数据（处理引号包围的字段）
   */
  private static parseCsvLine(line: string): string[] {
    const result: string[] = [];
    let currentField = '';
    let inQuotes = false;
    let i = 0;

    while (i < line.length) {
      const char = line[i];

      if (char === '"') {
        if (inQuotes && i + 1 < line.length && line[i + 1] === '"') {
          // 处理双引号转义
          currentField += '"';
          i += 2;
          continue;
        }
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(currentField.trim());
        currentField = '';
      } else {
        currentField += char;
      }

      i++;
    }

    result.push(currentField.trim());
    return result;
  }

  /**
   * 自动映射CSV列到标准交易字段
   */
  private static autoMapColumns(headers: string[], config?: BankConfig): ColumnMapping {
    // 使用ColumnRecognizer进行更精确的匹配
    return ColumnRecognizer.recognizeColumns(headers, config);
  }

  /**
   * 检查字符串是否包含任何关键词
   */
  private static containsAny(text: string, keywords: string[]): boolean {
    return keywords.some(keyword => text.includes(keyword.toLowerCase()));
  }

  /**
   * 将CSV行数据转换为内部交易格式
   */
  private static convertToTransactions(rows: string[][], columnMapping: ColumnMapping): BankTransaction[] {
    const transactions: BankTransaction[] = [];

    for (const row of rows) {
      const transaction = this.rowToTransaction(row, columnMapping);
      if (transaction) {
        transactions.push(transaction);
      }
    }

    return transactions;
  }

  /**
   * 将单行CSV数据转换为交易对象
   */
  private static rowToTransaction(row: string[], columnMapping: ColumnMapping): BankTransaction | null {
    // 获取列索引
    const dateIdx = this.getColumnIndex(columnMapping.date, row);
    const descIdx = this.getColumnIndex(columnMapping.description, row);
    const amountIdx = this.getColumnIndex(columnMapping.amount, row);
    const creditIdx = this.getColumnIndex(columnMapping.credit, row);
    const debitIdx = this.getColumnIndex(columnMapping.debit, row);
    const balanceIdx = this.getColumnIndex(columnMapping.balance, row);
    const categoryIdx = this.getColumnIndex(columnMapping.category, row);
    const accountIdx = this.getColumnIndex(columnMapping.account, row);
    const refIdx = this.getColumnIndex(columnMapping.reference_number, row);

    // 检查必需字段是否存在
    if (dateIdx === -1 || (amountIdx === -1 && creditIdx === -1 && debitIdx === -1)) {
      return null; // 缺少必需字段，跳过此行
    }

    // 解析日期
    let dateStr = '';
    if (dateIdx !== -1) {
      dateStr = row[dateIdx]?.trim();
    }

    // 解析描述
    let description = '';
    if (descIdx !== -1) {
      description = row[descIdx]?.trim() || '';
    }

    // 解析金额
    let amount = 0;
    if (amountIdx !== -1) {
      // 如果有单一金额字段，直接解析
      const amountStr = row[amountIdx]?.trim();
      if (amountStr) {
        // 移除货币符号和逗号
        const cleanAmount = amountStr.replace(/[^\d.-]/g, '');
        const parsedAmount = parseFloat(cleanAmount);
        if (!isNaN(parsedAmount)) {
          amount = parsedAmount;
        }
      }
    } else if (creditIdx !== -1 || debitIdx !== -1) {
      // 如果有分离的借贷字段
      if (creditIdx !== -1) {
        const creditStr = row[creditIdx]?.trim();
        if (creditStr) {
          const cleanCredit = creditStr.replace(/[^\d.-]/g, '');
          const parsedCredit = parseFloat(cleanCredit);
          if (!isNaN(parsedCredit)) {
            amount += parsedCredit;
          }
        }
      }
      if (debitIdx !== -1) {
        const debitStr = row[debitIdx]?.trim();
        if (debitStr) {
          const cleanDebit = debitStr.replace(/[^\d.-]/g, '');
          const parsedDebit = parseFloat(cleanDebit);
          if (!isNaN(parsedDebit)) {
            amount -= parsedDebit; // 借方为负
          }
        }
      }
    }

    // 创建交易对象
    const transaction: BankTransaction = {
      id: makeId(),
      date: this.normalizeDate(dateStr),
      description,
      amount,
      ...(balanceIdx !== -1 && { balance: parseFloat(row[balanceIdx]?.replace(/[^\d.-]/g, '') || '0') }),
      ...(categoryIdx !== -1 && { category: row[categoryIdx]?.trim() }),
      ...(accountIdx !== -1 && { account: row[accountIdx]?.trim() }),
      ...(refIdx !== -1 && { reference_number: row[refIdx]?.trim() })
    };

    return transaction;
  }

  /**
   * 获取列在行中的索引
   */
  private static getColumnIndex(colName: string | undefined, row: string[]): number {
    if (!colName) return -1;
    return row.findIndex(cell => cell?.trim() === colName.trim());
  }

  /**
   * 标准化日期格式为ISO字符串
   */
  private static normalizeDate(dateStr: string): string {
    if (!dateStr) return new Date().toISOString();

    // 尝试不同的日期格式
    let date: Date | null = null;

    // 尝试 MM/dd/yyyy 格式
    const mmddyyyy = dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (mmddyyyy) {
      const [, month, day, year] = mmddyyyy;
      date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    }

    // 尝试 dd/MM/yyyy 格式
    const ddmmyyyy = dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (ddmmyyyy && !date) {
      const [, day, month, year] = ddmmyyyy;
      date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    }

    // 尝试 yyyy-MM-dd 格式
    const yyyymmdd = dateStr.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (yyyymmdd && !date) {
      const [, year, month, day] = yyyymmdd;
      date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    }

    // 如果以上都不匹配，尝试直接解析
    if (!date) {
      date = new Date(dateStr);
    }

    // 如果日期无效，返回当前日期
    if (isNaN(date.getTime())) {
      return new Date().toISOString();
    }

    return date.toISOString().split('T')[0]; // 返回 YYYY-MM-DD 格式
  }

  /**
   * 验证交易数据
   */
  private static validateTransactions(transactions: BankTransaction[]): { errors: string[]; warnings: string[] } {
    const errors: string[] = [];
    const warnings: string[] = [];

    for (let i = 0; i < transactions.length; i++) {
      const txn = transactions[i];

      // 验证必需字段
      if (!txn.date) {
        errors.push(`Transaction ${i + 1}: Missing date`);
      }

      if (!txn.description) {
        warnings.push(`Transaction ${i + 1}: Missing description`);
      }

      if (isNaN(txn.amount)) {
        errors.push(`Transaction ${i + 1}: Invalid amount`);
      }
    }

    return { errors, warnings };
  }

  /**
   * 从文件导入CSV
   */
  static async importFromFile(
    file: File,
    onProgress?: (progress: CsvImportProgress) => void
  ): Promise<CsvParseResult> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = async (e) => {
        try {
          const content = e.target?.result as string;
          const result = await CsvImportService.parseCsv(content, onProgress);
          resolve(result);
        } catch (error) {
          reject(error);
        }
      };

      reader.onerror = () => {
        reject(new Error('Failed to read file'));
      };

      reader.readAsText(file);
    });
  }
}