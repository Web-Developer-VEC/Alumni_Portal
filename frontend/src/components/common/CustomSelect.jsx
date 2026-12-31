import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Check } from "lucide-react";
import styles from "./CustomSelect.module.css";

function parseOptions(children, optionsProp) {
  if (Array.isArray(optionsProp) && optionsProp.length > 0) {
    return optionsProp.map((o) =>
      typeof o === "string" ? { value: o, label: o } : o
    );
  }
  const parsed = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === "option") {
      const val = child.props.value !== undefined ? String(child.props.value) : String(child.props.children ?? "");
      const label =
        typeof child.props.children === "string" || typeof child.props.children === "number"
          ? String(child.props.children)
          : val;
      parsed.push({
        value: val,
        label,
        disabled: Boolean(child.props.disabled),
      });
    } else if (child.type === "optgroup" && child.props.children) {
      React.Children.forEach(child.props.children, (sub) => {
        if (!React.isValidElement(sub) || sub.type !== "option") return;
        const val = sub.props.value !== undefined ? String(sub.props.value) : String(sub.props.children ?? "");
        const label =
          typeof sub.props.children === "string" || typeof sub.props.children === "number"
            ? String(sub.props.children)
            : val;
        parsed.push({
          value: val,
          label,
          disabled: Boolean(sub.props.disabled),
        });
      });
    }
  });
  return parsed;
}

export default function CustomSelect({
  value,
  onChange,
  options: optionsProp,
  children,
  placeholder = "Select...",
  className = "",
  disabled = false,
  name,
  id,
  "aria-label": ariaLabel,
  style,
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  const options = useMemo(() => parseOptions(children, optionsProp), [children, optionsProp]);
  const stringVal = value !== undefined && value !== null ? String(value) : "";
  const selected = options.find((o) => String(o.value) === stringVal);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const handleSelect = (opt) => {
    if (opt.disabled) return;
    setOpen(false);
    if (onChange) {
      onChange({ target: { value: opt.value, name } });
    }
  };

  return (
    <div ref={wrapRef} className={styles.wrap} style={style}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        className={`${styles.trigger} ${open ? styles.triggerOpen : ""} ${className}`}
        onClick={() => !disabled && setOpen((o) => !o)}
      >
        <span className={selected ? styles.valueText : styles.placeholder}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          size={15}
          className={`${styles.chevron} ${open ? styles.chevronOpen : ""}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className={styles.menu} role="listbox" aria-label={ariaLabel}>
          {options.map((opt) => {
            const isSelected = String(opt.value) === stringVal;
            return (
              <button
                key={`${opt.value}-${opt.label}`}
                type="button"
                role="option"
                aria-selected={isSelected}
                disabled={opt.disabled}
                className={`${styles.option} ${isSelected ? styles.optionSelected : ""}`}
                onClick={() => handleSelect(opt)}
              >
                <span className={styles.optionLabel}>{opt.label}</span>
                {isSelected && <Check size={14} className={styles.checkIcon} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
