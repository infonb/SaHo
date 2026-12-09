/**
 * Shared form kit used by every add / edit form (students, sponsors, events).
 * Styles live in src/styles/theme.css (classes prefixed `ui-`).
 */
import { useEffect, useRef, type ReactNode } from 'react';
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
  hint,
  lockedTooltip,
  state = 'default',
  className = '',
  children,
}: {
  inputId: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: ReactNode;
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
      {error ? (
        <ValidationMessage id={messageId} message={error} />
      ) : hint ? (
        <p id={messageId} className="ui-fieldHint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const inputClass = (readOnly?: boolean) => (readOnly ? 'ui-input isReadOnly' : 'ui-input');

export type SelectOption = { value: string; label: string };

export const toSelectOptions = (options: Array<string | [string, string]>): SelectOption[] =>
  options.map((option) =>
    Array.isArray(option) ? { value: String(option[0]), label: option[1] } : { value: option, label: option },
  );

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
