// src/test/enhanced-features-test.ts

import { enhancedServiceManager } from '../services/enhanced-services';
import { CurrencyService } from '../services/currency-service';
import { TaxService } from '../services/tax-service';
import { OcrValidationEngine } from '../services/ocr-validation-engine';
import { SpendingInsightsService } from '../services/spending-insights-service';

async function testEnhancedFeatures() {
  console.log('🧪 开始测试增强功能...');
  
  try {
    // 1. 测试服务初始化
    console.log('\n1. 初始化所有增强服务...');
    const services = await enhancedServiceManager.initializeServices();
    console.log('✅ 服务初始化成功');
    
    // 2. 测试货币服务
    console.log('\n2. 测试货币服务...');
    const currencyService = services.currencyService;
    console.log('✅ 获取基础货币:', currencyService.getBaseCurrency());
    console.log('✅ 支持的货币:', currencyService.getSupportedCurrencies().slice(0, 5));
    
    // 3. 测试税务服务
    console.log('\n3. 测试税务服务...');
    const taxService = services.taxService;
    taxService.setUserCountry('CA');
    console.log('✅ 设置用户国家为加拿大');
    console.log('✅ 适用的税务分类数量:', taxService.getApplicableTaxCategories().length);
    
    // 4. 测试OCR验证引擎
    console.log('\n4. 测试OCR验证引擎...');
    const validationEngine = new OcrValidationEngine();
    console.log('✅ OCR验证引擎创建成功');
    
    // 5. 测试洞察服务
    console.log('\n5. 测试洞察服务...');
    const insightsService = new SpendingInsightsService();
    console.log('✅ 洞察服务创建成功');
    
    // 6. 测试一些基本功能
    console.log('\n6. 测试基本功能...');
    
    // 测试货币转换
    const cadToUsd = await currencyService.convertAmount(100, 'CAD', 'USD');
    console.log(`✅ 100 CAD ≈ ${cadToUsd.toFixed(2)} USD`);
    
    // 测试税务分类建议
    const taxCategory = taxService.suggestTaxCategory('Shoppers Drug Mart', 'prescription medication', 50);
    console.log('✅ 税务分类建议:', taxCategory?.name || '无匹配');
    
    // 测试金额格式化
    const formattedAmount = currencyService.formatAmount(1234.56, 'CAD');
    console.log('✅ 金额格式化:', formattedAmount);
    
    console.log('\n🎉 所有增强功能测试通过！');
    
  } catch (error) {
    console.error('❌ 测试失败:', error);
    process.exit(1);
  }
}

// 运行测试
testEnhancedFeatures();