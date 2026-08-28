import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { QueryBar } from './QueryBar';

describe('QueryBar Component', () => {
  it('renders query input and action buttons', () => {
    const setQuery = vi.fn();
    const setTaskType = vi.fn();
    const setMode = vi.fn();
    const onSearch = vi.fn();
    const onReset = vi.fn();

    render(
      <QueryBar
        query="Test AIC Query"
        setQuery={setQuery}
        taskType="KIS"
        setTaskType={setTaskType}
        mode="auto"
        setMode={setMode}
        onSearch={onSearch}
        isLoading={false}
        currentState="IDLE"
        onReset={onReset}
      />
    );

    expect(screen.getByPlaceholderText(/Nhập câu truy vấn/i)).toBeInTheDocument();
    expect(screen.getByText(/Tìm kiếm/i)).toBeInTheDocument();
  });

  it('triggers onSearch when search button clicked', () => {
    const onSearch = vi.fn();
    render(
      <QueryBar
        query="A man riding bike"
        setQuery={vi.fn()}
        taskType="KIS"
        setTaskType={vi.fn()}
        mode="auto"
        setMode={vi.fn()}
        onSearch={onSearch}
        isLoading={false}
        currentState="IDLE"
        onReset={vi.fn()}
      />
    );

    const btn = screen.getByText(/Tìm kiếm/i);
    fireEvent.click(btn);
    expect(onSearch).toHaveBeenCalledTimes(1);
  });

  it('allows switching from auto workflow to review workflow', () => {
    const setMode = vi.fn();
    render(
      <QueryBar
        query="A man enters a room then opens a window"
        setQuery={vi.fn()}
        taskType="KIS"
        setTaskType={vi.fn()}
        mode="auto"
        setMode={setMode}
        onSearch={vi.fn()}
        isLoading={false}
        currentState="IDLE"
        onReset={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'REVIEW' }));
    expect(setMode).toHaveBeenCalledWith('review');
  });

  it('allows switching to the English dataset', () => {
    const setLanguage = vi.fn();
    render(
      <QueryBar
        query="A cyclist beside a bus"
        setQuery={vi.fn()}
        taskType="KIS"
        setTaskType={vi.fn()}
        language="vi"
        setLanguage={setLanguage}
        onSearch={vi.fn()}
        isLoading={false}
        currentState="IDLE"
        onReset={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(setLanguage).toHaveBeenCalledWith('en');
  });
});
