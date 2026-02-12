// src/components/EnhancedReceiptEditor.tsx
import React, { useState, useEffect } from 'react';
import { useReceiptStore } from '../stores/receiptStore-enhanced';
import { enhancedServiceManager } from '../services/enhanced-services';
import type { EnhancedOcrResult } from '../services/ocr-enhanced';

interface EnhancedReceiptEditorProps {
  imagePath?: string;
  onProcessingComplete?: () => void;
}

const EnhancedReceiptEditor: React.FC<EnhancedReceiptEditorProps> = ({ 
  imagePath, 
  onProcessingComplete 
}) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedCurrency, setSelectedCurrency] = useState('CAD');
  const [errors, setErrors] = useState<string[]>([]);
  const [validationResult, setValidationResult] = useState<any>(null);
  const [taxInsights, setTaxInsights] = useState<any[]>([]);
  
  const { 
    loadEnhancedOcrResult, 
    currency: storeCurrency, 
    getTaxInsights: getStoreTaxInsights,
    items,
    receipt
  } = useReceiptStore();
  
  // 初始化服务
  useEffect(() => {
    const initServices = async () => {
      await enhancedServiceManager.initializeServices();
    };
    initServices();
  }, []);
  
  // 处理图像OCR
  const handleOcrProcessing = async () => {
    if (!imagePath) {
      setErrors(['请先选择图像']);
      return;
    }
    
    setIsProcessing(true);
    setErrors([]);
    
    try {
      const services = enhancedServiceManager.getServices();
      const result: EnhancedOcrResult = await services.ocrService.recognizeReceiptEnhanced(
        imagePath, 
        selectedCurrency
      );
      
      // 加载结果到store
      await loadEnhancedOcrResult(result);
      
      // 更新本地状态
      setValidationResult(result.validation);
      setTaxInsights(result.taxInsights);
      
      // 设置货币
      useReceiptStore.getState().setCurrency(selectedCurrency);
      
      console.log('增强OCR处理完成:', result);
      
      if (onProcessingComplete) {
        onProcessingComplete();
      }
    } catch (error) {
      console.error('OCR处理失败:', error);
      setErrors([`OCR处理失败: ${(error as Error).message}`]);
    } finally {
      setIsProcessing(false);
    }
  };
  
  // 获取置信度等级
  const getConfidenceLevel = (score: number) => {
    if (score >= 0.8) return 'high';
    if (score >= 0.6) return 'medium';
    return 'low';
  };
  
  // 获取严重等级颜色
  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high': return 'text-red-600 bg-red-50';
      case 'medium': return 'text-yellow-600 bg-yellow-50';
      case 'low': return 'text-blue-600 bg-blue-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  };
  
  return (
    <div className="enhanced-receipt-editor p-4 bg-white rounded-lg shadow-md">
      <h2 className="text-xl font-bold mb-4">增强版收据处理</h2>
      
      {/* 货币选择器 */}
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          选择货币
        </label>
        <select
          value={selectedCurrency}
          onChange={(e) => setSelectedCurrency(e.target.value)}
          className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
          disabled={isProcessing}
        >
          <option value="CAD">CAD ($)</option>
          <option value="USD">USD ($)</option>
          <option value="EUR">EUR (€)</option>
          <option value="GBP">GBP (£)</option>
          <option value="CNY">CNY (¥)</option>
        </select>
      </div>
      
      {/* 处理按钮 */}
      <div className="mb-4">
        <button
          onClick={handleOcrProcessing}
          disabled={isProcessing}
          className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
        >
          {isProcessing ? '处理中...' : '处理收据'}
        </button>
      </div>
      
      {/* 错误显示 */}
      {errors.length > 0 && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md">
          <h3 className="text-red-800 font-medium">错误：</h3>
          <ul className="mt-1 text-red-600 list-disc pl-5">
            {errors.map((error, index) => (
              <li key={index}>{error}</li>
            ))}
          </ul>
        </div>
      )}
      
      {/* 验证结果 */}
      {validationResult && (
        <div className="mb-4 p-3 bg-gray-50 rounded-md">
          <h3 className="font-medium text-gray-800 mb-2">OCR验证结果</h3>
          
          {/* 置信度指示器 */}
          <div className="mb-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">AI置信度</span>
              <span className={`text-sm font-medium ${
                getConfidenceLevel(validationResult.confidenceScore) === 'high' ? 'text-green-600' :
                getConfidenceLevel(validationResult.confidenceScore) === 'medium' ? 'text-yellow-600' : 'text-red-600'
              }`}>
                {Math.round(validationResult.confidenceScore * 100)}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
              <div 
                className={`h-2 rounded-full ${
                  getConfidenceLevel(validationResult.confidenceScore) === 'high' ? 'bg-green-500' :
                  getConfidenceLevel(validationResult.confidenceScore) === 'medium' ? 'bg-yellow-500' : 'bg-red-500'
                }`}
                style={{ width: `${validationResult.confidenceScore * 100}%` }}
              ></div>
            </div>
          </div>
          
          {/* 冲突显示 */}
          {validationResult.conflicts.length > 0 && (
            <div className="border-t pt-2">
              <h4 className="text-sm font-medium text-gray-700 mb-2">检测到的问题</h4>
              <div className="space-y-2">
                {validationResult.conflicts.map((conflict: any, index: number) => (
                  <div 
                    key={index} 
                    className={`p-2 rounded text-sm ${getSeverityColor(conflict.severity)}`}
                  >
                    <div className="font-medium">{conflict.message}</div>
                    <div className="text-xs opacity-75">{conflict.suggestedFix}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      
      {/* 税务洞察 */}
      {taxInsights.length > 0 && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-md">
          <h3 className="font-medium text-green-800 mb-2">税务洞察 💰</h3>
          <ul className="space-y-1">
            {taxInsights.map((insight: any, index: number) => (
              <li key={index} className="text-sm text-green-700 flex items-start">
                <span className="mr-2">•</span>
                <span>
                  <strong>{insight.category}</strong>: {insight.deductible ? '可抵扣' : '不可抵扣'} -{' '}
                  潜在节省: {insight.potentialSavings?.toFixed(2)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      
      {/* 建议显示 */}
      {validationResult && validationResult.recommendations.length > 0 && (
        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
          <h3 className="font-medium text-blue-800 mb-2">AI建议</h3>
          <ul className="space-y-1">
            {validationResult.recommendations.map((rec: any, index: number) => (
              <li key={index} className="text-sm text-blue-700 flex items-start">
                <span className="mr-2">💡</span>
                <span>{rec.message}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      
      {/* 基本收据信息显示 */}
      {receipt && (
        <div className="p-3 bg-gray-50 rounded-md text-sm">
          <div><strong>商家:</strong> {receipt.ai_merchant}</div>
          <div><strong>日期:</strong> {receipt.ai_date}</div>
          <div><strong>货币:</strong> {receipt.currency || storeCurrency}</div>
          <div><strong>项目数:</strong> {items.length}</div>
        </div>
      )}
    </div>
  );
};

export default EnhancedReceiptEditor;