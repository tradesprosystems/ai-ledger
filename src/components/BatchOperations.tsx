// src/components/BatchOperations.tsx
import React, { useState } from 'react';
import { useReceiptStore } from '../stores/receiptStore-enhanced';

interface BatchOperationsProps {
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
}

const BatchOperations: React.FC<BatchOperationsProps> = ({ selectedIds, onSelectionChange }) => {
  const { updateItemName, updateItemAmount } = useReceiptStore();
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAmount, setNewAmount] = useState<number>(0);

  const handleRenameSelected = () => {
    if (newName.trim()) {
      selectedIds.forEach(id => {
        updateItemName(id, newName.trim());
      });
      setNewName('');
      setShowRenameModal(false);
    }
  };

  const handleUpdateAmount = () => {
    if (newAmount > 0) {
      selectedIds.forEach(id => {
        updateItemAmount(id, newAmount);
      });
      setNewAmount(0);
      setShowRenameModal(false);
    }
  };

  return (
    <div className="batch-operations">
      <div className="batch-controls">
        <button 
          className="btn btn-secondary" 
          onClick={() => onSelectionChange([])}
          disabled={selectedIds.length === 0}
        >
          取消选择
        </button>
        
        <button 
          className="btn btn-primary" 
          onClick={() => setShowRenameModal(true)}
          disabled={selectedIds.length === 0}
        >
          批量重命名
        </button>
        
        <button 
          className="btn btn-primary" 
          onClick={() => {
            setNewAmount(0);
            setShowRenameModal(true);
          }}
          disabled={selectedIds.length === 0}
        >
          批量修改金额
        </button>
        
        <button 
          className="btn btn-danger" 
          onClick={() => {
            // 确认删除对话框
            if (window.confirm(`确定要删除选中的 ${selectedIds.length} 个项目吗？`)) {
              onSelectionChange([]);
            }
          }}
          disabled={selectedIds.length === 0}
        >
          批量删除
        </button>
      </div>

      {/* 重命名模态框 */}
      {showRenameModal && (
        <div className="modal-overlay" onClick={() => setShowRenameModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>批量操作</h3>
            
            <div className="modal-form">
              <label>新名称:</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="输入新名称"
              />
              
              <label>新金额:</label>
              <input
                type="number"
                value={newAmount || ''}
                onChange={(e) => setNewAmount(parseFloat(e.target.value) || 0)}
                placeholder="输入新金额"
                min="0"
                step="0.01"
              />
              
              <div className="modal-buttons">
                <button 
                  className="btn btn-primary" 
                  onClick={newName ? handleRenameSelected : handleUpdateAmount}
                  disabled={!newName && newAmount <= 0}
                >
                  确认
                </button>
                <button 
                  className="btn btn-secondary" 
                  onClick={() => {
                    setShowRenameModal(false);
                    setNewName('');
                    setNewAmount(0);
                  }}
                >
                  取消
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BatchOperations;