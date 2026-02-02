// src/services/ocr.ts

// 延迟读取环境变量，确保在运行时而非模块加载时读取
function getEndpoint(): string {
  return import.meta.env.VITE_AZURE_OCR_ENDPOINT;
}

function getApiKey(): string {
  return import.meta.env.VITE_AZURE_OCR_KEY;
}

function getUrl(): string {
  let endpoint = getEndpoint();
  if (endpoint.endsWith('/')) {
    endpoint = endpoint.slice(0, -1);
  }
  // Azure Form Recognizer v3.0 (GA) 正确的 API 路径
  return `${endpoint}/formrecognizer/documentModels/prebuilt-receipt:analyze?api-version=2022-08-31`;
}

export interface OcrItem {
  name: string;
  amount: number;
  quantity: number;
}

export interface OcrResult {
  merchant: string;
  date: string;
  items: OcrItem[];
}

/**
 * 将本地图片路径转换为 Blob
 * 支持 Capacitor webPath 或网络 URL
 */
async function pathToBlob(imagePath: string): Promise<Blob> {
  try {
    const response = await fetch(imagePath);
    return await response.blob();
// eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (_err) {
    throw new Error(`无法加载图片：${imagePath}`);
  }
}

/**
 * 调用 Azure Form Recognizer OCR API 识别小票
 * 返回小票的商家、日期、商品项等信息
 */
export async function recognizeReceipt(imagePath: string): Promise<OcrResult> {
  const endpoint = getEndpoint();
  const apiKey = getApiKey();
  
  if (!endpoint || !apiKey) {
    throw new Error('Azure OCR 配置缺失，请检查 .env 文件中的 VITE_AZURE_OCR_ENDPOINT 和 VITE_AZURE_OCR_KEY');
  }

  // 1. 将图片路径转为 Blob
  const imageBlob = await pathToBlob(imagePath);

  // 2. 调用 Azure Form Recognizer API
  const url = getUrl();
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'Ocp-Apim-Subscription-Key': apiKey
    },
    body: imageBlob
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Azure OCR API 调用失败 (${response.status}): ${error}`);
  }

  // 3. 获取分析结果（可能需要轮询）
  const operationLocation = response.headers.get('Operation-Location');
  if (!operationLocation) {
    throw new Error('Azure API 未返回 Operation-Location');
  }

  // 轮询获取结果（Azure 是异步处理）
  const result = await pollAzureResult(operationLocation, apiKey);

  // 4. 解析 Azure 返回的结果
  return parseAzureResponse(result);
}

/**
 * 轮询 Azure API 获取识别结果
 * Azure Form Recognizer 是异步处理，需要不断查询状态
 */
interface AzureAnalyzeResult {
  status: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  analyzeResult?: any;
}

async function pollAzureResult(operationLocation: string, apiKey: string, maxRetries: number = 30): Promise<AzureAnalyzeResult> {
  for (let i = 0; i < maxRetries; i++) {
    const response = await fetch(operationLocation, {
      method: 'GET',
      headers: {
        'Ocp-Apim-Subscription-Key': apiKey
      }
    });

    if (!response.ok) {
      throw new Error(`轮询 Azure 结果失败 (${response.status})`);
    }

    const result = await response.json();
    if (result.status === 'succeeded') {
      return result;
    }

    if (result.status === 'failed') {
      throw new Error(`Azure OCR 处理失败: ${result.analyzeResult?.error?.message || 'Unknown error'}`);
    }

    // 等待后重试（指数退避）
    await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
  }

  throw new Error('Azure OCR 处理超时');
}

/**
 * 解析 Azure Form Recognizer 的响应
 * 提取商家名称、日期、商品列表等信息
 */
function parseAzureResponse(result: AzureAnalyzeResult): OcrResult {
  const doc = result.analyzeResult?.documents?.[0];
  if (!doc) {
    throw new Error('Azure 返回结果中找不到识别数据');
  }

  const fields = doc.fields || {};

  // 1. 提取商家名称
  const merchant = fields.MerchantName?.valueString || fields.MerchantName?.content || '未知商家';

  // 2. 提取交易日期
  const dateStr = fields.TransactionDate?.valueDate || fields.TransactionDate?.content || new Date().toISOString();

  // 3. 提取商品项
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const items = (fields.Items?.valueArray || []).map((itemObj: any) => {
    // Note: 在 v3.0 API 中，itemObj.valueObject 就是一个包含各个字段的对象
    const itemFields = itemObj.valueObject || {};
    
    // 提取金额 (TotalPrice)
    let amount = 0;
    const totalPriceField = itemFields.TotalPrice;
    if (totalPriceField) {
      if (totalPriceField.valueCurrency) {
        amount = totalPriceField.valueCurrency.amount;
      } else if (totalPriceField.valueNumber) {
        amount = totalPriceField.valueNumber;
      } else if (totalPriceField.valueString) {
        amount = parseFloat(totalPriceField.valueString.replace(/[^0-9.-]/g, ''));
      } else if (totalPriceField.content) {
        amount = parseFloat(totalPriceField.content.replace(/[^0-9.-]/g, ''));
      }
    }

    // 提取商品名称 (优先使用 Description)
    const name = itemFields.Description?.valueString || 
                 itemFields.Description?.content || 
                 itemFields.Name?.valueString || 
                 itemFields.Name?.content || 
                 '未命名商品';

    // 提取数量 (Quantity)
    const quantity = parseFloat(itemFields.Quantity?.valueNumber ?? itemFields.Quantity?.content ?? '1');

    return {
      name,
      amount,
      quantity
    } as OcrItem;
  }).filter((it: OcrItem) => it.amount > 0);

  return {
    merchant,
    date: dateStr,
    items
  };
}
