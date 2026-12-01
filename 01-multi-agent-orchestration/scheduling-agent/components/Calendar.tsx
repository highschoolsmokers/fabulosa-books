import type { ReactNode } from 'react'
import { shiftsOn } from '@/lib/calendar'
import { dayOfWeek, weekDates } from '@/lib/dates'
import { DAY_NAMES, SHIFT_TYPES, shiftHours } from '@/lib/store'
import type { Assignment, Employee, Holiday, Slot } from '@/lib/types'

interface CalendarProps {
  weekStart: string
  assignments: Assignment[]
  staff: Employee[]
  holidays: Holiday[]
  // Draws the controls for a cell. Read-only pages leave it out.
  renderCell?: (slot: Slot, assignment: Assignment | undefined) => ReactNode
}

// A week as a grid: one column per date, one row per shift.
export function Calendar({ weekStart, assignments, staff, holidays, renderCell }: CalendarProps) {
  const name = new Map(staff.map((e) => [e.id, e.name]))
  return (
    <div className="table-wrap">
      <table className="calendar">
        <thead>
          <tr>
            <th scope="col">Shift</th>
            {weekDates(weekStart).map((date) => {
              const holiday = holidays.find((h) => h.date === date)
              return (
                <th scope="col" key={date}>
                  {DAY_NAMES[dayOfWeek(date)].slice(0, 3)} {date.slice(5)}
                  {holiday && <span className="holiday">{holiday.name}</span>}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {SHIFT_TYPES.map((shift) => (
            <tr key={shift}>
              <th scope="row">{shift}</th>
              {weekDates(weekStart).map((date) => {
                const runs = shiftsOn(date, holidays).includes(shift)
                const assignment = assignments.find((a) => a.date === date && a.shift === shift)
                const className = !runs ? 'closed' : assignment ? '' : 'open'
                return (
                  <td key={date} className={className}>
                    {runs ? (
                      <>
                        <span className="hours">{shiftHours(dayOfWeek(date), shift)}</span>
                        <span className="who">{assignment ? (name.get(assignment.employeeId) ?? assignment.employeeId) : 'Open'}</span>
                        {assignment?.coveredFor && <span className="cover">covering {name.get(assignment.coveredFor)}</span>}
                        {renderCell?.({ date, shift }, assignment)}
                      </>
                    ) : (
                      'Closed'
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
