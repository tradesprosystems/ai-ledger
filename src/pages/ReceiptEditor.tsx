import { useEffect, useState } from 'react';
import './ReceiptEditor.css';
import ProductMatchModal from '../components/ProductMatchModal';
import BatchToolbar from '../components/BatchToolbar';
import { useReceiptStore } from '../stores/receiptStore';
import type { OcrResult, ReceiptItem } from '../stores/receiptStore';
import type { ProductRow, NormalizeResult } from '../ai/normalize';
import { getDbAsync } from '../db/init';
import { recognizeReceipt } from '../services/ocr';
import { captureReceipt } from '../services/camera';

export default function ReceiptEditor() {
  const { receipt, items, loadOcrResult, confirmItem, createProductAndAssign, bulkConfirmAll } = useReceiptStore();
  const [loading, setLoading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<string>('');
  const [existingProducts, setExistingProducts] = useState<ProductRow[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [activeItem, setActiveItem] = useState<ReceiptItem | null>(null);
  const [activeAiResult, setActiveAiResult] = useState<NormalizeResult | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    loadCatalogAndRules();
  }, []);

  function handleSelectAll() {
    setSelectedIds(items.map(it => it.id));
  }

  function handleDelete() {
    setSelectedIds([]);
    // TODO: 调用 store 批量删除方法
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  function handleBatchDate(_date: string) {
    // TODO: 调用 store 批量更新日期
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  function handleBatchCategory(_cat: string) {
    // TODO: 调用 store 批量更新分类
  }

  async function loadCatalogAndRules() {
    try {
      const db = await getDbAsync();
      if (db) {
        const prodRes = await db.query('SELECT id, canonical_name FROM product_catalog');
        const prodRows = (prodRes.values ?? prodRes) as Array<{ id: string; canonical_name: string }>;
        setExistingProducts(prodRows.map(p => ({ id: p.id, canonical_name: p.canonical_name })));
      }
    } catch {
      setExistingProducts([]);
    }
  }

  const handleMockUpload = async () => {
    const mock: OcrResult = {
      merchant: 'Superstore',
      date: new Date().toISOString(),
      items: [
        { name: 'DAIRYLAND 2% MILK 4 LITRE JUG', amount: 4.29, quantity: 1 },
        { name: 'Banana 1kg', amount: 1.99, quantity: 1 }
      ]
    };
    setLoading(true);
    setOcrProgress('');
    try {
      await loadOcrResult(mock);
      await loadCatalogAndRules();
    } catch (err) {
      console.error('Error loading OCR result:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadFromCamera = async () => {
    setLoading(true);
    setOcrProgress('启动相机...');
    try {
      // 1. 使用相机捕获小票
      const imagePath = await captureReceipt();
      if (!imagePath) {
        setOcrProgress('');
        setLoading(false);
        return;
      }

      // 2. 调用 Azure OCR 识别
      setOcrProgress('上传到 Azure 进行识别...');
      const ocrResult = await recognizeReceipt(imagePath);

      // 3. 加载识别结果
      setOcrProgress('处理识别结果...');
      await loadOcrResult(ocrResult);

      // 4. 刷新商品目录
      setOcrProgress('');
      await loadCatalogAndRules();
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      console.error('Error uploading receipt:', err);
      setOcrProgress(`Error: ${errorMsg}`);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadFromFile = async () => {
    setLoading(true);
    setOcrProgress('选择文件...');
    try {
      // 创建文件输入元素
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = async (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) {
          setOcrProgress('');
          setLoading(false);
          return;
        }

        try {
          // 将文件转为 Data URL
          const reader = new FileReader();
          reader.onload = async (event) => {
            const dataUrl = event.target?.result as string;
            try {
              // 调用 Azure OCR 识别
              setOcrProgress('上传到 Azure 进行识别...');
              const ocrResult = await recognizeReceipt(dataUrl);

              // 加载识别结果
              setOcrProgress('处理识别结果...');
              await loadOcrResult(ocrResult);

              // 刷新商品目录
              setOcrProgress('');
              await loadCatalogAndRules();
            } catch (ocrErr) {
              const errorMsg = ocrErr instanceof Error ? ocrErr.message : 'OCR failed';
              console.error('Error in OCR:', ocrErr);
              setOcrProgress(`Error: ${errorMsg}`);
              setLoading(false);
            }
          };
          reader.readAsDataURL(file);
        } catch (err) {
          const errorMsg = err instanceof Error ? err.message : 'File read error';
          setOcrProgress(`Error: ${errorMsg}`);
          setLoading(false);
        }
      };
      input.click();
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      console.error('Error uploading file:', err);
      setOcrProgress(`Error: ${errorMsg}`);
      setLoading(false);
    }
  };

  function openMatchModal(item: ReceiptItem) {
    setActiveItem(item);
    setActiveAiResult({
      product_id: item.product_id ?? null,
      canonical_name: item.ai_name ?? item.name,
      confidence: item.product_confidence ?? 0,
      matched_by: (item.product_matched_by ?? 'new') as 'rule' | 'ai' | 'new'
    });
    setModalOpen(true);
  }

  async function handleChooseExisting(productId: string, confidence: number) {
    if (!activeItem) return;
    setLoading(true);
    try {
      await confirmItem({ itemId: activeItem.id, chosenProductId: productId, confidence });
      // Refresh store state from UI perspective (store already updated)
    } catch (err) {
      console.error('Error confirming item:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateNew(canonicalName: string) {
    if (!activeItem) return;
    setLoading(true);
    try {
      await createProductAndAssign(activeItem.id, canonicalName);
    } catch (err) {
      console.error('Error creating product:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleBulkConfirm() {
    setLoading(true);
    try {
      await bulkConfirmAll();
      // Optionally refresh catalog
      await loadCatalogAndRules();
    } catch (err) {
      console.error('Error in bulk confirm:', err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="receipt-editor">
      <header className="receipt-header">
        <h1 className="title">Receipt Editor</h1>
        <div className="controls">
          <button className="btn primary" onClick={handleUploadFromCamera} disabled={loading} title="使用相机拍摄小票">
            📷 Capture Receipt
          </button>
          <button className="btn" onClick={handleUploadFromFile} disabled={loading} title="从文件上传小票">
            📁 Upload Image
          </button>
          <button className="btn" onClick={handleMockUpload} disabled={loading} title="使用示例小票进行测试">
            🧪 Mock Receipt
          </button>
          {items.length > 0 && (
            <button className="btn" onClick={handleBulkConfirm} disabled={loading} title="Auto-confirm all unmatched items">
              Bulk Confirm All
            </button>
          )}
        </div>
      </header>

      {ocrProgress && (
        <div className="ocr-progress">
          <div className="spinner"></div>
          <p>{ocrProgress}</p>
        </div>
      )}

      {receipt && (
        <section className="receipt-summary">
          <div className="summary-row">
            <span className="label">Merchant:</span>
            <span className="value">{receipt.ai_merchant}</span>
          </div>
          <div className="summary-row">
            <span className="label">Date:</span>
            <span className="value">{receipt.ai_date ? new Date(receipt.ai_date).toLocaleDateString() : 'N/A'}</span>
          </div>
        </section>
      )}

      {!items.length && <p className="empty">Upload a receipt to begin.</p>}

      {items.length > 0 && (
        <section className="items-section">
          <h2 className="section-title">Items ({items.length})</h2>
          <BatchToolbar
            onSelectAll={handleSelectAll}
            onDelete={handleDelete}
            onDateChange={handleBatchDate}
            onCategoryChange={handleBatchCategory}
          />
          <ul className="items-list">
            {items.map((it) => (
              <li key={it.id} className={`item-row${selectedIds.includes(it.id) ? ' selected' : ''}`}>
                <input
                  type="checkbox"
                  aria-label={`选中 ${it.name}`}
                  checked={selectedIds.includes(it.id)}
                  onChange={e => {
                    setSelectedIds(e.target.checked
                      ? [...selectedIds, it.id]
                      : selectedIds.filter(id => id !== it.id));
                  }}
                />
                <div className="item-main">
                  <div className="item-name">{it.name}</div>
                  <div className="item-sub">
                    <span className="canonical">{it.ai_name}</span>
                    <span className="amount">${(it.ai_amount ?? 0).toFixed(2)}</span>
                    <span className="confidence">{(it.product_confidence ?? 0).toFixed(0)}%</span>
                    <span className={`matched-by ${it.product_matched_by}`}>{it.product_matched_by}</span>
                  </div>
                </div>
                <div className="item-actions">
                  <button className="btn" onClick={() => openMatchModal(it)} disabled={loading}>
                    {it.product_id ? 'Edit' : 'Match'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ProductMatchModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        itemName={activeItem?.name ?? ''}
        aiSuggestion={activeAiResult?.canonical_name ?? ''}
        aiResult={activeAiResult ?? { product_id: null, canonical_name: '', confidence: 0, matched_by: 'new' }}
        candidates={existingProducts}
        onChooseExisting={handleChooseExisting}
        onCreateNew={handleCreateNew}
        loading={loading}
      />
    </div>
  );
}
