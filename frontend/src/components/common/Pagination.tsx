import { FiChevronLeft, FiChevronRight, FiChevronsLeft, FiChevronsRight } from 'react-icons/fi';

interface Props {
  total: number;
  page: number;
  pageSize: number;
  onChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
}

const PAGE_SIZES = [5, 10, 25, 50, 100];
const fmt = (n: number) => new Intl.NumberFormat('en-IN').format(n);

export default function Pagination({ total, page, pageSize, onChange, onPageSizeChange }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const start = total ? (page - 1) * pageSize + 1 : 0;
  const end = Math.min(total, page * pageSize);
  const first = Math.min(Math.max(page - 2, 1), Math.max(pages - 4, 1));
  const visible = Array.from({ length: Math.min(5, pages) }, (_, i) => first + i);
  const goTo = (next: number) => onChange(Math.min(Math.max(next, 1), pages));

  return (
    <nav className="ui-pagination" aria-label="Pagination">
      <span>
        Showing{' '}
        <b>
          {fmt(start)}–{fmt(end)}
        </b>{' '}
        of <b>{fmt(total)}</b>
      </span>
      <div className="ui-pageControls">
        <button
          className="ui-pageBtn"
          type="button"
          onClick={() => goTo(1)}
          disabled={page === 1}
          aria-label="First page"
        >
          <FiChevronsLeft />
        </button>
        <button
          className="ui-pageBtn"
          type="button"
          onClick={() => goTo(page - 1)}
          disabled={page === 1}
          aria-label="Previous page"
        >
          <FiChevronLeft />
        </button>
        {visible.map((p) => (
          <button
            key={p}
            type="button"
            className={`ui-pageBtn${p === page ? ' isActive' : ''}`}
            aria-current={p === page ? 'page' : undefined}
            onClick={() => goTo(p)}
          >
            {p}
          </button>
        ))}
        <button
          className="ui-pageBtn"
          type="button"
          onClick={() => goTo(page + 1)}
          disabled={page === pages}
          aria-label="Next page"
        >
          <FiChevronRight />
        </button>
        <button
          className="ui-pageBtn"
          type="button"
          onClick={() => goTo(pages)}
          disabled={page === pages}
          aria-label="Last page"
        >
          <FiChevronsRight />
        </button>
        {onPageSizeChange ? (
          <label className="ui-pageSize">
            <span className="ui-srOnly">Rows per page</span>
            <select value={pageSize} onChange={(event) => onPageSizeChange(Number(event.target.value))}>
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size} / page
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
    </nav>
  );
}
