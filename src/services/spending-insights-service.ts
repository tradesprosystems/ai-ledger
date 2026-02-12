// src/services/spending-insights-service.ts

export interface SpendingInsight {
  id: string;
  type: 'trend' | 'anomaly' | 'recommendation' | 'tax_opportunity' | 'budget_alert';
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high';
  date: string;
  action?: () => void;
  relatedItems?: string[]; // 关联的项目ID
}

export interface BudgetAlert {
  category: string;
  currentSpending: number;
  budgetLimit: number;
  percentageUsed: number;
}

export interface SpendingTrend {
  category: string;
  currentPeriod: number; // 当前周期支出
  previousPeriod: number; // 上一周期支出
  changePercentage: number; // 变化百分比
  trend: 'increasing' | 'decreasing' | 'stable';
}

export class SpendingInsightsService {
  private static instance: SpendingInsightsService;
  
  private constructor() {}
  
  public static getInstance(): SpendingInsightsService {
    if (!SpendingInsightsService.instance) {
      SpendingInsightsService.instance = new SpendingInsightsService();
    }
    return SpendingInsightsService.instance;
  }
  
  /**
   * 生成支出洞察
   */
  async generateInsights(receipts: any[], settings: any): Promise<SpendingInsight[]> {
    const insights: SpendingInsight[] = [];
    
    // 1. 预算警报
    const budgetAlerts = this.checkBudgetAlerts(receipts, settings.budgets);
    insights.push(...budgetAlerts.map(alert => this.createBudgetAlertInsight(alert)));
    
    // 2. 支出趋势分析
    const trends = this.analyzeSpendingTrends(receipts);
    insights.push(...trends.map(trend => this.createTrendInsight(trend)));
    
    // 3. 异常支出检测
    const anomalies = this.detectSpendingAnomalies(receipts);
    insights.push(...anomalies.map(anomaly => this.createAnomalyInsight(anomaly)));
    
    // 4. 税务机会提醒
    const taxOpportunities = this.identifyTaxOpportunities(receipts);
    insights.push(...taxOpportunities.map(opportunity => this.createTaxOpportunityInsight(opportunity)));
    
    // 5. 一般性建议
    const recommendations = this.generateRecommendations(receipts, settings);
    insights.push(...recommendations.map(rec => this.createRecommendationInsight(rec)));
    
    return insights.sort((a, b) => this.getPriorityValue(b.priority) - this.getPriorityValue(a.priority));
  }
  
  /**
   * 检查预算警报
   */
  private checkBudgetAlerts(receipts: any[], budgets: any): BudgetAlert[] {
    if (!budgets) return [];
    
    const alerts: BudgetAlert[] = [];
    const categoryTotals: {[key: string]: number} = {};
    
    // 计算各类别支出
    for (const receipt of receipts) {
      if (receipt.items) {
        for (const item of receipt.items) {
          const category = item.category || 'uncategorized';
          categoryTotals[category] = (categoryTotals[category] || 0) + (item.amount || 0);
        }
      }
    }
    
    // 检查预算使用情况
    for (const [category, limit] of Object.entries(budgets)) {
      const current = categoryTotals[category] || 0;
      const percentage = limit ? (current / Number(limit)) * 100 : 0;
      
      if (percentage >= 80) { // 超过80%预算使用
        alerts.push({
          category,
          currentSpending: current,
          budgetLimit: Number(limit),
          percentageUsed: percentage
        });
      }
    }
    
    return alerts;
  }
  
