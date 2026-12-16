/**
 * SaHo shared UI kit.
 * Every page builds from these pieces so the whole app shares one look.
 * Styles live in src/styles/theme.css (classes prefixed `ui-`).
 */
import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { FiAlertCircle, FiCheckCircle, FiChevronRight, FiInfo, FiSearch, FiSliders, FiX } from 'react-icons/fi';

/* ---------- Layout ---------- */

export function Page({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`ui-page ${className}`.trim()}>{children}</div>;
}

export function PageHeader({
  title,
  subtitle,
  eyebrow,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="ui-pageHeader">
      <div className="ui-pageHeaderText">
        {eyebrow ? <p className="ui-eyebrow">{eyebrow}</p> : null}
        <h1>{title}</h1>
        {subtitle ? <p className="ui-pageSubtitle">{subtitle}</p> : null}
      </div>
      {actions ? <div className="ui-pageActions">{actions}</div> : null}
    </header>
  );
}

export function Card({
  title,
  subtitle,
  actions,
  children,
  className = '',
  bodyClassName = '',
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={`ui-card ${className}`.trim()}>
      {title || actions ? (
        <header className="ui-cardHead">
          <div className="ui-cardTitle">
            {title ? <h2>{title}</h2> : null}
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          {actions ? <div className="ui-cardActions">{actions}</div> : null}
        </header>
      ) : null}
      <div className={`ui-cardBody ${bodyClassName}`.trim()}>{children}</div>
    </section>
  );
}

/* ---------- Stat cards ---------- */

export function StatGrid({
  children,
  label = 'Summary',
  compact = false,
}: {
  children: ReactNode;
  label?: string;
  /** On phones, shrink the tiles to small number cards so the list below stays near the top. */
  compact?: boolean;
}) {
  return (
    <section className={`ui-statGrid${compact ? ' isCompactOnPhone' : ''}`} aria-label={label}>
      {children}
    </section>
  );
}

export function StatCard({
  icon,
  label,
  value,
  note,
  loading = false,
  unavailable = false,
  onClick,
  actionLabel,
  active = false,
  tone = 'brand',
}: {
  icon?: ReactNode;
  tone?: 'brand' | 'earth';
  label: string;
  value: ReactNode;
  note?: ReactNode;
  loading?: boolean;
  unavailable?: boolean;
  onClick?: () => void;
  actionLabel?: string;
  active?: boolean;
}) {
  const body = (
    <>
      <div className="ui-statTop">
        {icon ? (
          <span className={`ui-statIcon is-${tone}`} aria-hidden="true">
            {icon}
          </span>
        ) : null}
        <span className="ui-statLabel">{label}</span>
        {onClick ? <FiChevronRight className="ui-statArrow" aria-hidden="true" /> : null}
      </div>
      <div className="ui-statValue">
        {loading ? <Skeleton width={64} height={30} /> : unavailable ? <span className="ui-muted">—</span> : value}
      </div>
      {note !== undefined ? (
        <div className="ui-statNote">
          {loading ? <Skeleton width="70%" height={12} /> : unavailable ? 'Not available right now' : note}
        </div>
      ) : null}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={`ui-stat isLink${active ? ' isActive' : ''}`}
        onClick={onClick}
        aria-label={actionLabel}
        aria-pressed={active || undefined}
      >
        {body}
      </button>
    );
  }
  return <div className="ui-stat">{body}</div>;
}

/* ---------- Controls ---------- */

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: Array<{ value: T; label: ReactNode; icon?: ReactNode }>;
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div className="ui-segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          className={option.value === value ? 'isActive' : ''}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  onSubmit,
  placeholder = 'Search',
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  label?: string;
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      onSubmit?.();
    }
  };
  return (
    <div className="ui-search">
      <FiSearch className="ui-searchIcon" aria-hidden="true" />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
      />
      {value ? (
        <button type="button" className="ui-searchClear" onClick={() => onChange('')} aria-label="Clear search">
          <FiX />
        </button>
      ) : null}
    </div>
  );
}

/**
 * Search + filter fields + Clear / Apply. On small screens the filter
 * fields fold away behind a "Filters" toggle so the list stays in view.
 */
