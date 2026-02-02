// src/pages/MonthlyReport.tsx
import { useEffect, useState } from 'react';
import { getDb } from '../db/init';

export default function MonthlyReport() {
  const [report, setReport] = useState<Array<{ category: string; total: number; count: number }>>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function fetchReport() {
      setLoading(true);
      try {
        const db = getDb();
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const res = await db.query(`
          SELECT c.name as category, SUM(l.amount) as total, COUNT(*) as count
          FROM ledger_entries l
          LEFT JOIN categories c ON l.category = c.id
          WHERE strftime('%Y-%m', l.date) = ?
          GROUP BY c.name
          ORDER BY total DESC
        `, [`${year}-${month}`]);
        setReport(res.values ?? []);
      } finally {
        setLoading(false);
      }
    }
    fetchReport();
  }, []);

  return (
    <div className="monthly-report">
      <h1>月度支出报表</h1>
      {loading && <div>加载中...</div>}
      <table className="expense-table">
        <thead>
          <tr>
            <th>分类</th>
            <th>总支出</th>
            <th>笔数</th>
          </tr>
        </thead>
        <tbody>
          {report.map(row => (
            <tr key={row.category}>
              <td>{row.category}</td>
              <td>￥{row.total?.toFixed(2)}</td>
              <td>{row.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
