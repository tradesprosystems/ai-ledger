// src/services/tax-service.ts

export interface TaxCategory {
  id: string;
  name: string;
  deductible: boolean;
  description: string;
  countries: string[];
  maxDeduction?: number; // 最大扣除额度
  rate?: number; // 税率（如果是销售税）
}

export interface TaxCalculation {
  category: string;
  amount: number;
  deductible: boolean;
  potentialSavings?: number; // 潜在节省金额
}

export interface TaxReport {
  period: string; // 格式：YYYY-MM
  totalDeductible: number;
  totalNonDeductible: number;
  potentialTaxSavings: number;
  categories: TaxCalculation[];
  recommendations: string[];
}

export class TaxService {
  private static instance: TaxService;
  
  // 预设税务分类
  static readonly TAX_CATEGORIES: TaxCategory[] = [
    {
      id: 'medical',
      name: 'Medical Expense',
      deductible: true,
      description: 'Prescription medications, doctor visits, medical equipment',
      countries: ['CA', 'US'],
      maxDeduction: 10000
    },
    {
      id: 'business',
      name: 'Business Expense',
      deductible: true,
      description: 'Work-related expenses, office supplies, professional services',
      countries: ['CA', 'US', 'UK'],
      maxDeduction: 50000
    },
    {
      id: 'charity',
      name: 'Charitable Donation',
      deductible: true,
      description: 'Donations to registered charities',
      countries: ['CA', 'US', 'UK'],
      maxDeduction: 20000
    },
    {
      id: 'education',
      name: 'Educational Expense',
      deductible: true,
      description: 'Tuition, books, educational materials',
      countries: ['CA', 'US'],
      maxDeduction: 15000
    },
    {
      id: 'housing',
      name: 'Housing Expense',
      deductible: true,
      description: 'Rent, utilities for home office',
      countries: ['CA', 'US'],
      maxDeduction: 25000
    },
    {
      id: 'transportation',
      name: 'Transportation',
      deductible: true,
      description: 'Business travel, vehicle expenses',
      countries: ['CA', 'US'],
      maxDeduction: 8000
    },
    {
      id: 'insurance',
      name: 'Insurance Premium',
      deductible: true,
      description: 'Professional liability, business insurance',
      countries: ['CA', 'US'],
      maxDeduction: 12000
    },
    {
      id: 'professional',
      name: 'Professional Fees',
      deductible: true,
      description: 'Licenses, memberships, certifications',
      countries: ['CA', 'US'],
      maxDeduction: 5000
    }
  ];

  private userCountry: string = 'CA'; // 默认加拿大
  private userProvince?: string; // 对于加拿大，可能需要省份信息
  
  private constructor() {}
  
  public static getInstance(): TaxService {
    if (!TaxService.instance) {
      TaxService.instance = new TaxService();
    }
    return TaxService.instance;
  }
  
  /**
   * 设置用户所在国家
   */
  setUserCountry(countryCode: string): void {
    this.userCountry = countryCode.toUpperCase();
  }
  
  /**
   * 设置用户所在省份（主要用于加拿大）
   */
  setUserProvince(provinceCode?: string): void {
    this.userProvince = provinceCode?.toUpperCase();
  }
  
  /**
   * 根据商户和商品名称建议税务分类
   */
  suggestTaxCategory(merchant: string, itemName: string, amount: number): TaxCategory | null {
    const lowerMerchant = merchant.toLowerCase();
    const lowerItemName = itemName.toLowerCase();
    
    // 根据关键词匹配税务分类
    for (const category of TaxService.TAX_CATEGORIES) {
      // 检查是否适用于当前国家
      if (!category.countries.includes(this.userCountry)) {
        continue;
      }
      
      // 检查特定关键词
      if (this.matchesCategory(lowerMerchant, lowerItemName, category)) {
        // 检查是否超过最大扣除额度
        if (category.maxDeduction && amount > category.maxDeduction) {
          console.warn(`金额 ${amount} 超过 ${category.name} 的最大扣除额度 ${category.maxDeduction}`);
        }
        return category;
      }
    }
    
    return null;
  }
  