export function FilterPanel({
  search,
  children,
  onApply,
  onClear,
  activeCount = 0,
}: {
  search?: ReactNode;
  children?: ReactNode;
  onApply: () => void;
  onClear: () => void;
  activeCount?: number;
}) {
  const [open, setOpen] = useState(false);
  const actions = (
    <div className="ui-filterActions">
      {activeCount ? (
        <span className="ui-filterCount">
          {activeCount} filter{activeCount > 1 ? 's' : ''} on
        </span>
      ) : null}
      <button type="button" className="ui-btn ui-btn--ghost" onClick={onClear}>
        Clear all
      </button>
      <button type="button" className="ui-btn ui-btn--primary" onClick={onApply}>
        Apply filters
      </button>
    </div>
  );
  return (
    <section className={`ui-filterPanel${open ? ' isOpen' : ''}`} aria-label="Filters">
      <div className="ui-filterTop">
        {search ? <div className="ui-filterSearch">{search}</div> : null}
        {children ? (
          <button
            type="button"
            className="ui-btn ui-btn--secondary ui-filterToggle"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
          >
            <FiSliders /> Filters
            {activeCount ? <span className="ui-countBadge">{activeCount}</span> : null}
          </button>
        ) : null}
        {actions}
      </div>
      {children ? <div className="ui-filterFields">{children}</div> : null}
    </section>
  );
}

/* ---------- Feedback ---------- */

export function Skeleton({ width = '100%', height = 14 }: { width?: number | string; height?: number | string }) {
  return <span className="ui-skeleton" style={{ width, height }} aria-hidden="true" />;
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon?: ReactNode;
  title?: string;
  text?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="ui-empty">
      {icon ? (
        <span className="ui-emptyIcon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      {title ? <p className="ui-emptyTitle">{title}</p> : null}
      {text ? <p className="ui-emptyText">{text}</p> : null}
      {action}
    </div>
  );
}

export function Alert({
  tone = 'error',
  children,
  action,
}: {
  tone?: 'error' | 'success' | 'info';
  children: ReactNode;
  action?: ReactNode;
}) {
  const Icon = tone === 'success' ? FiCheckCircle : tone === 'info' ? FiInfo : FiAlertCircle;
  return (
    <div className={`ui-alert ui-alert--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon aria-hidden="true" />
      <span>{children}</span>
      {action}
    </div>
  );
}

export type Tone = 'gray' | 'green' | 'blue' | 'amber' | 'red' | 'purple' | 'pink';

export function Tag({ tone = 'gray', children, dot = false }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={`ui-tag ui-tag--${tone}`}>
      {dot ? <i aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

export function IconButton({
  label,
  onClick,
  tone = 'default',
  children,
  disabled,
}: {
  label: string;
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  tone?: 'default' | 'danger';
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={`ui-iconBtn${tone === 'danger' ? ' isDanger' : ''}`}
      onClick={onClick}
      aria-label={label}
      title={label}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

export function RecordsHeader({
  title,
  count,
  busy,
  actions,
}: {
  title: string;
  count?: number;
  busy?: boolean;
  actions?: ReactNode;
}) {
  return (
    <header className="ui-recordsHead">
      <div className="ui-recordsTitle">
        <h2>{title}</h2>
        {count !== undefined ? (
          <span className="ui-countPill">{new Intl.NumberFormat('en-IN').format(count)}</span>
        ) : null}
        {busy ? <span className="ui-busy">Updating…</span> : null}
      </div>
      {actions ? <div className="ui-cardActions">{actions}</div> : null}
    </header>
  );
}

/* ---------- Table helpers ---------- */

export type SortDirection = 'ASC' | 'DESC' | null;

export function SortHeader({
  label,
  active,
  direction,
  onSort,
}: {
  label: string;
  active: boolean;
  direction: SortDirection;
  onSort: () => void;
}) {
  const state = active && direction ? direction : null;
  return (
    <button
      type="button"
      className={`ui-sortBtn${state ? ' isSorted' : ''}`}
      onClick={onSort}
      aria-label={`Sort by ${label}${state ? `, currently ${state === 'ASC' ? 'ascending' : 'descending'}` : ''}`}
    >
      {label}
      <svg viewBox="0 0 10 14" aria-hidden="true">
        <path d="M5 1 9 5H1z" fill="currentColor" opacity={state === 'DESC' ? 0.3 : 1} />
        <path d="M5 13 1 9h8z" fill="currentColor" opacity={state === 'ASC' ? 0.3 : 1} />
      </svg>
    </button>
  );
}

export function CellMain({
  avatar,
  title,
  sub,
  onTitleClick,
  plain = false,
}: {
  avatar?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  onTitleClick?: () => void;
  /** Secondary columns: regular weight, so only the record's name stands out. */
  plain?: boolean;
}) {
  return (
    <div className={`ui-cellMain${plain ? ' isPlain' : ''}`}>
      {avatar}
      <div className="ui-cellText">
        {onTitleClick ? (
          <button
            type="button"
            className="ui-cellTitle"
            onClick={(event) => {
              event.stopPropagation();
              onTitleClick();
            }}
          >
            {title}
          </button>
        ) : (
          <span className="ui-cellTitle">{title}</span>
        )}
        {sub ? <span className="ui-cellSub">{sub}</span> : null}
      </div>
    </div>
  );
}
