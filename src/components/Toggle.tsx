interface ToggleProps {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
}

export function Toggle({ id, checked, onChange, label, description }: ToggleProps) {
  return (
    <div className="toggle-row">
      <div>
        <label className="toggle-label" htmlFor={id}>
          {label}
        </label>
        {description ? <p className="toggle-desc">{description}</p> : null}
      </div>
      <label className="toggle-switch">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span className="toggle-track" aria-hidden />
      </label>
    </div>
  );
}
