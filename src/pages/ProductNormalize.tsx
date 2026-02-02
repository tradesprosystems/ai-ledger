// src/pages/ProductNormalize.tsx
import  { useState, type JSX } from 'react';//React,
import './ProductNormalize.css';
import { normalizeProduct, type ProductRow, type NormalizationRule } from '../ai/normalize';

type DemoRow = ProductRow;

const demoExisting: DemoRow[] = [
  { id: 'p1', canonical_name: 'Milk 2% 4L' },
  { id: 'p2', canonical_name: 'Bread Whole Wheat 675G' },
  { id: 'p3', canonical_name: 'Banana 1KG' }
];

const demoRules: NormalizationRule[] = [
  { pattern: 'DAIRYLAND|NATREL', replacement: '', rule_type: 'brand', priority: 80, enabled: true },
  { pattern: '4\\s*L(?:ITRE)?', replacement: '4L', rule_type: 'unit', priority: 90, enabled: true },
  { pattern: '2%\\s*MILK', replacement: 'Milk 2%', rule_type: 'standardize', priority: 100, enabled: true }
];

export default function ProductNormalize(): JSX.Element {
  const [input, setInput] = useState<string>('DAIRYLAND 2% MILK 4 LITRE JUG');
  const [result, setResult] = useState<null | { canonical: string; confidence: number; matchedId: string | null }>(null);
  const [candidates] = useState<ProductRow[]>(demoExisting);//, setCandidates

  const handleNormalize = async () => {
    const res = await normalizeProduct(input, candidates, demoRules);
    setResult({ canonical: res.canonical_name, confidence: res.confidence, matchedId: res.product_id });
  };

  return (
    <div className="pn-root">
      <h1 className="pn-title">Product Normalization Demo</h1>

      <div className="pn-row">
        <label className="pn-label" htmlFor="pn-ocr">OCR Text</label>
        <input id="pn-ocr" className="pn-input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Enter OCR text" title="OCR Text" />
        <button className="pn-btn" onClick={handleNormalize}>Normalize</button>
      </div>

      {result && (
        <div className="pn-result">
          <div className="pn-result-row"><strong>Canonical:</strong> {result.canonical}</div>
          <div className="pn-result-row"><strong>Confidence:</strong> {(result.confidence * 100).toFixed(1)}%</div>
          <div className="pn-result-row"><strong>Matched Product ID:</strong> {result.matchedId ?? '— (new)'}</div>
        </div>
      )}

      <section className="pn-section">
        <h2 className="pn-subtitle">Existing Catalog (demo)</h2>
        <ul className="pn-list">
          {candidates.map((c) => (
            <li key={c.id} className="pn-list-item">{c.canonical_name} <span className="pn-muted">({c.id})</span></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
