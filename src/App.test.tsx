import { render, screen } from '@testing-library/react'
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
})
