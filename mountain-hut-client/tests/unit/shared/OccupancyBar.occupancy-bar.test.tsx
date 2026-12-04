import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import OccupancyBar from '../../../src/shared/components/OccupancyBar.tsx'

// Story MH-12: shared bar with booked (red) and available (green) seats
describe('OccupancyBar', () => {
  it('exposes the booked seats as a meter', () => {
    render(<OccupancyBar booked={4} total={6} />)
    const meter = screen.getByRole('meter', { name: '4 of 6 seats booked' })
    expect(meter).toHaveAttribute('aria-valuenow', '4')
    expect(meter).toHaveAttribute('aria-valuemax', '6')
    // the red part is as wide as the booked share
    expect((meter.firstElementChild as HTMLElement).style.width).toMatch(/^66\.66/)
    expect(screen.queryByText('4 booked')).not.toBeInTheDocument()
  })

  it('shows booked and available seats as text when asked', () => {
    render(<OccupancyBar booked={4} total={6} showLabels />)
    expect(screen.getByText('4 booked')).toBeInTheDocument()
    expect(screen.getByText('2 available')).toBeInTheDocument()
  })

  it('keeps the values between 0 and the total', () => {
    const { rerender } = render(<OccupancyBar booked={9} total={6} showLabels />)
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '6')
    expect(screen.getByText('0 available')).toBeInTheDocument()

    rerender(<OccupancyBar booked={-1} total={6} showLabels />)
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '0')
    expect(screen.getByText('6 available')).toBeInTheDocument()
  })

  it('shows an empty bar when there are no seats', () => {
    render(<OccupancyBar booked={0} total={0} showLabels />)
    expect(screen.queryByRole('meter')).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'No seats' })).toBeInTheDocument()
    expect(screen.getByText('No seats')).toBeInTheDocument()
  })
})
