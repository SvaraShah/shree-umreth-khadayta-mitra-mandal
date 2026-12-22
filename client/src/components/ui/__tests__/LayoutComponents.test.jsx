import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Container } from '../Container.jsx';
import { Section } from '../Section.jsx';

describe('Container', () => {
  it('renders responsive padding and max-width variants', () => {
    const { rerender } = render(
      <Container data-testid="container">Content</Container>
    );
    let el = screen.getByTestId('container');
    expect(el.tagName).toBe('DIV');
    expect(el.className).toContain('max-w-6xl');
    expect(el.className).toContain('px-4');

    rerender(
      <Container as="main" size="narrow" data-testid="container">
        Main Content
      </Container>
    );
    el = screen.getByTestId('container');
    expect(el.tagName).toBe('MAIN');
    expect(el.className).toContain('max-w-4xl');
  });
});

describe('Section', () => {
  it('renders semantic section with surface variant and optional border', () => {
    render(
      <Section
        variant="sandstone"
        spacing="lg"
        bordered
        aria-label="Community Section"
      >
        <p>Section Body</p>
      </Section>
    );

    const section = screen.getByRole('region', { name: 'Community Section' });
    expect(section.className).toContain('bg-sandstone/40');
    expect(section.className).toContain('py-16');
    expect(section.className).toContain('border-y');
  });
});
