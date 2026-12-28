import { useState } from "react";
import { Popover } from "radix-ui";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const weekdays = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

/** Date du jour du campus (Africa/Casablanca) au format AAAA-MM-JJ. */
function campusToday() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Africa/Casablanca", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const part = (name) => parts.find((item) => item.type === name).value;
  return [part("year"), part("month"), part("day")].join("-");
}

function iso(year, month, day) {
  return year + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
}

/** « 2026-12-28 » → « 28/12/2026 ». */
export function formatFr(value) {
  if (!value) return "";
  const [year, month, day] = value.split("-");
  return day + "/" + month + "/" + year;
}

function parse(value) {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return null;
  return { year, month, day };
}

function monthLabel(year, month) {
  return new Date(Date.UTC(year, month - 1, 1))
    .toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
}

function monthCells(year, month) {
  const firstWeekday = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7; // lundi en premier
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells = Array(firstWeekday).fill(null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(day);
  while (cells.length % 7) cells.push(null);
  return cells;
}

/**
 * Sélecteur de date : affiche jj/mm/aaaa et ouvre un calendrier.
 * `value` est au format AAAA-MM-JJ (celui de l'API) ; `onChange` reçoit aussi AAAA-MM-JJ.
 */
export default function DateField({
  value,
  onChange,
  id,
  name,
  placeholder = "jj/mm/aaaa",
  min,
  max,
  disabled = false,
  ariaLabel,
  className,
}) {
  const [open, setOpen] = useState(false);
  const today = campusToday();
  const selected = parse(value);
  const base = selected || parse(today);
  const [view, setView] = useState({ year: base.year, month: base.month });

  function openCalendar(nextOpen) {
    if (nextOpen) {
      const current = parse(value) || parse(today);
      setView({ year: current.year, month: current.month });
    }
    setOpen(nextOpen);
  }

  function shiftMonth(offset) {
    setView((current) => {
      const index = current.year * 12 + (current.month - 1) + offset;
      return { year: Math.floor(index / 12), month: (index % 12) + 1 };
    });
  }

  function choose(day) {
    onChange(iso(view.year, view.month, day));
    setOpen(false);
  }

  function disabledDay(day) {
    const date = iso(view.year, view.month, day);
    return (min && date < min) || (max && date > max);
  }

  const cells = monthCells(view.year, view.month);
  const label = formatFr(value);

  return (
    <>
      {name && <input type="hidden" name={name} value={value || ""} />}
      <Popover.Root open={open} onOpenChange={openCalendar}>
        <Popover.Trigger asChild>
          <button
            type="button"
            id={id}
            disabled={disabled}
            aria-label={ariaLabel}
            aria-haspopup="dialog"
            className={cn(
              "flex h-10 w-full min-w-0 items-center gap-2 rounded-md border border-input bg-transparent px-2.5 text-left text-base shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:bg-input/30",
              className,
            )}
          >
            <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className={cn("truncate", !label && "text-muted-foreground")}>{label || placeholder}</span>
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content align="start" sideOffset={4}
            className="z-50 w-[18.5rem] rounded-md border bg-popover p-3 text-popover-foreground shadow-md outline-none">
            <div className="mb-2 flex items-center justify-between gap-2">
              <button type="button" aria-label="Mois précédent"
                className="flex size-10 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => shiftMonth(-1)}>
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
              <span aria-live="polite" className="text-sm font-semibold first-letter:uppercase">
                {monthLabel(view.year, view.month)}
              </span>
              <button type="button" aria-label="Mois suivant"
                className="flex size-10 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => shiftMonth(1)}>
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center" role="group" aria-label={monthLabel(view.year, view.month)}>
              {weekdays.map((day) => (
                <span key={day} className="py-1 text-xs font-medium text-muted-foreground" aria-hidden="true">{day}</span>
              ))}
              {cells.map((day, index) => day === null
                ? <span key={"vide-" + index} aria-hidden="true" />
                : <button
                    key={day}
                    type="button"
                    aria-label={formatFr(iso(view.year, view.month, day))}
                    aria-pressed={value === iso(view.year, view.month, day)}
                    disabled={disabledDay(day)}
                    onClick={() => choose(day)}
                    className={cn(
                      "flex size-9 items-center justify-center rounded-md text-sm tabular-nums transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40",
                      value === iso(view.year, view.month, day)
                        ? "bg-primary font-semibold text-primary-foreground hover:bg-primary"
                        : iso(view.year, view.month, day) === today && "border border-ring font-semibold",
                    )}
                  >
                    {day}
                  </button>)}
            </div>
            <div className="mt-2 flex justify-end border-t pt-2">
              <button type="button"
                disabled={Boolean((min && today < min) || (max && today > max))}
                className="min-h-10 rounded-md px-2 text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
                onClick={() => { onChange(today); setOpen(false); }}>
                Aujourd’hui
              </button>
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}
