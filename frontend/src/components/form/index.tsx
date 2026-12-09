/**
 * Shared form kit used by every add / edit form (students, sponsors, events).
 * Styles live in src/styles/theme.css (classes prefixed `ui-`).
 */
import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { FiAlertCircle, FiCheck, FiChevronDown, FiLock, FiX } from 'react-icons/fi';

export type FieldState = 'default' | 'error' | 'success';

export const cleanLabel = (label: string) => label.replace(/\*/g, '').trim();

/* ---------- Shell ---------- */

export function FormShell({
  title,
  subtitle,
  onClose,
  stepper,
  children,
  footer,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  onClose?: () => void;
  stepper?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="ui-formShell">
      <header className="ui-formHeader">
        <div className="ui-pageHeaderText">
          <h1>{title}</h1>
          {subtitle ? <p className="ui-pageSubtitle">{subtitle}</p> : null}
        </div>
        {onClose ? (
          <button type="button" className="ui-iconBtn ui-formClose" onClick={onClose} aria-label="Close">
            <FiX />
          </button>
        ) : null}
      </header>
      {stepper}
      <div className="ui-formBody">{children}</div>
      {footer ? <div className="ui-formFooter">{footer}</div> : null}
    </div>
  );
}

export function Stepper({
  steps,
  activeIndex,
  onStepClick,
  isDisabled,
}: {
  steps: Array<{ key: string; label: string }>;
  activeIndex: number;
  onStepClick?: (index: number) => void;
  isDisabled?: (index: number) => boolean;
}) {
  return (
    <nav className="ui-stepper" aria-label="Form steps">
      <ol>
        {steps.map((step, index) => {
          const state = index < activeIndex ? 'isDone' : index === activeIndex ? 'isCurrent' : '';
          return (
            <li key={step.key} className={state}>
              <button
                type="button"
                onClick={() => onStepClick?.(index)}
                disabled={isDisabled?.(index)}
                aria-current={index === activeIndex ? 'step' : undefined}
              >
                <span className="ui-stepNum">{index < activeIndex ? <FiCheck /> : index + 1}</span>
                <span className="ui-stepText">
                  <small>
                    Step {index + 1} of {steps.length}
                  </small>
                  {step.label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function FormSection({
  title,
  description,
  icon,
  id,
  subsection = false,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  id?: string;
  subsection?: boolean;
  children: ReactNode;
}) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section className={`ui-formSection${subsection ? ' isSub' : ''}`} aria-labelledby={headingId}>
      <header className="ui-formSectionHead">
        {icon ? (
          <span className="ui-formSectionIcon" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        <div>
          <h2 id={headingId}>{title}</h2>
          {description ? <p>{description}</p> : null}
        </div>
      </header>
      {children}
    </section>
  );
}

/* ---------- Fields ---------- */

export function ValidationMessage({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="ui-fieldError" role="alert">
      <FiAlertCircle aria-hidden="true" />
      {message}
    </p>
  );
}

export function FormField({
  inputId,
  label,
  required,
  error,
  lockedTooltip,
  state = 'default',
  className = '',
  children,
}: {
  inputId: string;
  label: string;
  required?: boolean;
  error?: string;
  lockedTooltip?: string;
  state?: FieldState;
  className?: string;
  children: ReactNode;
}) {
  const messageId = `${inputId}-message`;
  const isRequired = required ?? label.includes('*');
  return (
    <div className={`ui-field has-${error ? 'error' : state} ${className}`.trim()} title={lockedTooltip}>
      <label className="ui-label" htmlFor={inputId}>
        {cleanLabel(label)}
        {isRequired ? (
          <span className="ui-required" aria-hidden="true">
            *
          </span>
        ) : null}
        {lockedTooltip ? <FiLock className="ui-labelLock" aria-label={lockedTooltip} /> : null}
      </label>
      {children}
      <ValidationMessage id={messageId} message={error} />
    </div>
  );
}

export const inputClass = (readOnly?: boolean) => (readOnly ? 'ui-input isReadOnly' : 'ui-input');

export type SelectOption = { value: string; label: string };

export const toSelectOptions = (options: Array<string | [string, string]>): SelectOption[] =>
  options.map((option) =>
    Array.isArray(option) ? { value: String(option[0]), label: option[1] } : { value: option, label: option },
  );

/**
 * Positions an open dropdown menu against the viewport (position: fixed) so it is never
 * clipped by a scrolling parent such as a modal body, and flips it upward when there is
 * more room above than below.
 */
function useFloatingMenu(ref: RefObject<HTMLDetailsElement>) {
  useEffect(() => {
    const details = ref.current;
    if (!details) return;

    const place = () => {
      const menu = details.querySelector<HTMLElement>(':scope > .ui-selectMenu');
      const trigger = details.querySelector<HTMLElement>(':scope > summary');
      if (!menu || !trigger) return;
      if (!details.open) {
        menu.removeAttribute('style');
        return;
      }
      const rect = trigger.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom - 12;
      const spaceAbove = rect.top - 12;
      const openUp = spaceBelow < 200 && spaceAbove > spaceBelow;
      const maxHeight = Math.max(120, Math.min(280, openUp ? spaceAbove : spaceBelow));
      Object.assign(menu.style, {
        position: 'fixed',
        left: `${rect.left}px`,
        right: 'auto',
        width: `${rect.width}px`,
        top: openUp ? 'auto' : `${rect.bottom + 4}px`,
        bottom: openUp ? `${window.innerHeight - rect.top + 4}px` : 'auto',
        maxHeight: `${maxHeight}px`,
        zIndex: '1100',
      });
    };

    const onScroll = (event: Event) => {
      if (!details.open) return;
      // Scrolling inside the menu itself must not move it.
      if (event.target instanceof Node && details.querySelector('.ui-selectMenu')?.contains(event.target)) return;
      place();
    };

    details.addEventListener('toggle', place);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', place);
    return () => {
      details.removeEventListener('toggle', place);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', place);
    };
  }, [ref]);
}

/** Accessible custom dropdown that matches the rest of the form controls. */
export function SelectMenu({
  inputId,
  dataField,
  value,
  options,
  onChange,
  onBlur,
  placeholder = 'Select',
  disabled = false,
  invalid = false,
  describedBy,
  ariaLabel,
}: {
  inputId: string;
  dataField?: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useFloatingMenu(ref);
  const selected = options.find((option) => String(option.value) === String(value));

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (ref.current?.open && !ref.current.contains(event.target as Node)) {
        ref.current.removeAttribute('open');
        onBlur?.();
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') ref.current?.removeAttribute('open');
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [onBlur]);

  return (
    <details ref={ref} className={`ui-select${disabled ? ' isDisabled' : ''}${invalid ? ' isInvalid' : ''}`}>
      <summary
        id={inputId}
        data-field={dataField}
        className="ui-input ui-selectTrigger"
        aria-label={ariaLabel}
        aria-disabled={disabled || undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-haspopup="listbox"
        onClick={(event) => {
          event.preventDefault();
          if (disabled) return;
          const willOpen = !ref.current?.open;
          document.querySelectorAll<HTMLDetailsElement>('.ui-select[open]').forEach((other) => {
            if (other !== ref.current) other.removeAttribute('open');
          });
          if (willOpen) ref.current?.setAttribute('open', '');
          else ref.current?.removeAttribute('open');
        }}
      >
        <span className={selected ? '' : 'ui-placeholder'}>{selected?.label ?? placeholder}</span>
        <FiChevronDown aria-hidden="true" />
      </summary>
      <div className="ui-selectMenu" role="listbox">
        {options.length ? (
          options.map((option) => {
            const isSelected = String(value) === String(option.value);
            return (
              <button
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`ui-selectOption${isSelected ? ' isSelected' : ''}`}
                key={option.value}
                onClick={() => {
                  onChange(option.value);
                  onBlur?.();
                  ref.current?.removeAttribute('open');
                }}
              >
                <span>{option.label}</span>
                {isSelected ? <FiCheck aria-hidden="true" /> : null}
              </button>
            );
          })
        ) : (
          <div className="ui-selectEmpty">No options available</div>
        )}
      </div>
    </details>
  );
}

/** Multi-choice dropdown with checkboxes, styled like SelectMenu. */
export function MultiSelectMenu({
  inputId,
  dataField,
  values,
  options,
  onChange,
  onBlur,
  placeholder = 'Select',
  disabled = false,
  invalid = false,
  describedBy,
  ariaLabel,
}: {
  inputId: string;
  dataField?: string;
  values: string[];
  options: SelectOption[];
  onChange: (values: string[]) => void;
  onBlur?: () => void;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useFloatingMenu(ref);
  const selectedLabels = values.map((value) => options.find((option) => option.value === value)?.label ?? value);
  const summary =
    selectedLabels.length === 0
      ? placeholder
      : selectedLabels.length <= 2
        ? selectedLabels.join(', ')
        : `${selectedLabels.length} selected`;

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (ref.current?.open && !ref.current.contains(event.target as Node)) {
        ref.current.removeAttribute('open');
        onBlur?.();
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') ref.current?.removeAttribute('open');
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [onBlur]);

  const toggle = (value: string) =>
    onChange(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);

  return (
    <details ref={ref} className={`ui-select${disabled ? ' isDisabled' : ''}${invalid ? ' isInvalid' : ''}`}>
      <summary
        id={inputId}
        data-field={dataField}
        className="ui-input ui-selectTrigger"
        aria-label={ariaLabel}
        aria-disabled={disabled || undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-haspopup="listbox"
        onClick={(event) => {
          event.preventDefault();
          if (disabled) return;
          const willOpen = !ref.current?.open;
          document.querySelectorAll<HTMLDetailsElement>('.ui-select[open]').forEach((other) => {
            if (other !== ref.current) other.removeAttribute('open');
          });
          if (willOpen) ref.current?.setAttribute('open', '');
          else ref.current?.removeAttribute('open');
        }}
      >
        <span className={values.length ? '' : 'ui-placeholder'}>{summary}</span>
        <FiChevronDown aria-hidden="true" />
      </summary>
      <div className="ui-selectMenu" role="listbox" aria-multiselectable="true">
        {options.length ? (
          <>
            <div className="ui-multiHead">
              <span>{values.length ? `${values.length} selected` : 'Choose any'}</span>
              {values.length ? (
                <button type="button" onClick={() => onChange([])}>
                  Clear
                </button>
              ) : null}
            </div>
            <div className="ui-multiOptions">
              {options.map((option) => (
                <label className="ui-multiOption" key={option.value}>
                  <input
                    type="checkbox"
                    checked={values.includes(option.value)}
                    onChange={() => toggle(option.value)}
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
          </>
        ) : (
          <div className="ui-selectEmpty">No options available</div>
        )}
      </div>
    </details>
  );
}
