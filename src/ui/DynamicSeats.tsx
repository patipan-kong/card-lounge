import type { ReactNode } from 'react'

const slots = {
  3: ['left', 'right'],
  4: ['left', 'across', 'right'],
  5: ['left', 'upper-left', 'upper-right', 'right'],
  6: ['left', 'upper-left', 'across', 'upper-right', 'right'],
} as const

/** The human is below the table. Opponent slots run clockwise from the left. */
export function DynamicSeats({ count, render }: { count: keyof typeof slots; render: (seat: number) => ReactNode }) {
  return slots[count].map((area, index) => (
    <section className="dynamic-seat" key={index + 1} data-seat={index + 1} style={{ gridArea: area }}>
      {render(index + 1)}
    </section>
  ))
}
