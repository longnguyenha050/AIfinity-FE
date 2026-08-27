import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { TokenBadge } from './TokenBadge';
import { TokenUsageSummary } from '../api/types';

describe('TokenBadge Component', () => {
  const sampleTokenUsage: TokenUsageSummary = {
    total_tokens: 2500,
    input_tokens: 2000,
    output_tokens: 500,
    reasoning_tokens: 0,
    estimated_cost_usd: 0.001,
    query_understanding: {
      input_tokens: 1500,
      output_tokens: 300,
      reasoning_tokens: 0,
      total_tokens: 1800,
      model: 'gpt-5.6-luna',
      estimated_cost_usd: 0.000675,
    },
    reranker: {
      input_tokens: 500,
      output_tokens: 200,
      reasoning_tokens: 0,
      total_tokens: 700,
      model: 'gpt-5.6-luna',
      estimated_cost_usd: 0.000325,
    },
  };

  it('renders total tokens and cost formatted', () => {
    render(<TokenBadge tokenUsage={sampleTokenUsage} />);
    expect(screen.getByText(/2,500 tokens/i)).toBeInTheDocument();
    expect(screen.getByText(/\$0.001/i)).toBeInTheDocument();
  });

  it('does not render when token usage is null or 0', () => {
    const { container } = render(<TokenBadge tokenUsage={null} />);
    expect(container).toBeEmptyDOMElement();

    const { container: containerZero } = render(
      <TokenBadge
        tokenUsage={{
          total_tokens: 0,
          input_tokens: 0,
          output_tokens: 0,
          reasoning_tokens: 0,
          estimated_cost_usd: 0,
        }}
      />
    );
    expect(containerZero).toBeEmptyDOMElement();
  });

  it('renders in compact mode without cost text in pill', () => {
    render(<TokenBadge tokenUsage={sampleTokenUsage} compact={true} />);
    expect(screen.getByText(/2,500 tokens/i)).toBeInTheDocument();
    expect(screen.queryByText(/\$0.001/i)).not.toBeInTheDocument();
  });

  it('shows tooltip popover breakdown on hover', () => {
    render(<TokenBadge tokenUsage={sampleTokenUsage} />);
    const button = screen.getByRole('button');

    fireEvent.mouseEnter(button);
    expect(screen.getByText(/Token Usage/i)).toBeInTheDocument();
    expect(screen.getByText(/Query Understanding/i)).toBeInTheDocument();
    expect(screen.getByText(/Reranker/i)).toBeInTheDocument();
  });

  it('triggers onClick when clicked', () => {
    const handleClick = vi.fn();
    render(<TokenBadge tokenUsage={sampleTokenUsage} onClick={handleClick} />);
    const button = screen.getByRole('button');

    fireEvent.click(button);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });
  it('shows reasoning as a breakdown inside output, not added on top', () => {
    // completion_tokens=100 includes reasoning=60; total must be input + 100.
    const usageWithReasoning: TokenUsageSummary = {
      total_tokens: 300,
      input_tokens: 200,
      output_tokens: 100,
      reasoning_tokens: 60,
      estimated_cost_usd: 0.00025,
    };

    render(<TokenBadge tokenUsage={usageWithReasoning} />);
    fireEvent.mouseEnter(screen.getByRole('button'));

    // Total shown is input + completion (300), NOT input + completion + reasoning (360).
    expect(screen.getByText(/300 tokens/i)).toBeInTheDocument();
    expect(screen.queryByText(/360 tokens/i)).not.toBeInTheDocument();
    // Reasoning is labelled as included inside the output segment.
    expect(screen.getByText(/incl\. 60 reasoning/i)).toBeInTheDocument();
    expect(screen.getByText(/Output: 100/i)).toBeInTheDocument();
  });
});
