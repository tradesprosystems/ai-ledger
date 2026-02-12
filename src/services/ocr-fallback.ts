// src/services/ocr-fallback.ts
import type { OcrResult } from '../stores/receiptStore';
import { getDbAsync } from '../db/init-enhanced';
import { AuditService, generateId } from './audit-service';

// 简单的本地OCR模拟实现（用于容错）
export class LocalOCRService {
  /**
   * 从图像中提取文本的基本实现
   * 这是一个简化的模拟实现，实际应用中可能需要集成Tesseract.js或其他OCR库
   */
  static async extractTextFromImage(imagePath: string): Promise<string> {
    // 在实际实现中，这里会调用本地OCR库
    // 模拟返回一些基本的文本提取结果
    console.log(`Local OCR processing image: ${imagePath}`);
    
    // 模拟OCR处理延迟
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // 模拟返回的文本内容
    return `DAIRYLAND 2% MILK 4LITRE JUG $4.29
BANANA 1KG $1.99
SUBTOTAL $6.28
TAX $0.82
TOTAL $7.10
DATE: 2024-01-15`;
  }

  /**
   * 解析OCR文本为结构化数据
   */
  static parseOcrText(text: string): OcrResult {
    const lines = text.split('\n').map(line => line.trim()).filter(line => line);
    
    let merchant = 'Unknown Merchant';
    let date = new Date().toISOString();
    const items: Array<{name: string, amount: number, quantity?: number}> = [];
    
    // 简单的解析逻辑
    for (const line of lines) {
      // 尝试匹配日期
      const dateMatch = line.match(/DATE[:\s]+(\d{4}-\d{2}-\d{2})/i);
      if (dateMatch) {
        date = new Date(dateMatch[1]).toISOString();
        continue;
      }
      
      // 尝试匹配项目和价格
      const itemMatch = line.match(/^(.+?)\s+\$([0-9.]+)$/);
      if (itemMatch) {
        const name = itemMatch[1].trim();
        const amount = parseFloat(itemMatch[2]);
        
        if (!isNaN(amount) && amount > 0) {
          items.push({
            name,
            amount,
            quantity: 1
          });
        }
      }
      
      // 尝试匹配商户名
      if (!line.includes('$') && !line.includes('DATE') && line.length > 5 && !merchant.includes('Unknown')) {
        merchant = line;
      }
    }
    
    return {
      merchant,
      date,
      items
    };
  }

  /**
   * 本地OCR处理
   */
  static async processImageLocally(imagePath: string): Promise<OcrResult> {
    try {
      const rawText = await this.extractTextFromImage(imagePath);
      return this.parseOcrText(rawText);
    } catch (error) {
      console.error('Local OCR processing failed:', error);
      // 返回一个空的结果，让上层处理
      return {
        merchant: 'Unknown Merchant',
        date: new Date().toISOString(),
        items: []
      };
    }
  }
}

// 图片预处理和压缩服务
export class ImageProcessingService {
  /**
   * 压缩图片以减少网络传输大小
   */
  static async compressImage(imagePath: string, quality: number = 0.8): Promise<string> {
    // 在实际实现中，这里会使用Canvas API或其他库来压缩图片
    // 模拟返回原始路径（实际实现中会返回压缩后的数据URL或文件路径）
    console.log(`Compressing image: ${imagePath} with quality: ${quality}`);
    
    // 模拟压缩处理延迟
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // 在实际实现中，这里会返回压缩后的图像数据
    return imagePath;
  }

  /**
   * 预处理图片（旋转、裁剪、增强等）
   */
  static async preprocessImage(imagePath: string): Promise<string> {
    // 在实际实现中，这里会进行图像预处理
    console.log(`Preprocessing image: ${imagePath}`);
    
    // 模拟预处理延迟
    await new Promise(resolve => setTimeout(resolve, 300));
    
    // 返回处理后的图像路径
    return imagePath;
  }
}

