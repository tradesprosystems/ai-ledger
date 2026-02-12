// src/components/CsvImportModal.tsx
import React, { useState, useRef, ChangeEvent } from 'react';
import { CsvImportService } from '../services/csv-import';
import { ColumnRecognizer } from '../services/column-recognizer';
import type { CsvParseResult, CsvImportProgress, ColumnMapping } from '../types/csv-import';
import './CsvImportModal.css';

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete: (transactions: any[]) => void;
}

const CsvImportModal: React.FC<CsvImportModalProps> = ({ isOpen, onClose, onImportComplete }) => {
  const [file, setFile] = useState<File | null>(null);
  const [parseResult, setParseResult] = useState<CsvParseResult | null>(null);
  const [columnMapping, setColumnMapping] = useState<ColumnMapping>({});
  const [progress, setProgress] = useState<CsvImportProgress | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [step, setStep] = useState<'upload' | 'preview' | 'mapping'>('upload');
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) {
    return null;
  }

  // 辅助函数用于确定按钮状态，避免TS类型错误
  const getStepButtonClass = (stepName: 'upload' | 'preview' | 'mapping'): string => {
    return `step-btn ${step === stepName ? 'active' : 'inactive'}`;
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      if (selectedFile.type === 'text/csv' || selectedFile.name.endsWith('.csv')) {
        setFile(selectedFile);
        setParseResult(null);
        setStep('preview');
      } else {
        alert('Please select a valid CSV file.');
      }
    }
  };

  const handleParse = async () => {
    if (!file) return;

    setIsProcessing(true);
    setValidationErrors([]);

    try {
      const result = await CsvImportService.parseCsv(
        await file.text(),
        (progressUpdate) => {
          setProgress(progressUpdate);
        }
      );

      setParseResult(result);

      // Auto-map columns if we have suggestions
      if (result.detectedConfig && result.transactions.length > 0) {
        const sampleData = {
          headers: Object.keys(result.transactions[0]).map(h => h.toString()),
          rows: result.transactions.slice(0, 5).map(t => Object.values(t))
        };
        
        const suggestedMapping = ColumnRecognizer.suggestColumnMapping(
          {
            headers: Object.keys(result.transactions[0]),
            rows: result.transactions.slice(0, 10).map(t => Object.values(t).map(v => v?.toString() || ''))
          },
          result.detectedConfig as any
        );
        
        setColumnMapping(suggestedMapping);
      }

      // Validate column mapping
      const validation = ColumnRecognizer.validateColumnMapping(result.columnMapping || {});
      if (!validation.isValid) {
        setValidationErrors([`Missing required columns: ${validation.missingColumns.join(', ')}`]);
      }
    } catch (error) {
      console.error('Error parsing CSV:', error);
      setValidationErrors(['Error parsing CSV file']);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleImport = () => {
    if (parseResult) {
      onImportComplete(parseResult.transactions);
      handleClose();
    }
  };

  const handleClose = () => {
    setFile(null);
    setParseResult(null);
    setColumnMapping({});
    setProgress(null);
    setIsProcessing(false);
    setStep('upload');
    setValidationErrors([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onClose();
  };

  const handleColumnChange = (standardCol: keyof ColumnMapping, csvCol: string | undefined) => {
    setColumnMapping(prev => ({
      ...prev,
      [standardCol]: csvCol
    }));
  };

  const getAvailableColumns = (): string[] => {
    if (!parseResult || !parseResult.transactions || parseResult.transactions.length === 0) {
      return [];
    }
    return Object.keys(parseResult.transactions[0]);
  };

  const availableColumns = getAvailableColumns();

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div className="modal-content csv-import-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Import Bank Transactions</h2>
          <button className="close-btn" onClick={handleClose}>×</button>
        </div>

        <div className="modal-body">
          {step === 'upload' && (
            <div className="upload-step">
              <h3>Select CSV File</h3>
              <p>Upload a CSV file exported from your bank to import transactions.</p>
              
              <div className="file-upload-area">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                  className="file-input"
                />
                <div className="file-upload-placeholder" onClick={() => fileInputRef.current?.click()}>
                  <p>Click to select CSV file or drag and drop here</p>
                  <p className="file-format-info">Supports major Canadian and US bank formats</p>
                </div>
              </div>
              
              {validationErrors.length > 0 && (
                <div className="error-message">
                  {validationErrors.map((error, idx) => (
                    <p key={idx}>{error}</p>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 'preview' && (
            <div className="preview-step">
              <div className="step-navigation">
                <button 
                  className={getStepButtonClass('upload')}
                  onClick={() => setStep('upload')}
                >
                  1. Upload
                </button>
                <button 
                  className="step-btn inactive"
                  disabled
                >
                  2. Preview
                </button>
                <button 
                  className="step-btn inactive"
                  disabled={!parseResult}
                >
                  3. Map Columns
                </button>
              </div>

              <h3>Preview Transactions</h3>
              
              {isProcessing ? (
                <div className="processing-indicator">
                  <div className="spinner"></div>
                  <p>{progress?.message || 'Processing CSV file...'}</p>
                  {progress && (
                    <div className="progress-bar">
                      <div 
                        className="progress-fill" 
                        style={{ width: `${progress.progress}%` }}
                      ></div>
                    </div>
                  )}
                </div>
              ) : parseResult ? (
                <>
                  <div className="parse-summary">
                    <p><strong>Detected Bank:</strong> {parseResult.detectedConfig?.name || 'Unknown'}</p>
                    <p><strong>Transactions Found:</strong> {parseResult.transactions.length}</p>
                    {parseResult.warnings.length > 0 && (
                      <p><strong>Warnings:</strong> {parseResult.warnings.length}</p>
                    )}
                    {parseResult.errors.length > 0 && (
                      <p><strong>Errors:</strong> {parseResult.errors.length}</p>
                    )}
                  </div>

                  {parseResult.transactions.length > 0 && (
                    <div className="transactions-preview">
                      <h4>Sample Transactions</h4>
                      <table className="preview-table">
                        <thead>
                          <tr>
                            {Object.keys(parseResult.transactions[0]).map(header => (
                              <th key={header}>{header}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {parseResult.transactions.slice(0, 5).map((transaction, idx) => (
                            <tr key={idx}>
                              {Object.values(transaction).map((value, valIdx) => (
                                <td key={valIdx}>{String(value)}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {validationErrors.length > 0 && (
                    <div className="error-message">
                      {validationErrors.map((error, idx) => (
                        <p key={idx}>{error}</p>
                      ))}
                    </div>
                  )}

                  <div className="modal-actions">
                    <button 
                      className="btn secondary" 
                      onClick={() => setStep('upload')}
                    >
                      Back
                    </button>
                    <button 
                      className="btn primary" 
                      onClick={() => setStep('mapping')}
                      disabled={validationErrors.length > 0}
                    >
                      Map Columns
                    </button>
                  </div>
                </>
              ) : (
                <button 
                  className="btn primary" 
                  onClick={handleParse}
                  disabled={!file}
                >
                  Parse CSV
                </button>
              )}
            </div>
          )}

          {step === 'mapping' && (
            <div className="mapping-step">
              <div className="step-navigation">
                <button 
                  className={getStepButtonClass('upload')}
                  onClick={() => setStep('upload')}
                >
                  1. Upload
                </button>
                <button 
                  className={getStepButtonClass('preview')}
                  onClick={() => setStep('preview')}
                >
                  2. Preview
                </button>
                <button 
                  className={getStepButtonClass('mapping')}
                  disabled
                >
                  3. Map Columns
                </button>
              </div>

              <h3>Map CSV Columns</h3>
              <p>Match your CSV columns to standard transaction fields</p>

              {parseResult && (
                <div className="column-mapping">
                  <div className="mapping-row">
                    <label>Transaction Date:</label>
                    <select 
                      value={columnMapping.date || ''}
                      onChange={(e) => handleColumnChange('date', e.target.value || undefined)}
                    >
                      <option value="">Select column...</option>
                      {availableColumns.map(col => (
                        <option key={`date-${col}`} value={col}>{col}</option>
                      ))}
                    </select>
                  </div>

                  <div className="mapping-row">
                    <label>Description:</label>
                    <select 
                      value={columnMapping.description || ''}
                      onChange={(e) => handleColumnChange('description', e.target.value || undefined)}
                    >
                      <option value="">Select column...</option>
                      {availableColumns.map(col => (
                        <option key={`desc-${col}`} value={col}>{col}</option>
                      ))}
                    </select>
                  </div>

                  <div className="mapping-row">
                    <label>Amount:</label>
                    <select 
                      value={columnMapping.amount || ''}
                      onChange={(e) => handleColumnChange('amount', e.target.value || undefined)}
                    >
                      <option value="">Select column...</option>
                      {availableColumns.map(col => (
                        <option key={`amount-${col}`} value={col}>{col}</option>
                      ))}
                    </select>
                  </div>

                  <div className="mapping-row">
                    <label>Credit Amount (if separate):</label>
                    <select 
                      value={columnMapping.credit || ''}
                      onChange={(e) => handleColumnChange('credit', e.target.value || undefined)}
                    >
                      <option value="">Select column...</option>
                      {availableColumns.map(col => (
                        <option key={`credit-${col}`} value={col}>{col}</option>
                      ))}
                    </select>
                  </div>

                  <div className="mapping-row">
                    <label>Debit Amount (if separate):</label>
                    <select 
                      value={columnMapping.debit || ''}
                      onChange={(e) => handleColumnChange('debit', e.target.value || undefined)}
                    >
                      <option value="">Select column...</option>
                      {availableColumns.map(col => (
                        <option key={`debit-${col}`} value={col}>{col}</option>
                      ))}
                    </select>
                  </div>

                  <div className="mapping-row">
                    <label>Balance:</label>
                    <select 
                      value={columnMapping.balance || ''}
                      onChange={(e) => handleColumnChange('balance', e.target.value || undefined)}
                    >
                      <option value="">Select column...</option>
                      {availableColumns.map(col => (
                        <option key={`balance-${col}`} value={col}>{col}</option>
                      ))}
                    </select>
                  </div>

                  <div className="mapping-row">
                    <label>Reference Number:</label>
                    <select 
                      value={columnMapping.reference_number || ''}
                      onChange={(e) => handleColumnChange('reference_number', e.target.value || undefined)}
                    >
                      <option value="">Select column...</option>
                      {availableColumns.map(col => (
                        <option key={`ref-${col}`} value={col}>{col}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="modal-actions">
                <button 
                  className="btn secondary" 
                  onClick={() => setStep('preview')}
                >
                  Back
                </button>
                <button 
                  className="btn primary" 
                  onClick={handleImport}
                  disabled={!columnMapping.date || !columnMapping.description || !columnMapping.amount}
                >
                  Import Transactions
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CsvImportModal;