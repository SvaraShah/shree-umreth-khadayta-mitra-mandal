import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SectionHeading } from '../SectionHeading.jsx';

describe('SectionHeading', () => {
  it('renders semantic heading level, eyebrow, description, and titleId', () => {
    render(
      <SectionHeading
        as="h1"
        eyebrow="Leadership Archive"
        title="Our Presidents"
        description="[CONTENT REQUIRED FROM MANDAL]"
        titleId="presidents-title"
      />
    );

    const heading = screen.getByRole('heading', {
      level: 1,
      name: 'Our Presidents',
    });
    expect(heading).toHaveAttribute('id', 'presidents-title');
    expect(screen.getByText('Leadership Archive')).toBeInTheDocument();
    expect(screen.getByText('[CONTENT REQUIRED FROM MANDAL]')).toBeInTheDocument();
  });

  it('falls back to h2 when an unsupported heading tag is passed', () => {
    render(<SectionHeading as="div" title="Fallback Heading" />);
    const heading = screen.getByRole('heading', {
      level: 2,
      name: 'Fallback Heading',
    });
    expect(heading.tagName).toBe('H2');
  });

  it('supports Gujarati language attributes and typography classes', () => {
    render(
      <SectionHeading
        lang="gu"
        eyebrow="સંસ્થા પરિચય"
        title="શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ"
        description="અમારા સમાજનો ઇતિહાસ અને પ્રવૃત્તિઓ."
      />
    );

    const heading = screen.getByRole('heading', {
      level: 2,
      name: 'શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ',
    });
    expect(heading.className).toContain('font-gujarati-heading');
    expect(screen.getByText('સંસ્થા પરિચય').className).not.toContain('uppercase');
  });
});