  /**
   * 分析支出趋势
   */
  private analyzeSpendingTrends(receipts: any[]): SpendingTrend[] {
    // 简化实现：比较最近两周的支出
    const now = new Date();
    const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    
    const prevPeriodTotals: {[key: string]: number} = {};
    const currentPeriodTotals: {[key: string]: number} = {};
    
    for (const receipt of receipts) {
      const receiptDate = new Date(receipt.date || receipt.created_at);
      
      if (receiptDate >= twoWeeksAgo && receiptDate < oneWeekAgo) {
        // 上一周期
        if (receipt.items) {
          for (const item of receipt.items) {
            const category = item.category || 'uncategorized';
            prevPeriodTotals[category] = (prevPeriodTotals[category] || 0) + (item.amount || 0);
          }
        }
      } else if (receiptDate >= oneWeekAgo) {
        // 当前周期
        if (receipt.items) {
          for (const item of receipt.items) {
            const category = item.category || 'uncategorized';
            currentPeriodTotals[category] = (currentPeriodTotals[category] || 0) + (item.amount || 0);
          }
        }
      }
    }
    
    const trends: SpendingTrend[] = [];
    
    // 合并所有类别
    const allCategories = new Set([
      ...Object.keys(prevPeriodTotals),
      ...Object.keys(currentPeriodTotals)
    ]);
    
    for (const category of allCategories) {
      const prev = prevPeriodTotals[category] || 0;
      const current = currentPeriodTotals[category] || 0;
      
      if (prev === 0 && current > 0) {
        // 新出现的类别
        trends.push({
          category,
          currentPeriod: current,
          previousPeriod: prev,
          changePercentage: Infinity,
          trend: 'increasing'
        });
      } else if (prev > 0) {
        const changePercentage = ((current - prev) / prev) * 100;
        const trend: 'increasing' | 'decreasing' | 'stable' = 
          changePercentage > 20 ? 'increasing' : 
          changePercentage < -20 ? 'decreasing' : 'stable';
        
        trends.push({
          category,
          currentPeriod: current,
          previousPeriod: prev,
          changePercentage,
          trend
        });
      }
    }
    
    return trends;
  }
  
  /**
   * 检测异常支出
   */
  private detectSpendingAnomalies(receipts: any[]): any[] {
    const anomalies: any[] = [];
    
    // 简化的异常检测：找出明显高于平均水平的支出
    const allAmounts: number[] = [];
    
    for (const receipt of receipts) {
      if (receipt.items) {
        for (const item of receipt.items) {
          if (item.amount && typeof item.amount === 'number') {
            allAmounts.push(item.amount);
          }
        }
      }
    }
    
    if (allAmounts.length < 5) return []; // 需要足够的数据
    
    // 计算平均值和标准差
    const mean = allAmounts.reduce((sum, val) => sum + val, 0) / allAmounts.length;
    const variance = allAmounts.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / allAmounts.length;
    const stdDev = Math.sqrt(variance);
    
    // 检测超过2个标准差的异常值
    for (const receipt of receipts) {
      if (receipt.items) {
        for (const item of receipt.items) {
          if (item.amount && typeof item.amount === 'number' && 
              Math.abs(item.amount - mean) > 2 * stdDev) {
            anomalies.push({
              itemId: item.id,
              receiptId: receipt.id,
              amount: item.amount,
              mean,
              threshold: mean + 2 * stdDev,
              description: item.name
            });
          }
        }
      }
    }
    
    return anomalies;
  }
  
  /**
   * 识别税务机会
   */
  private identifyTaxOpportunities(receipts: any[]): any[] {
    const opportunities: any[] = [];
    
    for (const receipt of receipts) {
      if (receipt.items) {
        for (const item of receipt.items) {
          // 检查是否有税务相关分类
          if (item.tax_deductible) {
            opportunities.push({
              itemId: item.id,
              receiptId: receipt.id,
              amount: item.amount,
              category: item.tax_category,
              description: item.name,
              potentialSavings: item.amount * 0.25 // 假设税率
            });
          }
        }
      }
    }
    
    return opportunities;
  }
  
  /**
   * 生成一般性建议
   */
  private generateRecommendations(receipts: any[], settings: any): any[] {
    const recommendations: any[] = [];
    
    // 检查是否有大量小额支出
    const smallPurchases = receipts.flatMap(r => r.items || [])
                                  .filter(item => (item.amount || 0) < 5)
                                  .length;
                                  
    if (smallPurchases > 10) {
      recommendations.push({
        type: 'cost_reduction',
        message: '您有很多小额支出，考虑合并购买以节省时间和运输费用',
        priority: 'medium'
      });
    }
    
    // 检查重复订阅
    const merchantCounts: {[key: string]: number} = {};
    for (const receipt of receipts) {
      const merchant = receipt.merchant || receipt.ai_merchant;
      if (merchant) {
        merchantCounts[merchant] = (merchantCounts[merchant] || 0) + 1;
      }
    }
    
    for (const [merchant, count] of Object.entries(merchantCounts)) {
      if (Number(count) >= 3) {
        recommendations.push({
          type: 'subscription_check',
          message: `您多次在 ${merchant} 消费，检查是否有自动续费或订阅服务`,
          priority: 'high'
        });
      }
    }
    
    return recommendations;
  }
  
