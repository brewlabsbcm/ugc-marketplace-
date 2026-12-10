import { Fragment, type ReactNode } from 'react';
import { ChevronDown } from '@/components/ui/icons';
import { cx } from '@/lib/utils';
import styles from './DataTable.module.css';

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
}

/**
 * The admin table. On a wide screen, a table; under 760px each row becomes
 * a card with its column names as labels, so nothing is cut off or hidden
 * behind a sideways scroll. With `renderExpanded`, each row gets a Details
 * button that opens more below it (a real button, so it works from the
 * keyboard too).
 */
export default function DataTable<T extends { id: string }>({
  columns,
  rows,
  expandedId,
  onToggleExpand,
  renderExpanded,
  emptyLabel = 'Nothing to show yet.',
  empty,
  caption,
}: {
  columns: Column<T>[];
  rows: T[];
  expandedId?: string | null;
  onToggleExpand?: (id: string) => void;
  renderExpanded?: (row: T) => ReactNode;
  emptyLabel?: string;
  /** Richer empty state (text and a next step); wins over emptyLabel. */
  empty?: ReactNode;
  /** Read out by screen readers: what the table lists. */
  caption?: string;
}) {
  if (rows.length === 0) {
    return <div className={cx(styles.wrap, styles.emptyWrap)}>{empty ?? <p className={styles.empty}>{emptyLabel}</p>}</div>;
  }

  const expandable = Boolean(onToggleExpand && renderExpanded);

  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        {caption && <caption className={styles.caption}>{caption}</caption>}
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.header} scope="col">
                {col.header}
              </th>
            ))}
            {expandable && (
              <th scope="col">
                <span className={styles.srOnly}>Details</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody className={styles.tbody}>
          {rows.map((row) => {
            const open = expandedId === row.id;
            return (
              <Fragment key={row.id}>
                <tr className={cx(styles.row, open && styles.rowOpen)}>
                  {columns.map((col) => (
                    <td key={col.header} data-label={col.header}>
                      {col.cell(row)}
                    </td>
                  ))}
                  {expandable && (
                    <td className={styles.toggleCell}>
                      <button
                        type="button"
                        className={styles.toggle}
                        onClick={() => onToggleExpand?.(row.id)}
                        aria-expanded={open}
                        aria-controls={`row-${row.id}`}
                      >
                        <span>{open ? 'Less' : 'Details'}</span>
                        <ChevronDown size={15} aria-hidden="true" className={cx(styles.chevron, open && styles.chevronOpen)} />
                      </button>
                    </td>
                  )}
                </tr>
                {open && renderExpanded && (
                  <tr className={styles.expanded} id={`row-${row.id}`}>
                    <td colSpan={columns.length + (expandable ? 1 : 0)}>{renderExpanded(row)}</td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
