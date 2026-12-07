import { cn } from '../../utils/cn.js';

export function Table({ columns = [], data = [], keyExtractor, emptyMessage, className }) {
  return (
    <div className={cn('w-full overflow-x-auto', className)}>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-border bg-cream/60">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={cn(
                  'px-4 py-3 text-xs font-semibold text-ink-secondary whitespace-nowrap',
                  col.align === 'end'
                    ? 'text-end'
                    : col.align === 'center'
                      ? 'text-center'
                      : 'text-start',
                  col.headerClassName
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>

        <tbody className="divide-y divide-border/80 bg-surface">
          {data.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="px-4 py-8 text-center text-sm text-ink-secondary"
              >
                {emptyMessage || 'No data available'}
              </td>
            </tr>
          ) : (
            data.map((row, rowIndex) => (
              <tr
                key={keyExtractor ? keyExtractor(row, rowIndex) : row.id ?? rowIndex}
                className="hover:bg-cream/35 transition-colors"
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      'px-4 py-3.5 text-ink whitespace-nowrap',
                      col.align === 'end'
                        ? 'text-end'
                        : col.align === 'center'
                          ? 'text-center'
                          : 'text-start',
                      col.cellClassName
                    )}
                  >
                    {col.render ? col.render(row, rowIndex) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
