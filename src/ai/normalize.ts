// src/ai/normalize.ts
import * as levenshtein from 'fast-levenshtein';
import { LRUCache } from 'lru-cache';

export type ProductRow = {
  id: string;
  canonical_name: string;
  // 可扩展字段（brand, unit 等）
  brand?: string | null;
  unit?: string | null;
};

export type NormalizationRule = {
  pattern: string;
  replacement: string;
  rule_type?: 'brand' | 'standardize' | 'unit' | 'remove';
  priority?: number;
  enabled?: boolean | number;
};

export type NormalizeResult = {
  product_id: string | null;
  canonical_name: string;
  confidence: number;
  matched_by: 'rule' | 'ai' | 'new';
  is_new?: boolean;
  entities?: {
    product_type?: string;
    attributes: string[];
    size?: string;
    unit?: string;
    brand?: string | null;
  };
};

const cache = new LRUCache<string, NormalizeResult>({ max: 1000 });

/** 1. 预处理清洗 */
export function preprocess(text: string): string {
  let t = text ?? '';
  t = t.toUpperCase();
  t = t.replace(/[^\w\s\d%.\u4e00-\u9fa5]/g, ' '); // 保留中文字符
  t = t.replace(/\s+/g, ' ').trim();
  t = t.replace(/(\d+(?:\.\d+)?)\s*LITRE/gi, '$1L');
  t = t.replace(/(\d+(?:\.\d+)?)\s*LITRES/gi, '$1L');
  t = t.replace(/(\d+(?:\.\d+)?)\s*ML/gi, '$1ML');
  t = t.replace(/(\d+(?:\.\d+)?)\s*KG/gi, '$1KG');
  t = t.replace(/(\d+(?:\.\d+)?)\s*G\b/gi, '$1G');
  // 中文“升”“克”等转换为 L/G
  t = t.replace(/(\d+(?:\.\d+)?)\s*升/gi, '$1L');
  t = t.replace(/(\d+(?:\.\d+)?)\s*克/gi, '$1G');
  return t;
}

/** 2. 规则标准化 */
export function applyRules(text: string, rules: NormalizationRule[] = []): string {
  if (!rules || rules.length === 0) return text;
  const sorted = [...rules].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  let t = text;
  for (const r of sorted) {
    if (!r.enabled) continue;
    try {
      const re = new RegExp(r.pattern, 'gi');
      switch (r.rule_type) {
        case 'brand':
          t = t.replace(re, '').trim();
          break;
        case 'standardize':
        case 'unit':
        case 'remove':
        default:
          t = t.replace(re, r.replacement ?? '');
          break;
      }
    } catch {
      // 忽略无效正则
      continue;
    }
  }
  return t.replace(/\s+/g, ' ').trim();
}

/** 3. 实体提取 */
export function extractEntities(text: string) {
  const entities: {
    product_type?: string;
    attributes: string[];
    size?: string;
    unit?: string;
    brand?: string | null;
  } = {
    product_type: undefined,
    attributes: [],
    size: undefined,
    unit: undefined,
    brand: null
  };

  // 大小与单位
  const sizePattern = /(\d+(?:\.\d+)?)(?:\s*)(L|ML|G|KG|LB|OZ|PACK)/i;
  const m = text.match(sizePattern);
  if (m) {
    entities.size = m[1];
    entities.unit = m[2].toUpperCase();
  }

  // 属性
  const attrPatterns: RegExp[] = [/\d+%/, /ORGANIC/i, /\bWHOLE\b/i, /\bSKIM\b/i, /\bLOW FAT\b/i];
  for (const p of attrPatterns) {
    const mm = text.match(p);
    if (mm) entities.attributes.push(mm[0]);
  }

  // 商品类型字典（可扩展）
  const productTypes = ['MILK', 'BREAD', 'EGGS', 'CHICKEN', 'BEEF', 'APPLE', 'BANANA', 'RICE', 'TOILET'];
  for (const t of productTypes) {
    if (text.includes(t)) {
      entities.product_type = t;
      break;
    }
  }

  return entities;
}

/** 4. 构建 canonical name */
export function buildCanonicalName(entities: ReturnType<typeof extractEntities>): string {
  const parts: string[] = [];
  if (entities.product_type) parts.push(capitalize(entities.product_type));
  if (entities.attributes.length > 0) {
    const sorted = [...entities.attributes].sort();
    parts.push(...sorted);
  }
  if (entities.size && entities.unit) parts.push(`${entities.size}${entities.unit}`);
  return parts.join(' ').trim();
}

function capitalize(s: string) {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

/** 5. 相似度计算（Jaccard + Levenshtein 加权） */
export function calculateSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const dist = levenshtein.get(a, b);
  const maxLen = Math.max(a.length, b.length);
  const charScore = 1 - dist / Math.max(1, maxLen);
  const tokensA = new Set(a.split(' ').filter(Boolean));
  const tokensB = new Set(b.split(' ').filter(Boolean));
  const inter = new Set([...tokensA].filter(x => tokensB.has(x)));
  const union = new Set([...tokensA, ...tokensB]);
  const jaccard = union.size === 0 ? 0 : inter.size / union.size;
  return Math.min(1, jaccard * 0.7 + charScore * 0.3);
}

/** 主函数：归一化 */
export async function normalizeProduct(
  ocrText: string,
  existingProducts: ProductRow[] = [],
  rules: NormalizationRule[] = []
): Promise<NormalizeResult> {
  const key = preprocess(ocrText);
  const cached = cache.get(key);
  if (cached) return cached;

  let text = preprocess(ocrText);
  text = applyRules(text, rules);

  const entities = extractEntities(text);
  const candidate = buildCanonicalName(entities);

  let best: ProductRow | null = null;
  let bestScore = 0;
  for (const p of existingProducts) {
    const score = calculateSimilarity(candidate, p.canonical_name);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }

  const result: NormalizeResult =
    bestScore >= 0.85 && best
      ? { product_id: best.id, canonical_name: best.canonical_name, confidence: bestScore, matched_by: 'rule', is_new: false }
      : {
          product_id: null,
          canonical_name: candidate,
          confidence: bestScore,
          matched_by: bestScore >= 0.7 ? 'ai' : 'new',
          is_new: true,
          entities
        };

  cache.set(key, result);
  return result;
}
