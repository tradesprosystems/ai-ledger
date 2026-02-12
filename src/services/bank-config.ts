// src/services/bank-config.ts
import type { BankConfig } from '../types/csv-import';

// 预定义的银行配置
const PREDEFINED_CONFIGS: Record<string, BankConfig> = {
  'td-bank-ca': {
    id: 'td-bank-ca',
    name: 'TD Bank (Canada)',
    dateFormat: 'MM/dd/yyyy',
    amountFormat: 'signed',
    hasHeader: true,
    columnVariants: {
      date: ['Date', 'Transaction Date', 'DATE', 'TRANSACTION_DATE', 'Txn Date'],
      description: ['Description', 'Memo', 'Transaction Description', 'DESCRIPTION', 'MEMO', 'Details'],
      amount: ['Amount', 'CAD Amount', 'AMOUNT', 'CAD_AMOUNT', 'Txn Amount']
    },
    skipRows: 0,
    delimiter: ',',
    encoding: 'utf-8'
  },
  'rbc-ca': {
    id: 'rbc-ca',
    name: 'Royal Bank of Canada',
    dateFormat: 'yyyy-MM-dd',
    amountFormat: 'signed',
    hasHeader: true,
    columnVariants: {
      date: ['Date', 'Transaction Date', 'DATE', 'TRANSACTION_DATE', 'Activity Date', 'TRANSACTION_DT'],
      description: ['Description', 'Payee', 'Transaction', 'DESCRIPTION', 'PAYEE', 'TRANSACTION'],
      amount: ['Amount', 'CAD', 'CAD$', 'AMOUNT', 'CAD_AMT', 'AMT']
    },
    skipRows: 0,
    delimiter: ',',
    encoding: 'utf-8'
  },
  'chase-us': {
    id: 'chase-us',
    name: 'Chase Bank (USA)',
    dateFormat: 'MM/dd/yyyy',
    amountFormat: 'signed',
    hasHeader: true,
    columnVariants: {
      date: ['Date', 'Transaction Date', 'DATE', 'POST DATE', 'Trans Date', 'TXN_DATE'],
      description: ['Description', 'Memo', 'Payee', 'Description', 'MEMO', 'PAYEE', 'TRANSACTION DESCRIPTION'],
      amount: ['Amount', 'Amount ($)', 'AMOUNT', 'AMT', 'TRANS AMT', 'AMOUNT ($)']
    },
    skipRows: 0,
    delimiter: ',',
    encoding: 'utf-8'
  },
  'bmo-ca': {
    id: 'bmo-ca',
    name: 'Bank of Montreal (Canada)',
    dateFormat: 'MM/dd/yyyy',
    amountFormat: 'signed',
    hasHeader: true,
    columnVariants: {
      date: ['Date', 'Transaction Date', 'DATE', 'TRANSACTION_DATE', 'Txn Date'],
      description: ['Description', 'Memo', 'Details', 'DESCRIPTION', 'MEMO', 'TXN DETAILS'],
      amount: ['Amount', 'CAD', 'AMOUNT', 'CAD$', 'TXN AMOUNT']
    },
    skipRows: 0,
    delimiter: ',',
    encoding: 'utf-8'
  },
  'cibc-ca': {
    id: 'cibc-ca',
    name: 'CIBC (Canada)',
    dateFormat: 'dd/MM/yyyy',
    amountFormat: 'signed',
    hasHeader: true,
    columnVariants: {
      date: ['Date', 'Transaction Date', 'DATE', 'TRANSACTION_DATE', 'Txn Date'],
      description: ['Description', 'Particulars', 'DESCRIPTION', 'PARTICULARS', 'Details'],
      amount: ['Amount', 'CAD', 'AMOUNT', 'CAD$']
    },
    skipRows: 0,
    delimiter: ',',
    encoding: 'utf-8'
  },
  'scotiabank-ca': {
    id: 'scotiabank-ca',
    name: 'Scotiabank (Canada)',
    dateFormat: 'MM/dd/yyyy',
    amountFormat: 'signed',
    hasHeader: true,
    columnVariants: {
      date: ['Date', 'Transaction Date', 'DATE', 'TRANSACTION_DATE'],
      description: ['Description', 'Payee', 'Details', 'DESCRIPTION', 'PAYEE'],
      amount: ['Amount', 'CAD', 'AMOUNT', 'CAD$']
    },
    skipRows: 0,
    delimiter: ',',
    encoding: 'utf-8'
  },
  'bank-of-america-us': {
    id: 'bank-of-america-us',
    name: 'Bank of America (USA)',
    dateFormat: 'MM/dd/yyyy',
    amountFormat: 'signed',
    hasHeader: true,
    columnVariants: {
      date: ['Date Posted', 'Posted Date', 'DATE POSTED', 'POST DATE', 'DATE'],
      description: ['Reference Information', 'Description', 'PAYEE', 'DESCRIPTION', 'MEMO'],
      amount: ['Amount', 'AMOUNT', 'AMT', 'TRANS AMT']
    },
    skipRows: 0,
    delimiter: ',',
    encoding: 'utf-8'
  },
  'wells-fargo-us': {
    id: 'wells-fargo-us',
    name: 'Wells Fargo (USA)',
    dateFormat: 'MM/dd/yyyy',
    amountFormat: 'signed',
    hasHeader: true,
    columnVariants: {
      date: ['Date', 'TRANSACTION DATE', 'POST DATE', 'DATE'],
      description: ['Description', 'TRANSACTION DESCRIPTION', 'PURCHASE DESCRIPTION', 'MEMO'],
      amount: ['Amount', 'AMOUNT', 'AMT']
    },
    skipRows: 0,
    delimiter: ',',
    encoding: 'utf-8'
  }
};

/**
 * 银行配置管理服务
 */
export class BankConfigService {
  /**
   * 获取所有支持的银行配置
   */
  static getAllConfigs(): BankConfig[] {
    return Object.values(PREDEFINED_CONFIGS);
  }

  /**
   * 根据ID获取特定银行配置
   */
  static getConfig(bankId: string): BankConfig | undefined {
    return PREDEFINED_CONFIGS[bankId];
  }

  /**
   * 根据名称搜索银行配置
   */
  static findConfigByName(name: string): BankConfig | undefined {
    return Object.values(PREDEFINED_CONFIGS).find(
      config => config.name.toLowerCase().includes(name.toLowerCase())
    );
  }

  /**
   * 获取推荐的银行配置（基于CSV头部信息）
   */
  static suggestConfig(csvHeaders: string[]): BankConfig | null {
    // 计算每个配置与CSV头部的匹配分数
    const scores: { config: BankConfig; score: number }[] = [];

    for (const config of Object.values(PREDEFINED_CONFIGS)) {
      let score = 0;

      // 检查必需列的匹配情况
      const requiredColumns = ['date', 'description', 'amount'];
      
      for (const col of requiredColumns) {
        const variants = config.columnVariants[col] || [];
        const matched = csvHeaders.some(header => 
          variants.some(variant => 
            variant.toLowerCase().includes(header.toLowerCase()) || 
            header.toLowerCase().includes(variant.toLowerCase())
          )
        );
        
        if (matched) {
          score += 1;
        }
      }

      scores.push({ config, score });
    }

    // 返回得分最高的配置（如果分数大于0）
    const sortedScores = scores.sort((a, b) => b.score - a.score);
    return sortedScores[0]?.score > 0 ? sortedScores[0].config : null;
  }

  /**
   * 添加或更新银行配置
   */
  static addOrUpdateConfig(config: BankConfig): void {
    PREDEFINED_CONFIGS[config.id] = config;
  }
}