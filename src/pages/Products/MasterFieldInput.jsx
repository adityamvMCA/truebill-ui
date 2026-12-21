import { useEffect, useMemo, useState } from "react";
import { ChevronDown, List, Plus } from "lucide-react";

import "./master-field-input.css";

const CUSTOM_OPTION_VALUE = "__ENTER_NEW_MASTER_VALUE__";

/**
 * Renders a dropdown backed by master records with an inline "+ Enter new"
 * mode so users can type missing Category, Brand, Unit, HSN/SAC Code, or GST
 * Rate values directly during product creation/editing.
 */
export default function MasterFieldInput({
  label,
  name,
  value = "",
  options = [],
  onChange,
  required = false,
  disabled = false,
  placeholder = "",
  inputType = "text",
  min,
  max,
  step,
  maxLength,
  uppercase = false,
  hint = "New value will be saved to masters automatically.",
}) {
  const stringValue = value == null ? "" : String(value);

  const normalizedOptions = useMemo(
    () =>
      options.map((option) =>
        typeof option === "string"
          ? { value: option, label: option }
          : option,
      ),
    [options],
  );

  const optionValues = useMemo(
    () => new Set(normalizedOptions.map((item) => String(item.value))),
    [normalizedOptions],
  );

  const hasNonEmptyOptions = useMemo(
    () => normalizedOptions.some((item) => String(item.value ?? "") !== ""),
    [normalizedOptions],
  );

  const [isCustomMode, setIsCustomMode] = useState(
    () => stringValue !== "" && !optionValues.has(stringValue),
  );

  useEffect(() => {
    if (stringValue !== "" && !optionValues.has(stringValue)) {
      setIsCustomMode(true);
    }
  }, [stringValue, optionValues]);

  const handleToggleMode = () => {
    if (disabled) {
      return;
    }

    if (isCustomMode) {
      if (stringValue !== "" && !optionValues.has(stringValue)) {
        const firstEmpty = normalizedOptions.find((item) => item.value === "");
        onChange(firstEmpty ? "" : (normalizedOptions[0]?.value ?? ""));
      }
      setIsCustomMode(false);
      return;
    }

    onChange("");
    setIsCustomMode(true);
  };

  const handleSelectChange = (event) => {
    const selected = event.target.value;

    if (selected === CUSTOM_OPTION_VALUE) {
      onChange("");
      setIsCustomMode(true);
      return;
    }

    onChange(selected);
  };

  const handleInputChange = (event) => {
    const raw = event.target.value;
    onChange(uppercase ? raw.toUpperCase() : raw);
  };

  const customPlaceholder =
    placeholder ||
    (inputType === "number"
      ? "Enter value (e.g. 18)"
      : `Enter new ${String(label || "value").toLowerCase()}`);

  return (
    <div className="form-field">
      <div className="master-field-header">
        {label && (
          <label htmlFor={name} className="form-label">
            {label}
            {required && <span className="form-required">*</span>}
          </label>
        )}

        <button
          type="button"
          className="master-field-toggle"
          onClick={handleToggleMode}
          disabled={disabled}
        >
          {isCustomMode ? (
            <>
              <List size={12} />
              <span>{hasNonEmptyOptions ? "Choose Existing" : "Back"}</span>
            </>
          ) : (
            <>
              <Plus size={12} />
              <span>Enter New</span>
            </>
          )}
        </button>
      </div>

      {isCustomMode ? (
        <>
          <div className="form-input-wrapper">
            <input
              id={name}
              name={name}
              type={inputType}
              value={stringValue}
              onChange={handleInputChange}
              placeholder={customPlaceholder}
              disabled={disabled}
              min={min}
              max={max}
              step={step}
              maxLength={maxLength}
              autoComplete="off"
              className="form-input"
            />
          </div>
          {hint && <span className="master-field-hint">{hint}</span>}
        </>
      ) : (
        <div className="form-select-wrapper">
          <select
            id={name}
            name={name}
            value={stringValue}
            onChange={handleSelectChange}
            disabled={disabled}
            className="form-select"
          >
            {normalizedOptions.map((item) => (
              <option
                key={String(item.value)}
                value={item.value}
                disabled={item.disabled}
              >
                {item.label}
              </option>
            ))}
            <option value={CUSTOM_OPTION_VALUE}>
              + Enter new {String(label || "value").toLowerCase()}...
            </option>
          </select>

          <ChevronDown className="form-select-arrow" size={15} />
        </div>
      )}
    </div>
  );
}
