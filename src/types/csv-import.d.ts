// src/types/csv-import.d.ts
export interface BankTransaction {
  id: string;
  date: string; // ISO date string
  description: string;
  amount: number; // Positive for credits, negative for debits
  category?: string;
  account?: string;
  balance?: number;
  currency?: string;
  reference_number?: string;
  merchant_category_code?: string;
}

export interface ColumnMapping {
  date?: string;
  description?: string;
  amount?: string;
  credit?: string; // Credit amount column (for banks that separate debit/credit)
  debit?: string;  // Debit amount column (for banks that separate debit/credit)
  balance?: string;
  category?: string;
  account?: string;
  reference_number?: string;
}

export interface BankConfig {
  id: string;
  name: string;
  dateFormat: string; // Format string for parsing dates
  amountFormat: 'signed' | 'separate'; // 'signed': positive/negative, 'separate': debit/credit columns
  delimiter?: string; // CSV delimiter, auto-detected if not specified
  hasHeader: boolean; // Whether the CSV has a header row
  columnVariants: Record<string, string[]>; // Maps standard column names to possible variations
  skipRows?: number; // Number of rows to skip at the beginning
  encoding?: string; // Expected encoding
}

export interface CsvParseResult {
  transactions: BankTransaction[];
  detectedConfig: Partial<BankConfig>;
  columnMapping: ColumnMapping;
  errors: string[];
  warnings: string[];
}

export interface CsvImportProgress {
  stage: 'uploading' | 'parsing' | 'mapping' | 'processing' | 'completed' | 'error';
  progress: number; // 0-100
  message: string;
  result?: CsvParseResult;
  error?: string;
}