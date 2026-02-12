// src/db/init-multicurrency.ts
import { CapacitorSQLite, SQLiteConnection, SQLiteDBConnection } from '@capacitor-community/sqlite';
import { getDbAsync } from './init-enhanced';

const sqliteConn = new SQLiteConnection(CapacitorSQLite);

let db: SQLiteDBConnection | null = null;
let initPromise: Promise<SQLiteDBConnection> | null = null;

/**
 * 初始化支持多货币和税务功能的数据库
 */
export async function initMulticurrencyDb() {
  if (initPromise) return initPromise;
  
  initPromise = (async () => {
    // 获取基础数据库连接
    const baseDb = await getDbAsync();
    if (!baseDb) {
      throw new Error('基础数据库未初始化');
    }
    
    db = baseDb;

    // 12. currencies 表 - 添加多货币支持
    await db.execute(`
      CREATE TABLE IF NOT EXISTS currencies (
        code TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        symbol TEXT NOT NULL,
        minor_unit INTEGER DEFAULT 2,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT
      );
    `);

    // 13. exchange_rates 表 - 添加汇率记录
    await db.execute(`
      CREATE TABLE IF NOT EXISTS exchange_rates (
        id TEXT PRIMARY KEY,
        from_currency TEXT NOT NULL,
        to_currency TEXT NOT NULL,
        rate REAL NOT NULL,
        date TEXT NOT NULL,
        provider TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(from_currency) REFERENCES currencies(code),
        FOREIGN KEY(to_currency) REFERENCES currencies(code),
        UNIQUE(from_currency, to_currency, date)
      );
    `);

    // 14. tax_categories 表 - 添加税务分类
    await db.execute(`
      CREATE TABLE IF NOT EXISTS tax_categories (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        deductible INTEGER DEFAULT 0 CHECK(deductible IN (0, 1)),
        description TEXT,
        country_code TEXT,
        province_code TEXT,
        max_deduction REAL,
        rate REAL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT
      );
    `);

    // 15. receipt_items 扩展 - 添加多货币和税务字段
    try {
      // 添加新列（如果不存在）
      await db.execute(`ALTER TABLE receipt_items ADD COLUMN original_currency TEXT DEFAULT 'CAD';`);
    } catch (e) {
      // 如果列已存在，忽略错误
      console.log('Column original_currency may already exist:', e);
    }
    
    try {
      await db.execute(`ALTER TABLE receipt_items ADD COLUMN converted_amount REAL;`);
    } catch (e) {
      console.log('Column converted_amount may already exist:', e);
    }
    
    try {
      await db.execute(`ALTER TABLE receipt_items ADD COLUMN tax_category TEXT;`);
    } catch (e) {
      console.log('Column tax_category may already exist:', e);
    }
    
    try {
      await db.execute(`ALTER TABLE receipt_items ADD COLUMN tax_deductible INTEGER DEFAULT 0 CHECK(tax_deductible IN (0, 1));`);
    } catch (e) {
      console.log('Column tax_deductible may already exist:', e);
    }

    // 16. tax_records 表 - 添加税务记录
    await db.execute(`
      CREATE TABLE IF NOT EXISTS tax_records (
        id TEXT PRIMARY KEY,
        receipt_id TEXT NOT NULL,
        item_id TEXT,
        category_id TEXT,
        amount REAL NOT NULL,
        deductible_amount REAL DEFAULT 0,
        claim_year INTEGER,
        claimed INTEGER DEFAULT 0 CHECK(claimed IN (0, 1)),
        notes TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT,
        FOREIGN KEY(receipt_id) REFERENCES receipts(id) ON DELETE CASCADE,
        FOREIGN KEY(item_id) REFERENCES receipt_items(id) ON DELETE SET NULL,
        FOREIGN KEY(category_id) REFERENCES tax_categories(id)
      );
    `);

    // 17. user_settings 表 - 替换 user_preferences（扩展功能）
    try {
      await db.execute(`DROP TABLE IF EXISTS user_preferences;`);
    } catch (e) {
      // 如果表不存在，忽略错误
    }
    
    await db.execute(`
      CREATE TABLE IF NOT EXISTS user_settings (
        id TEXT PRIMARY KEY DEFAULT 'main',
        base_currency TEXT DEFAULT 'CAD',
        date_format TEXT DEFAULT 'yyyy-mm-dd',
        theme TEXT DEFAULT 'light',
        auto_categorize INTEGER DEFAULT 1 CHECK(auto_categorize IN (0, 1)),
        enable_ocr_cache INTEGER DEFAULT 1 CHECK(enable_ocr_cache IN (0, 1)),
        tax_country TEXT DEFAULT 'CA',
        tax_province TEXT,
        tax_filing_deadline TEXT DEFAULT '04-30',
        enable_tax_insights INTEGER DEFAULT 1 CHECK(enable_tax_insights IN (0, 1)),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT
      );
    `);

    // 插入默认货币
    const currencyCodes = [
      { code: 'CAD', name: 'Canadian Dollar', symbol: '$' },
      { code: 'USD', name: 'US Dollar', symbol: '$' },
      { code: 'EUR', name: 'Euro', symbol: '€' },
      { code: 'GBP', name: 'British Pound', symbol: '£' },
      { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
      { code: 'CNY', name: 'Chinese Yuan', symbol: '¥' },
      { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
      { code: 'AUD', name: 'Australian Dollar', symbol: '$' }
    ];

    for (const currency of currencyCodes) {
      try {
        await db.run(
          'INSERT OR IGNORE INTO currencies (code, name, symbol) VALUES (?, ?, ?)',
          [currency.code, currency.name, currency.symbol]
        );
      } catch (e) {
        console.error(`Failed to insert currency ${currency.code}:`, e);
      }
    }

    // 插入默认税务分类
    const taxCategories = [
      { id: 'medical', name: 'Medical Expense', deductible: 1, description: 'Prescription medications, doctor visits', country_code: 'CA' },
      { id: 'business', name: 'Business Expense', deductible: 1, description: 'Work-related expenses, office supplies', country_code: 'CA' },
      { id: 'charity', name: 'Charitable Donation', deductible: 1, description: 'Donations to registered charities', country_code: 'CA' },
      { id: 'education', name: 'Educational Expense', deductible: 1, description: 'Tuition, books, educational materials', country_code: 'CA' },
      { id: 'housing', name: 'Housing Expense', deductible: 1, description: 'Rent, utilities for home office', country_code: 'CA' },
      { id: 'transportation', name: 'Transportation', deductible: 1, description: 'Business travel, vehicle expenses', country_code: 'CA' },
      { id: 'insurance', name: 'Insurance Premium', deductible: 1, description: 'Professional liability, business insurance', country_code: 'CA' },
      { id: 'professional', name: 'Professional Fees', deductible: 1, description: 'Licenses, memberships, certifications', country_code: 'CA' }
    ];

    for (const category of taxCategories) {
      try {
        await db.run(
          'INSERT OR IGNORE INTO tax_categories (id, name, deductible, description, country_code) VALUES (?, ?, ?, ?, ?)',
          [category.id, category.name, category.deductible, category.description, category.country_code]
        );
      } catch (e) {
        console.error(`Failed to insert tax category ${category.id}:`, e);
      }
    }

    // 创建额外的索引以提高查询性能
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_receipt_items_currency ON receipt_items(original_currency);`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_receipt_items_tax_deductible ON receipt_items(tax_deductible);`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_tax_records_claim_year ON tax_records(claim_year);`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_exchange_rates_date ON exchange_rates(date);`);

    return db;
  })();

  return initPromise;
}

/**
 * 异步获取多货币支持的数据库
 */
export async function getMulticurrencyDbAsync(): Promise<SQLiteDBConnection | null> {
  await initMulticurrencyDb();
  return db;
}

/**
 * 更新收据项目的货币信息
 */
export async function updateReceiptItemCurrency(
  itemId: string, 
  originalCurrency: string, 
  convertedAmount: number
): Promise<void> {
  const db = await getMulticurrencyDbAsync();
  if (!db) return;

  try {
    await db.run(
      'UPDATE receipt_items SET original_currency = ?, converted_amount = ? WHERE id = ?',
      [originalCurrency, convertedAmount, itemId]
    );
  } catch (error) {
    console.error('Failed to update receipt item currency:', error);
  }
}

/**
 * 更新收据项目的税务信息
 */
export async function updateReceiptItemTaxInfo(
  itemId: string,
  taxCategory: string,
  taxDeductible: boolean
): Promise<void> {
  const db = await getMulticurrencyDbAsync();
  if (!db) return;

  try {
    await db.run(
      'UPDATE receipt_items SET tax_category = ?, tax_deductible = ? WHERE id = ?',
      [taxCategory, taxDeductible ? 1 : 0, itemId]
    );
  } catch (error) {
    console.error('Failed to update receipt item tax info:', error);
  }
}

/**
 * 创建税务记录
 */
export async function createTaxRecord(
  receiptId: string,
  itemId: string,
  categoryId: string,
  amount: number,
  deductibleAmount: number,
  claimYear: number,
  notes?: string
): Promise<void> {
  const db = await getMulticurrencyDbAsync();
  if (!db) return;

  const id = Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
  
  try {
    await db.run(
      'INSERT INTO tax_records (id, receipt_id, item_id, category_id, amount, deductible_amount, claim_year, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [id, receiptId, itemId, categoryId, amount, deductibleAmount, claimYear, notes || null]
    );
  } catch (error) {
    console.error('Failed to create tax record:', error);
  }
}