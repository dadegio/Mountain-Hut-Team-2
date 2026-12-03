import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EmployeeSlotsPage from '../../../src/slots/pages/EmployeeSlotsPage.tsx'
import { getSlots, getTables } from '../../../src/slots/api/slots-api.ts'
import { getSlotMenus } from '../../../src/slots/api/slot-menus-api.ts'
import { todayString } from '../../../src/shared/utils/date.ts'
import type { TimeSlot } from '../../../src/slots/types/slot.ts'

// Only the calls to the backend are replaced: the page and its components are the real ones
vi.mock('../../../src/slots/api/slots-api.ts', () => ({
  getSlots: vi.fn(),
  getTables: vi.fn(),
  createSlot: vi.fn(),
  createTable: vi.fn(),
  copyWeek: vi.fn(),
}))

vi.mock('../../../src/slots/api/slot-menus-api.ts', () => ({
  getSlotMenus: vi.fn(),
}))

const TODAY = todayString() // the page opens on today

function slot(id: number, from: string, to: string, tables: [string, number, number][]): TimeSlot {
  return {
    id,
    date: TODAY,
    from,
    to,
    totalSeats: tables.reduce((sum, [, seats]) => sum + seats, 0),
    tables: tables.map(([code, seats, booked], i) => ({ id: id * 10 + i, code, seats, booked })),
  }
}

const SLOTS: TimeSlot[] = [
  slot(1, '12:00', '14:00', [['T1', 2, 2], ['T2', 4, 2]]), // 4 of 6 booked
  slot(2, '19:00', '21:00', [['T3', 4, 4], ['T4', 2, 2]]), // full
  slot(3, '21:30', '22:30', []), // no tables
]

// The card of one slot in "Slots of the day"
async function slotCard(time: string): Promise<HTMLElement> {
  const section = screen.getByRole('heading', { name: 'Slots of the day' }).closest('section')!
  return (await within(section).findByText(time)).closest('li')!
}

// Story MH-12 (task MH-121): staff see how full every slot of the day is
describe('EmployeeSlotsPage: booked slots', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getSlots).mockImplementation(async (date) => (date === TODAY ? SLOTS : []))
    vi.mocked(getTables).mockResolvedValue([])
    vi.mocked(getSlotMenus).mockResolvedValue([])
  })

  it('loads the slots of today', async () => {
    render(<EmployeeSlotsPage />)
    await slotCard('12:00–14:00')
    expect(getSlots).toHaveBeenCalledWith(TODAY)
  })

  it('shows booked and available seats of a partly booked slot', async () => {
    render(<EmployeeSlotsPage />)
    const card = await slotCard('12:00–14:00')

    const meter = within(card).getByRole('meter', { name: '4 of 6 seats booked' })
    expect(meter).toHaveAttribute('aria-valuenow', '4')
    expect(meter).toHaveAttribute('aria-valuemax', '6')
    expect(within(card).getByText('4 booked')).toBeInTheDocument()
    expect(within(card).getByText('2 available')).toBeInTheDocument()
  })

  it('shows the booked seats of every table of the slot', async () => {
    render(<EmployeeSlotsPage />)
    const card = await slotCard('12:00–14:00')

    expect(within(card).getByLabelText('T1: 2 of 2 seats booked')).toHaveTextContent('T1 · 2/2')
    expect(within(card).getByLabelText('T2: 2 of 4 seats booked')).toHaveTextContent('T2 · 2/4')
  })

  it('shows a full slot with no seats available', async () => {
    render(<EmployeeSlotsPage />)
    const card = await slotCard('19:00–21:00')

    expect(within(card).getByRole('meter', { name: '6 of 6 seats booked' })).toHaveAttribute('aria-valuenow', '6')
    expect(within(card).getByText('6 booked')).toBeInTheDocument()
    expect(within(card).getByText('0 available')).toBeInTheDocument()
  })

  it('shows an empty bar for a slot without tables', async () => {
    render(<EmployeeSlotsPage />)
    const card = await slotCard('21:30–22:30')

    expect(within(card).queryByRole('meter')).not.toBeInTheDocument()
    expect(within(card).getByRole('img', { name: 'No seats' })).toBeInTheDocument()
    expect(within(card).getByText('No seats')).toBeInTheDocument()
    expect(within(card).getByText('0 seats')).toBeInTheDocument()
  })
})
