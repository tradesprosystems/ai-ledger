// src/db/init-enhanced.ts
import { CapacitorSQLite, SQLiteConnection, SQLiteDBConnection } from '@capacitor-community/sqlite';

const sqliteConn = new SQLiteConnection(CapacitorSQLite);

let db: SQLiteDBConnection | null = null;
let initPromise: Promise<SQLiteDBConnection | null> | null = null;

export async function initDb() {
  if (initPromise) return initPromise;
  
  initPromise = (async () => {
    try {
      // Try to use Capacitor SQLite (for mobile) or web component
      // Check if Capacitor is available and the web component is properly initialized
      const connection = await sqliteConn.createConnection('ledger.db', false, 'no-encryption', 1, false);

      // createConnection 返回的是 SQLiteDBConnection 的 Promise
      db = connection;

      // 打开连接（某些实现需要显式 open）
      await db.open();

      // 开始建表（如果你在开发阶段频繁变更 schema，建议删除本地 DB 文件后重建）
      
      // 1. receipts 表 - 添加完整性约束
      await db.execute(`
        CREATE TABLE IF NOT EXISTS receipts (
          id TEXT PRIMARY KEY,
          raw_image_path TEXT,
          ai_merchant TEXT,
          ai_date TEXT,
          user_merchant TEXT,
          user_date TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT,
          status TEXT DEFAULT 'new' CHECK(status IN ('new', 'processing', 'confirmed', 'error'))
        );
      `);

      // 2. receipt_items 表 - 添加完整性约束和外键
      await db.execute(`
        CREATE TABLE IF NOT EXISTS receipt_items (
          id TEXT PRIMARY KEY,
          receipt_id TEXT NOT NULL,
          ai_name TEXT,
          ai_amount REAL CHECK(ai_amount >= 0),
          ai_date TEXT,
          user_name TEXT,
          user_amount REAL CHECK(user_amount >= 0),
          user_date TEXT,
          override_name INTEGER DEFAULT 0 CHECK(override_name IN (0, 1)),
          override_amount INTEGER DEFAULT 0 CHECK(override_amount IN (0, 1)),
          override_date INTEGER DEFAULT 0 CHECK(override_date IN (0, 1)),
          product_id TEXT,
          product_confidence REAL CHECK(product_confidence >= 0 AND product_confidence <= 1),
          product_matched_by TEXT CHECK(product_matched_by IN ('rule', 'ai', 'user', 'new')),
          unit_price REAL CHECK(unit_price >= 0),
          quantity REAL DEFAULT 1.0 CHECK(quantity > 0),
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT,
          FOREIGN KEY(receipt_id) REFERENCES receipts(id) ON DELETE CASCADE,
          CHECK(
            (override_name = 1 AND user_name IS NOT NULL) OR 
            (override_name = 0 AND user_name IS NULL)
          ),
          CHECK(
            (override_amount = 1 AND user_amount IS NOT NULL) OR 
            (override_amount = 0 AND user_amount IS NULL)
          ),
          CHECK(
            (override_date = 1 AND user_date IS NOT NULL) OR 
            (override_date = 0 AND user_date IS NULL)
          )
        );
      `);

      // 3. ledger_entries 表 - 添加完整性约束
      await db.execute(`
        CREATE TABLE IF NOT EXISTS ledger_entries (
          id TEXT PRIMARY KEY,
          receipt_id TEXT,
          item_id TEXT,
          date TEXT NOT NULL,
          amount REAL NOT NULL CHECK(amount >= 0),
          category TEXT,
          reconciled INTEGER DEFAULT 0 CHECK(reconciled IN (0, 1)),
          archived INTEGER DEFAULT 0 CHECK(archived IN (0, 1)),
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT,
          source_type TEXT CHECK(source_type IN ('receipt', 'bank', 'manual')),
          source_id TEXT,
          FOREIGN KEY(receipt_id) REFERENCES receipts(id) ON DELETE SET NULL,
          FOREIGN KEY(item_id) REFERENCES receipt_items(id) ON DELETE SET NULL
        );
      `);

      // 4. product_catalog 表 - 添加完整性约束
      await db.execute(`
        CREATE TABLE IF NOT EXISTS product_catalog (
          id TEXT PRIMARY KEY,
          canonical_name TEXT NOT NULL,
          category_id TEXT,
          unit TEXT,
          unit_size REAL CHECK(unit_size > 0),
          brand TEXT,
          aliases TEXT,
          avg_price REAL CHECK(avg_price >= 0),
          min_price REAL CHECK(min_price >= 0),
          max_price REAL CHECK(max_price >= 0),
          last_price REAL CHECK(last_price >= 0),
          last_seen_at TEXT,
          times_purchased INTEGER DEFAULT 0 CHECK(times_purchased >= 0),
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT,
          CHECK(min_price <= max_price)
        );
      `);

      // 5. product_aliases 表 - 添加完整性约束
      await db.execute(`
        CREATE TABLE IF NOT EXISTS product_aliases (
          id TEXT PRIMARY KEY,
          product_id TEXT NOT NULL,
          alias_text TEXT NOT NULL,
          confidence REAL DEFAULT 1.0 CHECK(confidence >= 0 AND confidence <= 1),
          source TEXT,
          language TEXT DEFAULT 'en',
          times_matched INTEGER DEFAULT 0 CHECK(times_matched >= 0),
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(product_id) REFERENCES product_catalog(id) ON DELETE CASCADE
        );
      `);

      // 6. price_history 表 - 添加完整性约束
      await db.execute(`
        CREATE TABLE IF NOT EXISTS price_history (
          id TEXT PRIMARY KEY,
          product_id TEXT NOT NULL,
          merchant_id TEXT,
          price REAL NOT NULL CHECK(price >= 0),
          unit_price REAL CHECK(unit_price >= 0),
          quantity REAL DEFAULT 1.0 CHECK(quantity > 0),
          date TEXT NOT NULL,
          receipt_item_id TEXT,
          is_price_increase INTEGER DEFAULT 0 CHECK(is_price_increase IN (0, 1)),
          price_change_pct REAL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(product_id) REFERENCES product_catalog(id) ON DELETE CASCADE,
          FOREIGN KEY(receipt_item_id) REFERENCES receipt_items(id) ON DELETE SET NULL
        );
      `);

      // 7. merchants 表 - 添加商家信息
      await db.execute(`
        CREATE TABLE IF NOT EXISTS merchants (
          id TEXT PRIMARY KEY,
          canonical_name TEXT NOT NULL UNIQUE,
          aliases TEXT,
          default_category_id TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT
        );
      `);

      // 8. categories 表 - 添加分类信息
      await db.execute(`
        CREATE TABLE IF NOT EXISTS categories (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          parent_id TEXT,
          icon TEXT,
          color TEXT,
          tax_deductible INTEGER DEFAULT 0 CHECK(tax_deductible IN (0, 1)),
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT,
          FOREIGN KEY(parent_id) REFERENCES categories(id)
        );
      `);

      // 9. audit_log 表 - 添加审计日志系统
      await db.execute(`
        CREATE TABLE IF NOT EXISTS audit_log (
          id TEXT PRIMARY KEY,
          table_name TEXT NOT NULL,
          record_id TEXT NOT NULL,
          action TEXT NOT NULL CHECK(action IN ('INSERT', 'UPDATE', 'DELETE')),
          old_values TEXT, -- JSON string of old values
          new_values TEXT, -- JSON string of new values
          user_id TEXT,
          timestamp TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          session_id TEXT
        );
      `);

      // 10. user_preferences 表 - 添加用户偏好设置
      await db.execute(`
        CREATE TABLE IF NOT EXISTS user_preferences (
          id TEXT PRIMARY KEY DEFAULT 'main',
          default_currency TEXT DEFAULT 'CAD',
          date_format TEXT DEFAULT 'yyyy-mm-dd',
          theme TEXT DEFAULT 'light',
          auto_categorize INTEGER DEFAULT 1 CHECK(auto_categorize IN (0, 1)),
          enable_ocr_cache INTEGER DEFAULT 1 CHECK(enable_ocr_cache IN (0, 1)),
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT
        );
      `);

      // 11. ocr_cache 表 - 添加OCR结果缓存
      await db.execute(`
        CREATE TABLE IF NOT EXISTS ocr_cache (
          id TEXT PRIMARY KEY,
          image_hash TEXT NOT NULL UNIQUE,
          ocr_result TEXT NOT NULL, -- JSON string of OCR result
          merchant TEXT,
          date TEXT,
          total REAL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          expires_at TEXT
        );
      `);

      // 创建索引以提高查询性能
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_receipts_created_at ON receipts(created_at);`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_receipt_items_receipt_id ON receipt_items(receipt_id);`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_receipt_items_product_id ON receipt_items(product_id);`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_ledger_entries_date ON ledger_entries(date);`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_ledger_entries_category ON ledger_entries(category);`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_price_history_product_date ON price_history(product_id, date);`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_audit_log_timestamp ON audit_log(timestamp);`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_ocr_cache_image_hash ON ocr_cache(image_hash);`);

      return db;
    } catch (error) {
      console.warn('Failed to initialize SQLite database, falling back to memory storage:', error);
      // Return null to indicate that database is not available
      return null;
    }
  })();

  return initPromise;
}

