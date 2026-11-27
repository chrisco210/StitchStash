interface CheckLabelProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function CheckLabel({ label, checked, onChange }: CheckLabelProps) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
  );
}
