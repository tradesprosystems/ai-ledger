import { useEffect, useState } from 'react';
import './App.css';
import ReceiptEditor from './pages/ReceiptEditor';
import { initDb } from './db/init';

function App() {
  const [dbInitialized, setDbInitialized] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      try {
        await initDb();
        setDbInitialized(true);
      } catch (err) {
        console.error('Failed to initialize database:', err);
        setError(err instanceof Error ? err.message : 'Database initialization failed');
        // 即使数据库初始化失败，也允许继续（使用内存模式）
        setDbInitialized(true);
      }
    }
    init();
  }, []);

  if (!dbInitialized) {
    return <div className="loading">初始化中...</div>;
  }

  return (
    <div className="app-container">
      {error && <div className="error-banner">{error}</div>}
      <ReceiptEditor />
    </div>
  );
}

export default App;
