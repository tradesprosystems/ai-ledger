// src/components/ProductMatchModal.tsx
import { useMemo, useState } from 'react';
import type { ProductRow, NormalizeResult } from '../ai/normalize';
import { calculateSimilarity } from '../ai/normalize';
import './ProductMatchModal.css';

type Props = {
  open: boolean;
  onClose: () => void;
  itemName: string;
  aiSuggestion: string;
  aiResult: NormalizeResult;
  candidates: ProductRow[];
  onChooseExisting: (productId: string, confidence: number) => Promise<void>;
  onCreateNew: (canonicalName: string) => Promise<void>;
  loading?: boolean;
};

export default function ProductMatchModal(props: Props) {
  const { open, onClose, itemName, aiSuggestion, aiResult, candidates, onChooseExisting, onCreateNew, loading } = props;
  const [query, setQuery] = useState<string>('');
  const [newName, setNewName] = useState<string>(aiSuggestion ?? itemName);
  const [mode, setMode] = useState<'choose' | 'create'>('choose');

  // 按相似度排序候选列表
  const sorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    let filtered = candidates;
    if (q) {
      filtered = candidates.filter(c => c.canonical_name.toLowerCase().includes(q));
    }
    // 按与 aiResult.canonical_name 的相似度排序
    return filtered.sort((a, b) => {
      const scoreA = calculateSimilarity(aiResult.canonical_name, a.canonical_name);
      const scoreB = calculateSimilarity(aiResult.canonical_name, b.canonical_name);
      return scoreB - scoreA;
    });
  }, [candidates, query, aiResult.canonical_name]);

  if (!open) return null;

  return (
    <div className="pm-modal">
      <div className="pm-panel">
        <header className="pm-header">
          <h3 className="pm-title">Confirm Product Mapping</h3>
          <button className="pm-close" onClick={onClose} disabled={loading}>×</button>
        </header>

        <div className="pm-content">
          <div className="pm-row">
            <div className="pm-label">Original OCR:</div>
            <div className="pm-mono">{itemName}</div>
          </div>

          <div className="pm-row">
            <div className="pm-label">AI Suggestion:</div>
            <div className="pm-suggestion">
              <span className="pm-text">{aiResult.canonical_name}</span>
              <span className="pm-confidence" title="Confidence score">{(aiResult.confidence * 100).toFixed(0)}%</span>
            </div>
          </div>

          <div className="pm-tabs">
            <button 
              className={`pm-tab ${mode === 'choose' ? 'active' : ''}`} 
              onClick={() => setMode('choose')}
              disabled={loading}
            >
              Choose Existing
            </button>
            <button 
              className={`pm-tab ${mode === 'create' ? 'active' : ''}`} 
              onClick={() => setMode('create')}
              disabled={loading}
            >
              Create New
            </button>
          </div>

          {mode === 'choose' && (
            <div className="pm-choose-section">
              <label className="pm-label">Search or filter:</label>
              <input
                type="text"
                className="pm-input"
                placeholder="Type product name..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                disabled={loading}
              />
              <ul className="pm-list">
                {sorted.length === 0 && <li className="pm-empty">No products found</li>}
                {sorted.map((product) => {
                  const sim = calculateSimilarity(aiResult.canonical_name, product.canonical_name);
                  return (
                    <li key={product.id} className="pm-list-item">
                      <div className="pm-item-name">{product.canonical_name}</div>
                      <div className="pm-item-right">
                        <span className="pm-similarity">{(sim * 100).toFixed(0)}%</span>
                        <button
                          className="pm-choose-btn"
                          onClick={async () => {
                            await onChooseExisting(product.id, sim);
                            onClose();
                          }}
                          disabled={loading}
                        >
                          Choose
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {mode === 'create' && (
            <div className="pm-create-section">
              <label className="pm-label">Canonical Product Name:</label>
              <input
                type="text"
                className="pm-input"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Milk 2% 1L"
                disabled={loading}
              />
              <p className="pm-hint">This will create a new product entry in the catalog.</p>
            </div>
          )}
        </div>

        <div className="pm-actions">
          <button className="pm-btn" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          {mode === 'create' && (
            <button
              className="pm-btn primary"
              onClick={async () => {
                if (newName.trim()) {
                  await onCreateNew(newName.trim());
                  onClose();
                }
              }}
              disabled={loading || !newName.trim()}
            >
              Create & Assign
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
