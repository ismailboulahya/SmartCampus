import { cn } from "@/lib/utils";

/**
 * Liste responsive : tableau à partir de lg, cartes empilées en dessous.
 * - columns : [{ key, label, className }]
 * - renderCells(row) : tableau de cellules (même ordre que columns)
 * - renderCard(row) : contenu de la carte mobile
 * - barClass(row) : classe de la barre gauche 4px (optionnelle)
 */
export default function ResponsiveList({
  columns,
  rows,
  rowKey = (row) => row.id,
  renderCells,
  renderCard,
  barClass,
  className,
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="hidden overflow-x-auto rounded-lg border bg-card shadow-sm lg:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={cn("px-5 py-4 whitespace-nowrap", column.className)}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={rowKey(row)} className="transition-colors hover:bg-muted/30">
                {renderCells(row).map((cell, index) => (
                  <td
                    key={index}
                    className={cn(
                      "px-5 py-4 align-middle",
                      index === 0 && barClass && cn("border-l-4", barClass(row)),
                    )}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="grid gap-3 lg:hidden">
        {rows.map((row) => (
          <li
            key={rowKey(row)}
            className={cn(
              "rounded-xl border bg-card shadow-sm",
              barClass && cn("border-l-4", barClass(row)),
            )}
          >
            {renderCard(row)}
          </li>
        ))}
      </ul>
    </div>
  );
}
