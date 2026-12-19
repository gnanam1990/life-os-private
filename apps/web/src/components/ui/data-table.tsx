import { useMemo, type ReactNode } from 'react';
import { tableFeatures, useTable, type ColumnDef, type RowData } from '@tanstack/react-table';
import { cn } from './cn.js';

// DataTable: TanStack Table (headless) rendered as a semantic <table>.
// Header 14/500 ink-2, rows 44, hairline dividers, hover raised, selected row
// raised + 2px ink bar at the left, keyboard focus ring on the row's button.
// Numbers right-aligned with tabular figures; IDs and endpoints in mono.
// Below 768 each row becomes a card: cells stack with their column name.

const features = tableFeatures({});

export interface DataColumn<T extends RowData> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** 'end' for amounts, counts and times. */
  align?: 'start' | 'end' | undefined;
  /** IDs, endpoints, field names, timestamps. */
  mono?: boolean | undefined;
  /** Hide the column name before the value on phone cards. */
  hideLabelOnPhone?: boolean | undefined;
}

export interface DataTableProps<T extends RowData> {
  /** Visually hidden caption naming the table, e.g. "Cases". */
  caption: string;
  columns: readonly DataColumn<T>[];
  data: readonly T[];
  getRowId: (row: T) => string;
  /** Makes the first cell a button that opens the row. */
  onOpenRow?: ((row: T) => void) | undefined;
  /** Accessible name of a row's open button, e.g. (row) => `Open ${row.title}`. */
  openLabel?: ((row: T) => string) | undefined;
  selectedRowId?: string | undefined;
  /** Shown in place of the rows when `data` is empty (use <EmptyState>). */
  empty?: ReactNode | undefined;
  className?: string | undefined;
}

export function DataTable<T extends RowData>({
  caption,
  columns,
  data,
  getRowId,
  onOpenRow,
  openLabel,
  selectedRowId,
  empty,
  className,
}: DataTableProps<T>) {
  const defs = useMemo<ColumnDef<typeof features, T>[]>(
    () => columns.map((c) => ({ id: c.id, header: c.header, cell: (ctx) => c.cell(ctx.row.original) })),
    [columns],
  );
  const rows = useMemo(() => [...data], [data]);
  const table = useTable({ features, columns: defs, data: rows, getRowId: (row: T) => getRowId(row) });
  const byId = useMemo(() => new Map(columns.map((c) => [c.id, c])), [columns]);

  if (data.length === 0 && empty !== undefined) return <div className={className}>{empty}</div>;

  return (
    <table className={cn('block w-full border-collapse text-small text-ink md:table', className)}>
      <caption className="sr-only">{caption}</caption>
      <thead className="sr-only md:not-sr-only">
        {table.getHeaderGroups().map((group) => (
          <tr key={group.id} className="border-b border-line">
            {group.headers.map((header) => {
              const col = byId.get(header.column.id);
              return (
                <th
                  key={header.id}
                  scope="col"
                  className={cn(
                    'h-11 px-3 text-small font-medium text-ink-2 first:pl-0 last:pr-0',
                    col?.align === 'end' ? 'text-right' : 'text-left',
                  )}
                >
                  {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                </th>
              );
            })}
          </tr>
        ))}
      </thead>
      <tbody className="flex flex-col gap-3 md:table-row-group">
        {table.getRowModel().rows.map((row) => {
          const selected = row.id === selectedRowId;
          return (
            <tr
              key={row.id}
              data-selected={selected || undefined}
              onClick={onOpenRow !== undefined ? () => onOpenRow(row.original) : undefined}
              className={cn(
                // Phone: a card. md+: a 44 row with a hairline.
                'flex flex-col gap-1 rounded-card border border-line bg-card p-4 shadow-card',
                'md:table-row md:rounded-none md:border-0 md:border-b md:bg-transparent md:p-0 md:shadow-none',
                'transition-colors duration-(--lo-dur-2) ease-out',
                onOpenRow !== undefined && 'cursor-pointer hover:bg-raised',
                selected && 'bg-raised md:shadow-[inset_2px_0_0_var(--lo-ink)]',
              )}
            >
              {row.getAllCells().map((cell, index) => {
                const col = byId.get(cell.column.id);
                const content = <table.FlexRender cell={cell} />;
                return (
                  <td
                    key={cell.id}
                    className={cn(
                      'flex items-baseline justify-between gap-4 md:table-cell md:h-11 md:px-3 md:align-middle md:first:pl-3 md:last:pr-0',
                      col?.align === 'end' && 'md:text-right',
                      index === 0 && 'text-card-title md:text-small md:font-medium',
                    )}
                  >
                    {index > 0 && col?.hideLabelOnPhone !== true ? (
                      <span aria-hidden="true" className="text-ink-3 md:hidden">
                        {col?.header}
                      </span>
                    ) : null}
                    {index === 0 && onOpenRow !== undefined ? (
                      <button
                        type="button"
                        aria-label={openLabel?.(row.original)}
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenRow(row.original);
                        }}
                        className="rounded-tag text-left"
                      >
                        {content}
                      </button>
                    ) : (
                      <span
                        className={cn(
                          'min-w-0',
                          col?.align === 'end' && 'figures',
                          col?.mono === true && 'font-mono text-code break-all',
                        )}
                      >
                        {content}
                      </span>
                    )}
                    {index === 0 && selected ? <span className="sr-only">, selected</span> : null}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
