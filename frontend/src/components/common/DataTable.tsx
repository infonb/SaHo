import type { ReactNode } from 'react';
import { FiInbox } from 'react-icons/fi';
import { EmptyState, Skeleton } from '../ui';

interface Column {
  key: string;
  label: ReactNode;
  width?: string;
  align?: 'left' | 'center' | 'right';
}

interface Props {
  columns: Column[];
  rows: ReactNode[][];
  loading?: boolean;
  onRowClick?: (index: number) => void;
  rowClassName?: string | ((index: number) => string);
  footer?: ReactNode;
  loadingRowCount?: number;
  emptyText?: string;
  emptyAction?: ReactNode;
}

/** Shared table: sticky header, horizontal scroll on small screens, skeleton + empty states. */
export default function DataTable({
  columns,
  rows,
  loading,
  onRowClick,
  rowClassName,
  footer,
  loadingRowCount = 5,
  emptyText = 'No records match your filters.',
  emptyAction,
}: Props) {
  const rowClass = (index: number) => {
    const custom = typeof rowClassName === 'function' ? rowClassName(index) : rowClassName;
    return [onRowClick ? 'isClickable' : '', custom].filter(Boolean).join(' ') || undefined;
  };

  return (
    <div className="ui-tableWrap">
      <div className="ui-tableScroll">
        <table className="ui-table">
          <colgroup>
            {columns.map((column) => (
              <col key={column.key} style={{ width: column.width }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} style={{ textAlign: column.align }}>
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: loadingRowCount }, (_, i) => (
                  <tr key={i}>
                    {columns.map((column) => (
                      <td key={column.key}>
                        <Skeleton height={14} width={column.key === 'actions' ? 40 : '80%'} />
                      </td>
                    ))}
                  </tr>
                ))
              : rows.map((cells, i) => (
                  <tr key={i} className={rowClass(i)} onClick={onRowClick ? () => onRowClick(i) : undefined}>
                    {cells.map((cell, j) => (
                      <td key={j} style={{ textAlign: columns[j]?.align }}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
        {!loading && rows.length === 0 ? (
          <div className="ui-tableEmpty">
            <EmptyState icon={<FiInbox />} text={emptyText} action={emptyAction} />
          </div>
        ) : null}
      </div>
      {footer ? <div className="ui-tableFooter">{footer}</div> : null}
    </div>
  );
}
