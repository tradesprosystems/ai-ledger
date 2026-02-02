import './CategorySelect.css';

interface CategorySelectProps {
  value?: string;
  onChange: (cat: string) => void;
}

export default function CategorySelect({ value, onChange }: CategorySelectProps) {
  return (
    <select className="category-select" aria-label="选择分类" value={value} onChange={e => onChange(e.target.value)}>
      <option value="">选择分类</option>
      <option value="餐饮">餐饮</option>
      <option value="日用品">日用品</option>
      <option value="交通">交通</option>
      <option value="其他">其他</option>
    </select>
  );
}
