// src/services/audit-service.ts
import { getDbAsync } from '../db/init-enhanced';

export interface AuditEntry {
  id: string;
  table_name: string;
  record_id: string;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  old_values?: Record<string, any>;
  new_values?: Record<string, any>;
  user_id?: string;
  timestamp: string;
  session_id?: string;
}

export class AuditService {
  static async log(
    tableName: string,
    recordId: string,
    action: 'INSERT' | 'UPDATE' | 'DELETE',
    oldValues?: Record<string, any>,
    newValues?: Record<string, any>,
    userId?: string,
    sessionId?: string
  ): Promise<void> {
    const db = await getDbAsync();
    if (!db) {
      console.error('Database not available for audit logging');
      return;
    }

    const sql = `
      INSERT INTO audit_log (table_name, record_id, action, old_values, new_values, user_id, session_id)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      tableName,
      recordId,
      action,
      oldValues ? JSON.stringify(oldValues) : null,
      newValues ? JSON.stringify(newValues) : null,
      userId || null,
      sessionId || null
    ];

    try {
      await db.run(sql, params);
    } catch (error) {
      console.error('Failed to log audit entry:', error);
    }
  }

  static async getLogs(
    tableName?: string,
    recordId?: string,
    action?: 'INSERT' | 'UPDATE' | 'DELETE',
    limit: number = 50,
    offset: number = 0
  ): Promise<AuditEntry[]> {
    const db = await getDbAsync();
    if (!db) return [];

    let sql = 'SELECT * FROM audit_log WHERE 1=1';
    const params: any[] = [];

    if (tableName) {
      sql += ' AND table_name = ?';
      params.push(tableName);
    }

    if (recordId) {
      sql += ' AND record_id = ?';
      params.push(recordId);
    }

    if (action) {
      sql += ' AND action = ?';
      params.push(action);
    }

    sql += ' ORDER BY timestamp DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    try {
      const result = await db.query(sql, params);
      return (result.values || []) as AuditEntry[];
    } catch (error) {
      console.error('Failed to retrieve audit logs:', error);
      return [];
    }
  }

  static async cleanupOldLogs(daysToKeep: number = 30): Promise<number> {
    const db = await getDbAsync();
    if (!db) return 0;

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    const sql = `
      DELETE FROM audit_log 
      WHERE timestamp < ?
    `;

    try {
      const result = await db.run(sql, [cutoffDate.toISOString()]);
      return typeof result.changes === 'number' ? result.changes : 0;
    } catch (error) {
      console.error('Failed to cleanup old audit logs:', error);
      return 0;
    }
  }
}

// Helper function to generate IDs
export function generateId(): string {
  return 'id-' + Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}