// OCR结果缓存服务
export class OcrCacheService {
  /**
   * 生成图像哈希
   */
  static async getImageHash(imagePath: string): Promise<string> {
    // 在实际实现中，这里会计算图像的实际哈希值
    // 模拟返回一个哈希值
    const encoder = new TextEncoder();
    const data = encoder.encode(imagePath + Date.now());
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * 检查缓存中是否有OCR结果
   */
  static async getCachedResult(imagePath: string): Promise<OcrResult | null> {
    const db = await getDbAsync();
    if (!db) return null;

    try {
      const hash = await this.getImageHash(imagePath);
      const result = await db.query(
        'SELECT ocr_result FROM ocr_cache WHERE image_hash = ? AND (expires_at IS NULL OR expires_at > ?)',
        [hash, new Date().toISOString()]
      );

      if (result.values && result.values.length > 0) {
        const cached = result.values[0] as { ocr_result: string };
        console.log('OCR result retrieved from cache');
        return JSON.parse(cached.ocr_result) as OcrResult;
      }
    } catch (error) {
      console.error('Error retrieving cached OCR result:', error);
    }

    return null;
  }

  /**
   * 缓存OCR结果
   */
  static async cacheResult(imagePath: string, ocrResult: OcrResult, ttlHours: number = 24): Promise<void> {
    const db = await getDbAsync();
    if (!db) return;

    try {
      const hash = await this.getImageHash(imagePath);
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + ttlHours);

      await db.run(
        'INSERT OR REPLACE INTO ocr_cache (image_hash, ocr_result, merchant, date, total, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
        [
          hash,
          JSON.stringify(ocrResult),
          ocrResult.merchant,
          ocrResult.date,
          ocrResult.items.reduce((sum, item) => sum + item.amount, 0),
          expiresAt.toISOString()
        ]
      );

      console.log('OCR result cached successfully');
    } catch (error) {
      console.error('Error caching OCR result:', error);
    }
  }

  /**
   * 清理过期的缓存
   */
  static async cleanupExpired(): Promise<number> {
    const db = await getDbAsync();
    if (!db) return 0;

    try {
      const result = await db.run(
        'DELETE FROM ocr_cache WHERE expires_at IS NOT NULL AND expires_at < ?',
        [new Date().toISOString()]
      );
      return typeof result.changes === 'number' ? result.changes : 0;
    } catch (error) {
      console.error('Error cleaning up expired cache:', error);
      return 0;
    }
  }
}

// 主要的OCR服务，集成本地容错和缓存
export class EnhancedOcrService {
  /**
   * 增强版OCR处理，包含容错和缓存
   */
  static async recognizeReceipt(imagePath: string, useCache: boolean = true): Promise<OcrResult> {
    let result: OcrResult | null = null;
    
    // 1. 检查缓存
    if (useCache) {
      result = await OcrCacheService.getCachedResult(imagePath);
      if (result) {
        console.log('Using cached OCR result');
        return result;
      }
    }

    // 2. 尝试Azure OCR（假设外部服务可用）
    try {
      console.log('Attempting Azure OCR...');
      // 这里会调用原来的Azure OCR服务
      // 如果Azure OCR不可用，会抛出异常并进入catch块
      throw new Error('Azure OCR not available'); // 模拟Azure不可用
    } catch (azureError) {
      console.log('Azure OCR failed, falling back to local OCR');
      
      // 3. 如果Azure不可用，使用本地OCR作为备用
      try {
        result = await LocalOCRService.processImageLocally(imagePath);
        
        // 4. 缓存本地OCR结果
        if (useCache && result) {
          await OcrCacheService.cacheResult(imagePath, result);
        }
        
        // 5. 记录审计日志
        await AuditService.log(
          'ocr_results',
          generateId(),
          'INSERT',
          undefined,
          { imagePath, result, source: 'local_fallback' }
        );
        
        return result;
      } catch (localError) {
        console.error('Both Azure and local OCR failed:', localError);
        
        // 6. 如果所有OCR都失败，返回默认结果
        result = {
          merchant: 'OCR Processing Failed',
          date: new Date().toISOString(),
          items: []
        };
        
        // 记录失败的审计日志
        await AuditService.log(
          'ocr_results',
          generateId(),
          'INSERT',
          undefined,
          { imagePath, result: 'FAILED', error: localError instanceof Error ? localError.message : 'Unknown error' }
        );
        
        return result;
      }
    }
  }

  /**
   * 预处理图像
   */
  static async preprocessImage(imagePath: string): Promise<string> {
    // 预处理图像
    let processedPath = await ImageProcessingService.preprocessImage(imagePath);
    
    // 压缩图像
    processedPath = await ImageProcessingService.compressImage(processedPath);
    
    return processedPath;
  }
}