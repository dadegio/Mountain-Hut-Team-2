import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import ConfirmDialog from '../../../src/shared/components/ConfirmDialog.tsx'

function renderDialog(open = true) {
  const onConfirm = vi.fn()
  const onCancel = vi.fn()
  render(
    <ConfirmDialog
      open={open}
      title="Delete this booking?"
      message="This cannot be undone."
      confirmLabel="Yes, delete"
      cancelLabel="Keep it"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  )
  return { onConfirm, onCancel }
}

// a button that opens the dialog, to check where the focus goes back on close
function DialogWithOpener() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <ConfirmDialog
        open={open}
        title="Log out?"
        message="Sure?"
        confirmLabel="Log out"
        cancelLabel="Stay"
        onConfirm={() => setOpen(false)}
        onCancel={() => setOpen(false)}
      />
    </>
  )
}

describe('ConfirmDialog (MH-180)', () => {
  it('renders nothing while closed', () => {
    renderDialog(false)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('shows an accessible dialog named by its title and described by its message', () => {
    renderDialog()
    const dialog = screen.getByRole('alertdialog', { name: 'Delete this booking?' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAccessibleDescription('This cannot be undone.')
  })

  it('is rendered in document.body, outside the component that opens it', () => {
    const { container } = render(
      <ConfirmDialog open title="t" message="m" confirmLabel="ok" cancelLabel="no" onConfirm={vi.fn()} onCancel={vi.fn()} />,
    )
    expect(container).toBeEmptyDOMElement()
    expect(document.body).toContainElement(screen.getByRole('alertdialog'))
  })

  it('puts the focus on the cancel button, so Enter does not confirm by mistake', async () => {
    const user = userEvent.setup()
    const { onConfirm, onCancel } = renderDialog()
    expect(screen.getByRole('button', { name: 'Keep it' })).toHaveFocus()

    await user.keyboard('{Enter}')
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('calls onConfirm only when the confirm button is clicked', async () => {
    const user = userEvent.setup()
    const { onConfirm, onCancel } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('calls onCancel when the cancel button is clicked', async () => {
    const user = userEvent.setup()
    const { onConfirm, onCancel } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Keep it' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('calls onCancel when Escape is pressed', async () => {
    const user = userEvent.setup()
    const { onConfirm, onCancel } = renderDialog()
    await user.keyboard('{Escape}')
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('calls onCancel on a click outside the box, but not on a click inside it', async () => {
    const user = userEvent.setup()
    const { onCancel } = renderDialog()

    await user.click(screen.getByRole('heading', { name: 'Delete this booking?' }))
    expect(onCancel).not.toHaveBeenCalled()

    // the overlay is the element around the dialog box
    await user.click(screen.getByRole('alertdialog').parentElement!)
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('keeps Tab on its two buttons', async () => {
    const user = userEvent.setup()
    renderDialog()
    const cancel = screen.getByRole('button', { name: 'Keep it' })
    const confirm = screen.getByRole('button', { name: 'Yes, delete' })

    await user.tab()
    expect(confirm).toHaveFocus()
    await user.tab()
    expect(cancel).toHaveFocus()
    await user.tab({ shift: true })
    expect(confirm).toHaveFocus()
  })

  it('gives the focus back to the button that opened it', async () => {
    const user = userEvent.setup()
    render(<DialogWithOpener />)
    const opener = screen.getByRole('button', { name: 'Open' })

    await user.click(opener)
    expect(screen.getByRole('button', { name: 'Stay' })).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })
})
