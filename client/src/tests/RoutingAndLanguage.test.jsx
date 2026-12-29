import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import AppRoutes from '../routes/AppRoutes.jsx';
import { LANGUAGE_STORAGE_KEY } from '../utils/localization.js';

describe('Routing and Bilingual LanguageContext', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('redirects root / to /en by default and renders Homepage', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Shree Umreth Khadayta Mitra Mandal',
      })
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
  });

  it('redirects root / to /gu when Gujarati is saved in localStorage', async () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'gu');

    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ',
      })
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('gu');
  });

  it('preserves equivalent page when switching between English and Gujarati', async () => {
    render(
      <MemoryRouter initialEntries={['/en/about']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'About Us' })
    ).toBeInTheDocument();

    const guButtons = screen.getAllByRole('button', { name: 'ગુજરાતી' });
    fireEvent.click(guButtons[0]);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'અમારા વિશે' })
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('gu');
      expect(document.documentElement.lang).toBe('gu');
    });
  });

  it('renders localized NotFoundPage for unknown routes', async () => {
    render(
      <MemoryRouter initialEntries={['/en/non-existent-page']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Page Not Found' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Return to Homepage' })
    ).toHaveAttribute('href', '/en');
  });

  it.each([
    ['/en/presidents', 'Our Presidents'],
    ['/en/committee', 'Current Committee'],
    ['/en/events', 'Events'],
    ['/en/gallery', 'Photo Gallery'],
    ['/en/announcements', 'News & Announcements'],
    ['/en/contact', 'Contact Us'],
    ['/gu/presidents', 'અમારા પ્રમુખો'],
    ['/gu/committee', 'વર્તમાન કારોબારી સમિતિ'],
    ['/gu/events', 'કાર્યક્રમો'],
    ['/gu/gallery', 'ફોટો ગેલેરી'],
    ['/gu/announcements', 'સમાચાર અને જાહેરાતો'],
    ['/gu/contact', 'સંપર્ક કરો'],
  ])('renders localized route %s', async (routePath, expectedHeading) => {
    render(
      <MemoryRouter initialEntries={[routePath]}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: expectedHeading },
        { timeout: 4000 }
      )
    ).toBeInTheDocument();
  });
});
