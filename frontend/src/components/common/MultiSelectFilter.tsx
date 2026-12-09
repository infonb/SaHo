import { useEffect, useRef } from 'react';

export type FilterOption = { value: string; label: string };

export const csvValues = (value: string) =>
  value
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);

export const toggleCsvValue = (value: string, next: string) => {
  const values = csvValues(value);
  return values.includes(next) ? values.filter((v) => v !== next).join(',') : [...values, next].join(',');
};

export default function MultiSelectFilter({
  filterKey,
  label,
  value,
  options,
  openFilter,
  setOpenFilter,
  onChange,
  disabled = false,
}: {
  filterKey: string;
  label: string;
  value: string;
  options: FilterOption[];
  openFilter: string | null;
  setOpenFilter: (value: string | null) => void;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const filterRef = useRef<HTMLDetailsElement>(null);
  const selected = csvValues(value);
  const selectedLabels = options.filter((option) => selected.includes(option.value)).map((option) => option.label);
  const summary =
    selectedLabels.length === 0
      ? label
      : selectedLabels.length === 1
        ? selectedLabels[0]
        : `${selectedLabels.length} selected`;
  const isOpen = !disabled && openFilter === filterKey;

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (filterRef.current?.contains(event.target as Node)) return;
      setOpenFilter(null);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen, setOpenFilter]);

  return (
    <details
      ref={filterRef}
      className={`ui-select ui-multi${selected.length ? ' hasValue' : ''}${disabled ? ' isDisabled' : ''}`}
      open={isOpen}
    >
      <summary
        className="ui-input ui-selectTrigger"
        aria-disabled={disabled}
        onClick={(event) => {
          event.preventDefault();
          if (disabled) return;
          setOpenFilter(isOpen ? null : filterKey);
        }}
      >
        <span className={selected.length ? '' : 'ui-placeholder'}>{summary}</span>
        <svg viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="ui-selectMenu">
        <div className="ui-multiHead">
          <span>{label}</span>
          {selected.length ? (
            <button type="button" onClick={() => onChange('')}>
              Clear
            </button>
          ) : null}
        </div>
        <div className="ui-multiOptions">
          {options.length ? (
            options.map((option) => (
              <label className="ui-multiOption" key={option.value}>
                <input
                  type="checkbox"
                  checked={selected.includes(option.value)}
                  onChange={() => onChange(toggleCsvValue(value, option.value))}
                />
                <span>{option.label}</span>
              </label>
            ))
          ) : (
            <div className="ui-selectEmpty">No options available</div>
          )}
        </div>
      </div>
    </details>
  );
}
