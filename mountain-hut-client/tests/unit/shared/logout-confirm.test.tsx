import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import Navbar from '../../../src/shared/components/Navbar.tsx'
import LoginPage from '../../../src/auth/pages/LoginPage.tsx'
import HomePage from '../../../src/shared/pages/HomePage.tsx'
import { AuthContext, type AuthContextValue } from '../../../src/auth/context/auth-context.ts'
import type { User } from '../../../src/auth/types/auth.ts'

const fakeUser = (type: User['type']): User => ({
  id: 1,
  email: 'test@example.com',
  name: 'Test',
  surname: 'User',
  phoneNumber: '+390000000000',
  type,
})

function CurrentPath() {
  return <p data-testid="path">{useLocation().pathname}</p>
}

// renders a page for a logged-in user, starting from /my-bookings
function renderAs(user: User, page: ReactNode) {
  const logout = vi.fn().mockResolvedValue(undefined)
  const auth: AuthContextValue = {
    user,
    loading: false,
    login: async () => {
      throw new Error('not used')
    },
    logout,
    refreshUser: vi.fn().mockResolvedValue(user),
  }
  render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={['/my-bookings']}>
        {page}
        <Routes>
          <Route path="*" element={<CurrentPath />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
  return { logout }
}

describe('Logout asks for confirmation (MH-180)', () => {
  describe('Navbar, desktop user menu', () => {
    async function clickLogout() {
      const user = userEvent.setup()
      const rendered = renderAs(fakeUser('HIKER'), <Navbar />)
      await user.click(screen.getByRole('button', { name: 'User menu' }))
      await user.click(screen.getByRole('menuitem', { name: 'Logout' }))
      return { user, ...rendered }
    }

    it('opens the dialog and closes the user menu, without logging out', async () => {
      const { logout } = await clickLogout()
      expect(screen.getByRole('alertdialog', { name: 'Log out?' })).toBeInTheDocument()
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
      expect(logout).not.toHaveBeenCalled()
    })

    it('stays logged in on the same page when the user cancels', async () => {
      const { user, logout } = await clickLogout()
      await user.click(screen.getByRole('button', { name: 'Stay logged in' }))

      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      expect(logout).not.toHaveBeenCalled()
      expect(screen.getByTestId('path')).toHaveTextContent('/my-bookings')
    })

    it('logs out once and goes to the home page when the user confirms', async () => {
      const { user, logout } = await clickLogout()
      await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Log out' }))

      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent(/^\/$/))
      expect(logout).toHaveBeenCalledTimes(1)
    })
  })

  describe('Navbar, mobile menu', () => {
    it('asks first, then logs out on confirm', async () => {
      const user = userEvent.setup()
      const { logout } = renderAs(fakeUser('EMPLOYEE'), <Navbar />)

      await user.click(screen.getByRole('button', { name: 'Toggle navigation menu' }))
      // the mobile Logout is the only plain button called Logout (the desktop one is a menuitem)
      await user.click(screen.getByRole('button', { name: 'Logout' }))

      expect(screen.getByRole('alertdialog', { name: 'Log out?' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Toggle navigation menu' })).toHaveAttribute('aria-expanded', 'false')
      expect(logout).not.toHaveBeenCalled()

      await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Log out' }))
      await waitFor(() => expect(logout).toHaveBeenCalledTimes(1))
    })
  })

  describe('Login page, already logged in', () => {
    it('asks first: cancel keeps the session, confirm logs out', async () => {
      const user = userEvent.setup()
      const { logout } = renderAs(fakeUser('HIKER'), <LoginPage />)

      await user.click(screen.getByRole('button', { name: 'Log out' }))
      expect(screen.getByRole('alertdialog', { name: 'Log out?' })).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Stay logged in' }))
      expect(logout).not.toHaveBeenCalled()

      await user.click(screen.getByRole('button', { name: 'Log out' }))
      await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Log out' }))
      expect(logout).toHaveBeenCalledTimes(1)
    })
  })

  describe('Home page, temporary account', () => {
    it('asks first: cancel keeps the session, confirm logs out', async () => {
      const user = userEvent.setup()
      const { logout } = renderAs(fakeUser('TEMPORARY'), <HomePage />)

      await user.click(screen.getByRole('button', { name: 'Log out' }))
      expect(screen.getByRole('alertdialog', { name: 'Log out?' })).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Stay logged in' }))
      expect(logout).not.toHaveBeenCalled()

      await user.click(screen.getByRole('button', { name: 'Log out' }))
      await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Log out' }))
      expect(logout).toHaveBeenCalledTimes(1)
    })
  })
})
