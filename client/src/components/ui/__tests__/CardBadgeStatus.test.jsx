import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Badge } from '../Badge.jsx';
import { Card } from '../Card.jsx';
import { StatusState } from '../StatusState.jsx';

describe('Card', () => {
  it('renders custom semantic element, variant, and interactive styling', () => {
    render(
      <Card as="article" variant="sandstone" padding="lg" interactive>
        <p>Card content</p>
      </Card>
    );

    const article = screen.getByRole('article');
    expect(article.className).toContain('bg-sandstone/40');
    expect(article.className).toContain('hover:border-bronze/60');
  });
});

describe('Badge', () => {
  it('renders badge variants and Gujarati typography support', () => {
    const { rerender } = render(<Badge variant="solid">Current President</Badge>);
    expect(screen.getByText('Current President').className).toContain('bg-charcoal');

    rerender(
      <Badge variant="accent" lang="gu">
        વર્તમાન પ્રમુખ
      </Badge>
    );
    const guBadge = screen.getByText('વર્તમાન પ્રમુખ');
    expect(guBadge).toHaveAttribute('lang', 'gu');
    expect(guBadge.className).toContain('font-gujarati-body');
  });
});

describe('StatusState', () => {
  it('announces loading state politely with aria-busy', () => {
    render(
      <StatusState
        variant="loading"
        title="Loading records"
        message="Fetching published community records."
      />
    );

    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Loading records')).toBeInTheDocument();
  });

  it('announces error state as an alert and handles retry action', () => {
    const handleRetry = vi.fn();
    render(
      <StatusState
        variant="error"
        title="Unable to reach backend API"
        message="Server unavailable."
        actionLabel="Retry"
        onAction={handleRetry}
      />
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveAttribute('aria-live', 'assertive');

    const retryButton = screen.getByRole('button', { name: 'Retry' });
    fireEvent.click(retryButton);
    expect(handleRetry).toHaveBeenCalledTimes(1);
  });

  it('renders empty state without an action button when none is provided', () => {
    render(
      <StatusState
        variant="empty"
        title="No records available"
        message="[CONTENT REQUIRED FROM MANDAL]"
      />
    );

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText('[CONTENT REQUIRED FROM MANDAL]')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
