import { useEffect, useRef } from 'react';
import { FiCheck, FiChevronDown } from 'react-icons/fi';

export interface SponsorSelectOption {
  value: string;
  label: string;
}

interface SponsorSelectFilterProps {
  filterKey: string;
  label: string;
  value: string;
  options: SponsorSelectOption[];
  openFilter: string | null;
  setOpenFilter: (value: string | null) => void;
  onChange: (value: string) => void;
}

export default function SponsorSelectFilter({
  filterKey,
  label,
  value,
  options,
  openFilter,
  setOpenFilter,
  onChange,
}: SponsorSelectFilterProps) {
  const isOpen = openFilter === filterKey;
  const filterRef = useRef<HTMLDetailsElement>(null);
  const summary = options.find((option) => option.value === value)?.label ?? label;

  useEffect(() => {
    if (!isOpen) return;

    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!filterRef.current?.contains(event.target as Node)) {
        setOpenFilter(null);
      }
    };

    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, [isOpen, setOpenFilter]);

  return (
    <details ref={filterRef} className={`ui-select ui-multi${value ? ' hasValue' : ''}`} open={isOpen}>
      <summary
        className="ui-input ui-selectTrigger"
        onClick={(event) => {
          event.preventDefault();
          setOpenFilter(isOpen ? null : filterKey);
        }}
      >
        <span className={value ? '' : 'ui-placeholder'}>{summary}</span>
        <FiChevronDown aria-hidden="true" />
      </summary>
      <div className="ui-selectMenu" role="listbox">
        <div>
          {options.map((option) => (
            <button
              type="button"
              className={`ui-selectOption${value === option.value ? ' isSelected' : ''}`}
              role="option"
              aria-selected={value === option.value}
              key={option.value}
              onClick={() => {
                onChange(option.value);
                setOpenFilter(null);
              }}
            >
              <span>{option.label}</span>
              {value === option.value ? <FiCheck aria-hidden="true" /> : null}
            </button>
          ))}
        </div>
      </div>
    </details>
  );
}