  /**
   * 检查商户和商品名称是否匹配特定税务分类
   */
  private matchesCategory(merchant: string, itemName: string, category: TaxCategory): boolean {
    const keywordMap: Record<string, string[]> = {
      medical: ['pharmacy', 'drug', 'medical', 'clinic', 'doctor', 'hospital', 'prescription', 'health', 'medicine', '药房', '医疗', '诊所'],
      business: ['office', 'supply', 'consultant', 'professional', 'business', 'work', 'company', 'service', '办公', '商业', '公司'],
      charity: ['charity', 'donation', 'non-profit', 'foundation', 'church', 'temple', 'donate', '慈善', '捐款', '基金会'],
      education: ['university', 'college', 'school', 'tuition', 'book', 'education', 'course', 'study', '大学', '学院', '学校', '学费'],
      housing: ['rent', 'utilities', 'hydro', 'electricity', 'gas', 'property', 'house', 'apartment', '租金', '水电费', '房产'],
      transportation: ['gas', 'fuel', 'car', 'vehicle', 'parking', 'transit', 'uber', 'taxi', 'fuel', '汽油', '汽车'],
      insurance: ['insurance', 'premium', 'coverage', 'policy', 'insurance', '保费', '保险'],
      professional: ['license', 'membership', 'certification', 'professional', '协会', '执照', '认证']
    };
    
    const keywords = keywordMap[category.id] || [];
    const combinedText = `${merchant} ${itemName}`;
    
    return keywords.some(keyword => combinedText.includes(keyword));
  }
  
  /**
   * 计算税务相关信息
   */
  calculateTaxInfo(merchant: string, itemName: string, amount: number): TaxCalculation | null {
    const category = this.suggestTaxCategory(merchant, itemName, amount);
    
    if (!category) {
      return null;
    }
    
    const calculation: TaxCalculation = {
      category: category.name,
      amount,
      deductible: category.deductible
    };
    
    // 如果是可抵扣的，计算潜在节省
    if (category.deductible) {
      // 假设平均税率约为25%（可根据国家调整）
      const estimatedTaxRate = this.getEstimatedTaxRate();
      calculation.potentialSavings = amount * estimatedTaxRate;
    }
    
    return calculation;
  }
  
  /**
   * 生成税务报告
   */
  async generateTaxReport(startDate: string, endDate: string): Promise<TaxReport> {
    // 这里应该从数据库获取实际数据
    // 为了演示，我们返回一个模板
    return {
      period: `${startDate} to ${endDate}`,
      totalDeductible: 0,
      totalNonDeductible: 0,
      potentialTaxSavings: 0,
      categories: [],
      recommendations: [
        '请保留所有收据以备税务审计',
        '某些医疗费用可能符合条件，请咨询税务专家',
        '慈善捐赠收据可用于税务抵扣'
      ]
    };
  }
  
  /**
   * 获取估计的税率（根据国家）
   */
  private getEstimatedTaxRate(): number {
    // 根据不同国家的平均税率
    const taxRates: Record<string, number> = {
      'CA': 0.25, // 加拿大平均税率
      'US': 0.22, // 美国平均税率
      'UK': 0.20, // 英国平均税率
    };
    
    return taxRates[this.userCountry] || 0.25;
  }
  
  /**
   * 获取适用于当前国家的税务分类
   */
  getApplicableTaxCategories(): TaxCategory[] {
    return TaxService.TAX_CATEGORIES.filter(cat => 
      cat.countries.includes(this.userCountry)
    );
  }
  
  /**
   * 检查特定金额是否可能符合税务抵扣条件
   */
  isPotentiallyTaxDeductible(merchant: string, itemName: string, amount: number): boolean {
    const category = this.suggestTaxCategory(merchant, itemName, amount);
    return !!category && category.deductible;
  }
}