  /**
   * 创建预算警报洞察
   */
  private createBudgetAlertInsight(alert: BudgetAlert): SpendingInsight {
    const percentage = Math.round(alert.percentageUsed);
    const priority: 'low' | 'medium' | 'high' = 
      percentage >= 90 ? 'high' : 
      percentage >= 80 ? 'medium' : 'low';
    
    return {
      id: `budget-${alert.category}-${Date.now()}`,
      type: 'budget_alert',
      title: `预算警告：${alert.category}`,
      description: `您在 ${alert.category} 类别的支出已达预算的 ${percentage}% (${alert.currentSpending}/${alert.budgetLimit})`,
      priority,
      date: new Date().toISOString()
    };
  }
  
  /**
   * 创建趋势洞察
   */
  private createTrendInsight(trend: SpendingTrend): SpendingInsight {
    const changePercent = Math.abs(Math.round(trend.changePercentage));
    const priority: 'low' | 'medium' | 'high' = 
      changePercent >= 50 ? 'high' : 
      changePercent >= 30 ? 'medium' : 'low';
    
    let description = '';
    if (trend.trend === 'increasing') {
      description = `您在 ${trend.category} 类别的支出较上周增加了 ${changePercent}%`;
    } else if (trend.trend === 'decreasing') {
      description = `您在 ${trend.category} 类别的支出较上周减少了 ${changePercent}%`;
    } else {
      description = `您在 ${trend.category} 类别的支出保持稳定`;
    }
    
    return {
      id: `trend-${trend.category}-${Date.now()}`,
      type: 'trend',
      title: `${trend.category} 支出${trend.trend === 'increasing' ? '增加' : trend.trend === 'decreasing' ? '减少' : '稳定'}`,
      description,
      priority,
      date: new Date().toISOString()
    };
  }
  
  /**
   * 创建异常洞察
   */
  private createAnomalyInsight(anomaly: any): SpendingInsight {
    return {
      id: `anomaly-${anomaly.itemId}-${Date.now()}`,
      type: 'anomaly',
      title: '异常支出检测',
      description: `检测到一笔异常支出：${anomaly.description} - $${anomaly.amount.toFixed(2)}，远高于您的平均消费水平`,
      priority: 'high',
      date: new Date().toISOString(),
      relatedItems: [anomaly.itemId]
    };
  }
  
  /**
   * 创建税务机会洞察
   */
  private createTaxOpportunityInsight(opportunity: any): SpendingInsight {
    return {
      id: `tax-${opportunity.itemId}-${Date.now()}`,
      type: 'tax_opportunity',
      title: '税务抵扣机会',
      description: `您有一笔可抵扣的支出：${opportunity.description} - $${opportunity.amount.toFixed(2)} 可用于 ${opportunity.category} 类别抵扣`,
      priority: 'medium',
      date: new Date().toISOString(),
      relatedItems: [opportunity.itemId]
    };
  }
  
  /**
   * 创建建议洞察
   */
  private createRecommendationInsight(rec: any): SpendingInsight {
    return {
      id: `rec-${rec.type}-${Date.now()}`,
      type: 'recommendation',
      title: rec.type === 'cost_reduction' ? '节省建议' : '账户审查提醒',
      description: rec.message,
      priority: rec.priority || 'medium',
      date: new Date().toISOString()
    };
  }
  
  /**
   * 获取优先级数值（用于排序）
   */
  private getPriorityValue(priority: string): number {
    switch (priority) {
      case 'high': return 3;
      case 'medium': return 2;
      case 'low': return 1;
      default: return 0;
    }
  }
}