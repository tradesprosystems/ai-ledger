import { useEffect, useState } from 'react';
import './App.css';
import ReceiptEditor from './pages/ReceiptEditorEnhanced'; // 使用增强版编辑器
import { initDb } from './db/init-enhanced'; // 使用增强版数据库初始化
import EnhancedReceiptEditor from './components/EnhancedReceiptEditor';
import InsightsDashboard from './components/InsightsDashboard';
import { enhancedServiceManager } from './services/enhanced-services';

function App() {
  const [dbInitialized, setDbInitialized] = useState(false);
  const [servicesInitialized, setServicesInitialized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'editor' | 'insights'>('editor');

  useEffect(() => {
    async function init() {
      try {
        // 初始化基础数据库
        await initDb();
        setDbInitialized(true);
        
        // 初始化增强服务
        await enhancedServiceManager.initializeServices();
        setServicesInitialized(true);
      } catch (err) {
        console.error('Failed to initialize:', err);
        setError(err instanceof Error ? err.message : 'Initialization failed');
        // 即使初始化失败，也允许继续
        setDbInitialized(true);
        setServicesInitialized(true);
      }
    }
    init();
  }, []);

  if (!dbInitialized || !servicesInitialized) {
    return <div className="loading">初始化中...</div>;
  }

  return (
    <div className="app-container">
      {error && <div className="error-banner">{error}</div>}
      
      {/* 导航标签 */}
      <div className="tabs-container">
        <div className="tab-nav">
          <button
            className={`tab-button ${activeTab === 'editor' ? 'active' : ''}`}
            onClick={() => setActiveTab('editor')}
          >
            智能收据处理
          </button>
          <button
            className={`tab-button ${activeTab === 'insights' ? 'active' : ''}`}
            onClick={() => setActiveTab('insights')}
          >
            智能洞察
          </button>
        </div>
        
        <div className="tab-content">
          {activeTab === 'editor' && (
            <div className="editor-tab">
              <EnhancedReceiptEditor />
              <div className="divider"></div>
              <ReceiptEditor />
            </div>
          )}
          
          {activeTab === 'insights' && (
            <div className="insights-tab">
              <InsightsDashboard />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
