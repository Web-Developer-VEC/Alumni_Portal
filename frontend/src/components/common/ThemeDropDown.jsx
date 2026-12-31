import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronUp, ChevronDown } from "lucide-react";

const ThemeDropdown = ({
  icon: Icon,
  value,
  options = [],
  onChange,
  placeholder = "Select",
  loading = false,
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const menuRef = useRef(null);
  const [position, setPosition] = useState(null);

  const selectedOption = options.find(
    (option) => option === value
  );

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target) &&
        !menuRef.current?.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const updatePosition = () => {
      const rect = dropdownRef.current?.getBoundingClientRect();
      if (!rect) return;
      const below = window.innerHeight - rect.bottom - 12;
      const above = rect.top - 12;
      const openAbove = below < 240 && above > below;
      const height = Math.max(60, Math.min(240, openAbove ? above : below));
      setPosition({
        position: "fixed", left: Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8)),
        width: Math.min(rect.width, window.innerWidth - 16),
        ...(openAbove ? { bottom: window.innerHeight - rect.top + 8 } : { top: rect.bottom + 8 }),
        maxHeight: height, zIndex: 10000,
      });
    };
    const onKey = e => { if (e.key === "Escape") setIsOpen(false); };
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen]);

  const handleSelect = (option) => {
    onChange(option);
    setIsOpen(false);
  };

  const handleToggle = () => {
    if (disabled || loading) return;

    setIsOpen((prev) => !prev);
  };

  return (
    <div
      ref={dropdownRef}
      className="relative w-full"
    >
      {/* Main Button */}
      <button
        type="button"
        disabled={disabled || loading}
        onClick={handleToggle}
        style={{
          paddingLeft: "16px",
          paddingRight: "16px",
          paddingTop: "12px",
          paddingBottom: "12px",
        }}
        className={`
    group
    flex
    w-full
    items-center
    gap-3
    rounded-xl
    border
    bg-white
    text-left
    transition-all
    duration-200
    focus:outline-none

    ${isOpen
            ? "border-[#fdcc03] shadow-[0_0_0_3px_rgba(253,204,3,0.15)]"
            : "border-black/15 hover:border-black/30"
          }

    ${disabled || loading
            ? "cursor-not-allowed opacity-60"
            : "cursor-pointer"
          }
  `}
      >
        {/* Left Icon */}
        {Icon && (
          <Icon
            size={18}
            strokeWidth={2}
            className={`
              shrink-0
              transition-colors
              duration-200
              ${isOpen
                ? "text-black"
                : "text-black/60 group-hover:text-black"
              }
            `}
          />
        )}

        {/* Selected Text */}
        <span
          className={`
            flex-1
            truncate
            text-[15px]
            font-medium
            ${selectedOption
              ? "text-black"
              : "text-black/45"
            }
          `}
        >
          {loading
            ? "Loading..."
            : selectedOption || placeholder}
        </span>

        {/* Arrow */}
        <span
          className={`
            flex
            shrink-0
            items-center
            justify-center
            transition-all
            duration-200
            ${isOpen
              ? "rotate-0 text-black"
              : "text-black/50 group-hover:text-black"
            }
          `}
        >
          {isOpen ? (
            <ChevronUp
              size={18}
              strokeWidth={2}
            />
          ) : (
            <ChevronDown
              size={18}
              strokeWidth={2}
            />
          )}
        </span>
      </button>

      {/* Dropdown Options */}
      {isOpen && !disabled && !loading && position && createPortal(
        <div
          ref={menuRef}
          style={position}
          className="
            overflow-hidden
            rounded-xl
            border
            border-black/10
            bg-white
            p-1.5
            shadow-[0_10px_30px_rgba(0,0,0,0.12)]
            animate-[dropdownIn_0.15s_ease-out]
          "
        >
          {options.length === 0 ? (
            <div
              className="
                px-5
                py-3
                text-sm
                font-medium
                text-black/40
              "
            >
              No options available
            </div>
          ) : (
            <div className="overflow-y-auto" style={{ maxHeight: Math.max(40, position.maxHeight - 14) }}>
              {options.map((option) => {
                const isSelected = option === value;

                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleSelect(option)}
                    style={{
                      paddingLeft: "20px",
                      paddingRight: "20px",
                      paddingTop: "12px",
                      paddingBottom: "12px",
                    }}
                    className={`
                    mb-0.5
                    flex
                    w-full
                    items-center
                    rounded-lg
                    text-left
                    text-[15px]
                    transition-all
                    duration-150
                    last:mb-0

                    ${isSelected
                        ? `
                                bg-[#fdcc03]
                                font-semibold
                                text-black
                            `
                        : `
                                bg-white
                                font-medium
                                text-black
                                hover:bg-[#fff8d6]
                            `
                      }
                `}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          )}
        </div>, document.body
      )}
    </div>
  );
};

export default ThemeDropdown;
