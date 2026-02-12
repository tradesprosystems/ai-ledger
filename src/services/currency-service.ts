// src/services/currency-service.ts

export interface ExchangeRate {
  from: string;
  to: string;
  rate: number;
  timestamp: string;
}

export interface CurrencyConfig {
  baseCurrency: string;
  supportedCurrencies: string[];
  defaultExchangeRates: Record<string, number>;
}

export class CurrencyService {
  private static instance: CurrencyService;
  private rates: Map<string, ExchangeRate> = new Map();
  private config: CurrencyConfig;
  
  private constructor() {
    // 默认配置
    this.config = {
      baseCurrency: 'CAD',
      supportedCurrencies: ['CAD', 'USD', 'EUR', 'GBP', 'JPY', 'CNY', 'INR', 'AUD'],
      defaultExchangeRates: {
        'USD': 0.74, // 示例汇率
        'EUR': 0.68,
        'GBP': 0.58,
        'JPY': 83.5,
        'CNY': 5.15,
        'INR': 56.25,
        'AUD': 1.02
      }
    };
  }
  
  public static getInstance(): CurrencyService {
    if (!CurrencyService.instance) {
      CurrencyService.instance = new CurrencyService();
    }
    return CurrencyService.instance;
  }
  
  /**
   * 获取支持的货币列表
   */
  getSupportedCurrencies(): string[] {
    return [...this.config.supportedCurrencies];
  }
  
  /**
   * 设置基础货币
   */
  setBaseCurrency(currency: string): void {
    if (this.config.supportedCurrencies.includes(currency)) {
      this.config.baseCurrency = currency;
    } else {
      throw new Error(`不支持的货币: ${currency}`);
    }
  }
  
  /**
   * 获取基础货币
   */
  getBaseCurrency(): string {
    return this.config.baseCurrency;
  }
  
  /**
   * 获取指定货币对的汇率
   */
  async getExchangeRate(from: string, to: string): Promise<number> {
    const pairKey = `${from}_${to}`;
    
    // 检查是否有缓存的汇率
    const cached = this.rates.get(pairKey);
    if (cached && this.isRateFresh(cached.timestamp)) {
      return cached.rate;
    }
    
    // 如果是相同货币，直接返回1
    if (from === to) {
      return 1.0;
    }
    
    // 尝试从缓存或默认汇率获取
    if (from === this.config.baseCurrency && this.config.defaultExchangeRates[to]) {
      return this.config.defaultExchangeRates[to];
    }
    
    if (to === this.config.baseCurrency && this.config.defaultExchangeRates[from]) {
      return 1.0 / this.config.defaultExchangeRates[from];
    }
    
    // TODO: 实际调用外部汇率API
    // 对于演示，返回默认汇率或估算值
    const rate = await this.fetchLiveRate(from, to);
    
    // 缓存汇率
    this.rates.set(pairKey, {
      from,
      to,
      rate,
      timestamp: new Date().toISOString()
    });
    
    return rate;
  }
  
  /**
   * 转换金额
   */
  async convertAmount(amount: number, from: string, to: string): Promise<number> {
    if (from === to) {
      return amount;
    }
    
    const rate = await this.getExchangeRate(from, to);
    return amount * rate;
  }
  
  /**
   * 格式化金额显示
   */
  formatAmount(amount: number, currency: string = this.config.baseCurrency): string {
    const formatter = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    
    return formatter.format(amount);
  }
  
  /**
   * 解析金额字符串
   */
  parseAmount(amountStr: string, currency: string = this.config.baseCurrency): number {
    // 移除货币符号和空格
    const numStr = amountStr.replace(/[^\d.-]/g, '');
    return parseFloat(numStr) || 0;
  }
  
  /**
   * 检查汇率是否仍然新鲜（不超过1小时）
   */
  private isRateFresh(timestamp: string): boolean {
    const now = new Date().getTime();
    const rateTime = new Date(timestamp).getTime();
    return (now - rateTime) < (60 * 60 * 1000); // 1小时
  }
  
  /**
   * 获取实时汇率（模拟实现，实际应调用API）
   */
  private async fetchLiveRate(from: string, to: string): Promise<number> {
    // 这里应该调用实际的汇率API
    // 为了演示目的，我们返回一个估算值或默认值
    console.log(`正在获取 ${from} 到 ${to} 的实时汇率...`);
    
    // 如果有默认汇率，使用它
    if (from === this.config.baseCurrency && this.config.defaultExchangeRates[to]) {
      return this.config.defaultExchangeRates[to];
    }
    
    if (to === this.config.baseCurrency && this.config.defaultExchangeRates[from]) {
      return 1.0 / this.config.defaultExchangeRates[from];
    }
    
    // 默认返回1（相同货币）或其他处理
    return from === to ? 1.0 : 1.0;
  }
  
  /**
   * 更新汇率
   */
  updateRate(from: string, to: string, rate: number): void {
    const pairKey = `${from}_${to}`;
    this.rates.set(pairKey, {
      from,
      to,
      rate,
      timestamp: new Date().toISOString()
    });
  }
  
  /**
   * 获取所有缓存的汇率
   */
  getAllRates(): ExchangeRate[] {
    return Array.from(this.rates.values());
  }
}