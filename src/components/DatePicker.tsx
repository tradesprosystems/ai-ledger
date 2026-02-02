import './DatePicker.css';

interface DatePickerProps {
  value?: string;
  onChange: (date: string) => void;
}

export default function DatePicker({ value, onChange }: DatePickerProps) {
  return (
    <input
      className="date-picker"
      type="date"
      aria-label="选择日期"
      value={value}
      onChange={e => onChange(e.target.value)}
    />
  );
}
