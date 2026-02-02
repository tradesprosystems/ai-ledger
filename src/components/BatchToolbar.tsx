import './BatchToolbar.css';

interface BatchToolbarProps {
  onSelectAll?: () => void;
  onDelete?: () => void;
  onDateChange?: (date: string) => void;
  onCategoryChange?: (cat: string) => void;
}

export default function BatchToolbar({ onSelectAll, onDelete, onDateChange, onCategoryChange }: BatchToolbarProps) {
  return (
    <div className="batch-toolbar">
      <button onClick={onSelectAll}>全选</button>
      <button onClick={onDelete}>删除所选</button>
      <input type="date" aria-label="批量更新日期" onChange={e => onDateChange?.(e.target.value)} />
      <select aria-label="批量分类" onChange={e => onCategoryChange?.(e.target.value)}>
        <option value="">批量分类</option>
        <option value="餐饮">餐饮</option>
        <option value="日用品">日用品</option>
        <option value="交通">交通</option>
        <option value="其他">其他</option>
      </select>
    </div>
  );
}
