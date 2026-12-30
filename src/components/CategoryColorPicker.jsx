import React from "react";
import { categoryPalette } from "../../shared/category-colors";
export default function CategoryColorPicker({
  value,
  onChange,
  disabled,
  label = "Couleur de la catégorie",
}) {
  return (
    <div className="category-color-picker">
      <label>
        {label}
        <span className="category-custom-color">
          <input
            type="color"
            aria-label={label}
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
          />
          <small>{value.toUpperCase()}</small>
        </span>
      </label>
      <div
        className="category-color-presets"
        role="group"
        aria-label="Couleurs proposées"
      >
        {categoryPalette.map(([name, color]) => (
          <button
            type="button"
            key={color}
            title={name}
            aria-label={name}
            aria-pressed={value.toLowerCase() === color}
            disabled={disabled}
            style={{ "--swatch": color }}
            onClick={() => onChange(color)}
          />
        ))}
      </div>
    </div>
  );
}
