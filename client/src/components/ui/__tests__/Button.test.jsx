import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '../Button.jsx';

describe('Button', () => {
  it('renders an accessible native button with default type="button"', () => {
    render(<Button>Explore History</Button>);
    const button = screen.getByRole('button', { name: 'Explore History' });

    expect(button).toBeInTheDocument();
    expect(button).toHaveAttribute('type', 'button');
    expect(button.className).toContain('bg-charcoal');
  });

  it('applies secondary and outline variants and custom button types', () => {
    const { rerender } = render(
      <Button variant="secondary" type="submit">
        Submit
      </Button>
    );
    let button = screen.getByRole('button', { name: 'Submit' });
    expect(button).toHaveAttribute('type', 'submit');
    expect(button.className).toContain('bg-sandstone');

    rerender(
      <Button variant="outline" size="sm" fullWidth>
        Read More
      </Button>
    );
    button = screen.getByRole('button', { name: 'Read More' });
    expect(button.className).toContain('bg-transparent');
    expect(button.className).toContain('border-bronze');
    expect(button.className).toContain('w-full');
  });

  it('respects disabled state and prevents click handler execution', () => {
    const handleClick = vi.fn();
    render(
      <Button disabled onClick={handleClick}>
        Disabled Action
      </Button>
    );

    const button = screen.getByRole('button', { name: 'Disabled Action' });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('calls onClick when enabled and supports keyboard focus indicator', () => {
    const handleClick = vi.fn();
    render(<Button onClick={handleClick}>Re-check</Button>);

    const button = screen.getByRole('button', { name: 'Re-check' });
    button.focus();
    expect(button).toHaveFocus();
    expect(button.className).toContain('focus-visible:outline-bronze');

    fireEvent.click(button);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});
