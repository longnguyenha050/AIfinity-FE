import { fireEvent, render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { AppProviders } from './app/providers'
import App from './App'

describe('App Component', () => {
  it('renders AIC 2026 Workspace heading', () => {
    render(
      <AppProviders>
        <App />
      </AppProviders>
    )
    const elements = screen.getAllByText(/AIC 2026/i)
    expect(elements.length).toBeGreaterThan(0)
    expect(elements[0]).toBeInTheDocument()
  })

  it('replaces the query page with the inspection page', () => {
    render(
      <AppProviders>
        <App />
      </AppProviders>
    )

    expect(screen.getByRole('textbox', { name: /truy vấn/i })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /kiểm tra/i }))

    expect(screen.queryByRole('textbox', { name: /truy vấn/i })).not.toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /danh sách kết quả cần kiểm tra/i })).toBeInTheDocument()
  })
})
