// src/services/enhanced-services.ts
import { enhancedOcrService } from './ocr-enhanced';
import { CurrencyService } from './currency-service';
import { TaxService } from './tax-service';
import { SpendingInsightsService } from './spending-insights-service';
import { initMulticurrencyDb } from '../db/init-multicurrency';

export interface ServiceRegistry {
  ocrService: typeof enhancedOcrService;
  currencyService: CurrencyService;
  taxService: TaxService;
  insightsService: SpendingInsightsService;
}

class EnhancedServiceManager {
  private static instance: EnhancedServiceManager;
  private services: ServiceRegistry | null = null;
  
  private constructor() {}
  
  public static getInstance(): EnhancedServiceManager {
    if (!EnhancedServiceManager.instance) {
      EnhancedServiceManager.instance = new EnhancedServiceManager();
    }
    return EnhancedServiceManager.instance;
  }
  
  /**
   * 初始化所有增强服务
   */
  async initializeServices(): Promise<ServiceRegistry> {
    if (this.services) {
      return this.services;
    }
    
    // 初始化数据库
    await initMulticurrencyDb();
    
    // 初始化服务
    const currencyService = CurrencyService.getInstance();
    const taxService = TaxService.getInstance();
    const insightsService = SpendingInsightsService.getInstance();
    
    this.services = {
      ocrService: enhancedOcrService,
      currencyService,
      taxService,
      insightsService
    };
    
    console.log('所有增强服务已初始化');
    return this.services;
  }
  
  /**
   * 获取服务注册表
   */
  getServices(): ServiceRegistry {
    if (!this.services) {
      throw new Error('服务尚未初始化，请先调用 initializeServices()');
    }
    return this.services;
  }
  
  /**
   * 获取OCR服务
   */
  getOcrService() {
    return this.getServices().ocrService;
  }
  
  /**
   * 获取货币服务
   */
  getCurrencyService() {
    return this.getServices().currencyService;
  }
  
  /**
   * 获取税务服务
   */
  getTaxService() {
    return this.getServices().taxService;
  }
  
  /**
   * 获取洞察服务
   */
  getInsightsService() {
    return this.getServices().insightsService;
  }
}

// 创建全局实例
export const enhancedServiceManager = EnhancedServiceManager.getInstance();

export default enhancedServiceManager;