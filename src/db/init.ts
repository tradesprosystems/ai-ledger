// src/db/init.ts
import { CapacitorSQLite, SQLiteConnection, SQLiteDBConnection } from '@capacitor-community/sqlite';

const sqliteConn = new SQLiteConnection(CapacitorSQLite);

let db: SQLiteDBConnection | null = null;
let initPromise: Promise<SQLiteDBConnection> | null = null;

export async function initDb() {
  if (initPromise) return initPromise;
  
  initPromise = (async () => {
    // 1. database: 数据库名
    // 2. encrypted: 是否加密 (boolean)
    // 3. mode: 加密模式字符串 (例如 'no-encryption')
    // 4. version: 数据库版本号 (number)
    // 5. readonly: 只读标志 (boolean)
    const connection = await sqliteConn.createConnection('ledger.db', false, 'no-encryption', 1, false);

    // createConnection 返回的是 SQLiteDBConnection 的 Promise
    db = connection;

    // 打开连接（某些实现需要显式 open）
    await db.open();

    // 开始建表（如果你在开发阶段频繁变更 schema，建议删除本地 DB 文件后重建）
    await db.execute(`
      CREATE TABLE IF NOT EXISTS receipts (
        id TEXT PRIMARY KEY,
        raw_image_path TEXT,
        ai_merchant TEXT,
        ai_date TEXT,
        user_merchant TEXT,
        user_date TEXT,
        created_at TEXT
      );
    `);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS receipt_items (
        id TEXT PRIMARY KEY,
        receipt_id TEXT,
        ai_name TEXT,
        ai_amount REAL,
        ai_date TEXT,
        user_name TEXT,
        user_amount REAL,
        user_date TEXT,
        override_name INTEGER,
        override_amount INTEGER,
        override_date INTEGER,
        product_id TEXT,
        product_confidence REAL,
        product_matched_by TEXT,
        unit_price REAL,
        quantity REAL DEFAULT 1.0
      );
    `);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS ledger_entries (
        id TEXT PRIMARY KEY,
        receipt_id TEXT,
        item_id TEXT,
        date TEXT,
        amount REAL,
        category TEXT
      );
    `);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS product_catalog (
        id TEXT PRIMARY KEY,
        canonical_name TEXT NOT NULL,
        category_id TEXT,
        unit TEXT,
        unit_size REAL,
        brand TEXT,
        aliases TEXT,
        avg_price REAL,
        min_price REAL,
        max_price REAL,
        last_price REAL,
        last_seen_at TEXT,
        times_purchased INTEGER DEFAULT 0,
        created_at TEXT,
        updated_at TEXT
      );
    `);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS product_aliases (
        id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL,
        alias_text TEXT NOT NULL,
        confidence REAL DEFAULT 1.0,
        source TEXT,
        language TEXT DEFAULT 'en',
        times_matched INTEGER DEFAULT 0,
        created_at TEXT,
        FOREIGN KEY(product_id) REFERENCES product_catalog(id)
      );
    `);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS price_history (
        id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL,
        merchant_id TEXT,
        price REAL NOT NULL,
        unit_price REAL,
        quantity REAL,
        date TEXT NOT NULL,
        receipt_item_id TEXT,
        is_price_increase INTEGER DEFAULT 0,
        price_change_pct REAL,
        created_at TEXT,
        FOREIGN KEY(product_id) REFERENCES product_catalog(id),
        FOREIGN KEY(merchant_id) REFERENCES merchants(id),
        FOREIGN KEY(receipt_item_id) REFERENCES receipt_items(id)
      );
    `);

    return db;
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
    await initPromise;
  }
  return db;
}

export async function closeDb() {
  if (!db) return;
  // 第二个参数 readonly: boolean 必须提供（通常为 false）
  await sqliteConn.closeConnection('ledger.db', false);
  db = null;
}