export function getDb() {
  if (!db) throw new Error('Database not initialized. Call initDb() first.');
  return db;
}

/**
 * 异步获取数据库，自动等待初始化完成
 */
export async function getDbAsync(): Promise<SQLiteDBConnection | null> {
  if (db) return db;
  if (initPromise) {
    return await initPromise;
  }
  return null;
}

export async function closeDb() {
  if (!db) return;
  try {
    // 第二个参数 readonly: boolean 必须提供（通常为 false）
    await sqliteConn.closeConnection('ledger.db', false);
  } catch (error) {
    console.warn('Error closing database:', error);
  }
  db = null;
}

/**
 * 添加审计日志记录功能
 */
export async function logAudit(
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
    console.warn('Database not available for audit logging');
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

/**
 * 数据验证函数
 */
export function validateAmount(amount: number | null | undefined): boolean {
  if (amount === null || amount === undefined) return true; // Allow null values
  return typeof amount === 'number' && amount >= 0;
}

export function validateConfidence(confidence: number | null | undefined): boolean {
  if (confidence === null || confidence === undefined) return true; // Allow null values
  return typeof confidence === 'number' && confidence >= 0 && confidence <= 1;
}

export function validateQuantity(quantity: number | null | undefined): boolean {
  if (quantity === null || quantity === undefined) return true; // Allow null values
  return typeof quantity === 'number' && quantity > 0;
}