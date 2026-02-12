// src/types/shared-types.ts

export type ReceiptItem = {
  id: string;
  name: string;
  ai_name?: string;
  ai_amount?: number;
  product_id?: string | null;
  product_confidence?: number;
  product_matched_by?: string;
  unit_price?: number;
  quantity?: number;
  // 新增字段用于用户修改
  user_name?: string;
  user_amount?: number;
  override_name?: number;
  override_amount?: number;
  override_date?: number;
};