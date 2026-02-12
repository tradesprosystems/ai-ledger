// src/components/InsightsDashboard.tsx
import React, { useState, useEffect } from 'react';
import { useReceiptStore } from '../stores/receiptStore-enhanced';
import { enhancedServiceManager } from '../services/enhanced-services';
import type { SpendingInsight } from '../services/spending-insights-service';

const InsightsDashboard: React.FC = () => {
  const [insights, setInsights] = useState<SpendingInsight[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  
  const { items, receipt } = useReceiptStore();
  
  useEffect(() => {
    const fetchInsights = async () => {
      setLoading(true);
      try {
        const insightsService = enhancedServiceManager.getInsightsService();
        
        // 模拟从store中获取数据
        const mockReceipts = [{
          id: receipt?.ai_merchant || 'mock_receipt',
          items: items,
          date: receipt?.ai_date || new Date().toISOString(),
          merchant: receipt?.ai_merchant || 'Mock Merchant'
        }];
        
        const mockSettings = {
          budgets: {},
          tax_country: 'CA'
        };
        
        const insights = await insightsService.generateInsights(mockReceipts, mockSettings);
        setInsights(insights);
      } catch (error) {
        console.error('获取洞察失败:', error);
      } finally {
        setLoading(false);
      }
    };
    
    // 延迟加载，确保store有数据
    const timer = setTimeout(fetchInsights, 500);
    return () => clearTimeout(timer);
  }, [items, receipt]);
  
  // 过滤洞察
  const filteredInsights = insights.filter(insight => {
    if (activeTab === 'all') return true;
    return insight.priority === activeTab;
  });
  
  // 获取优先级颜色
  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-100 border-red-300 text-red-800';
      case 'medium': return 'bg-yellow-100 border-yellow-300 text-yellow-800';
      case 'low': return 'bg-green-100 border-green-300 text-green-800';
      default: return 'bg-gray-100 border-gray-300 text-gray-800';
    }
  };
  
  // 获取优先级标签
  const getPriorityLabel = (priority: string) => {
    switch (priority) {
      case 'high': return '高';
      case 'medium': return '中';
      case 'low': return '低';
      default: return priority;
    }
  };
  
  // 获取洞察类型图标
  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'trend': return '📊';
      case 'anomaly': return '⚠️';
      case 'recommendation': return '💡';
      case 'tax_opportunity': return '💰';
      case 'budget_alert': return '📈';
      default: return 'ℹ️';
    }
  };
  
  if (loading) {
    return (
      <div className="insights-dashboard p-4">
        <h2 className="text-xl font-bold mb-4">智能洞察</h2>
        <div className="animate-pulse flex flex-col space-y-4">
          <div className="h-16 bg-gray-200 rounded"></div>
          <div className="h-16 bg-gray-200 rounded"></div>
          <div className="h-16 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }
  
  return (
    <div className="insights-dashboard p-4 bg-white rounded-lg shadow-md">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">智能洞察</h2>
        <div className="text-sm text-gray-500">
          共 {insights.length} 条洞察
        </div>
      </div>
      
      {/* 优先级过滤标签 */}
      <div className="flex space-x-2 mb-4">
        {(['all', 'high', 'medium', 'low'] as const).map(tab => (
          <button
            key={tab}
            className={`px-3 py-1 rounded-full text-sm capitalize ${
              activeTab === tab
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
            onClick={() => setActiveTab(tab)}
          >
            {tab === 'all' ? '全部' : getPriorityLabel(tab)}
          </button>
        ))}
      </div>
      
      {/* 洞察列表 */}
      {filteredInsights.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <div className="text-4xl mb-2">🔍</div>
          <p>暂无洞察</p>
          <p className="text-sm">处理更多收据以获得智能分析</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredInsights.map((insight, index) => (
            <div
              key={insight.id || index}
              className={`p-4 border rounded-lg ${getPriorityColor(insight.priority)}`}
            >
              <div className="flex justify-between items-start">
                <div className="flex items-start">
                  <span className="text-xl mr-3">{getTypeIcon(insight.type)}</span>
                  <div>
                    <h3 className="font-semibold">{insight.title}</h3>
                    <p className="text-sm mt-1">{insight.description}</p>
                    {insight.relatedItems && insight.relatedItems.length > 0 && (
                      <div className="text-xs mt-2 opacity-75">
                        关联项目: {insight.relatedItems.length} 个
                      </div>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${
                    insight.priority === 'high' ? 'bg-red-200' :
                    insight.priority === 'medium' ? 'bg-yellow-200' : 'bg-green-200'
                  }`}>
                    {getPriorityLabel(insight.priority)}
                  </span>
                  <div className="text-xs mt-1 opacity-60">
                    {new Date(insight.date).toLocaleDateString()}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      
      {/* 快速概览卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
        <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
          <div className="text-blue-800 font-bold text-lg">
            {insights.filter(i => i.type === 'budget_alert').length}
          </div>
          <div className="text-blue-600 text-sm">预算警报</div>
        </div>
        <div className="p-4 bg-green-50 rounded-lg border border-green-200">
          <div className="text-green-800 font-bold text-lg">
            {insights.filter(i => i.type === 'tax_opportunity').length}
          </div>
          <div className="text-green-600 text-sm">税务机会</div>
        </div>
        <div className="p-4 bg-yellow-50 rounded-lg border border-yellow-200">
          <div className="text-yellow-800 font-bold text-lg">
            {insights.filter(i => i.type === 'anomaly').length}
          </div>
          <div className="text-yellow-600 text-sm">异常检测</div>
        </div>
      </div>
    </div>
  );
};

export default InsightsDashboard;