import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { Footer } from '../components/layout/Footer.jsx';
import { Header } from '../components/layout/Header.jsx';
import { ResponsiveImage } from '../components/common/ResponsiveImage.jsx';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import AnnouncementsPage from '../pages/public/AnnouncementsPage.jsx';
import CommitteePage from '../pages/public/CommitteePage.jsx';
import ContactPage from '../pages/public/ContactPage.jsx';
import EventsPage from '../pages/public/EventsPage.jsx';
import GalleryPage from '../pages/public/GalleryPage.jsx';
import HomePage from '../pages/public/HomePage.jsx';
import PresidentsPage from '../pages/public/PresidentsPage.jsx';

function renderWithLanguage(ui, initialEntry = '/en') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LanguageProvider>{ui}</LanguageProvider>
    </MemoryRouter>
  );
}

describe('Layout, Interactive Pages, and Form Validation', () => {
  it('toggles mobile navigation menu, renders official logo and burgundy active nav indicator, and closes on Escape', () => {
    renderWithLanguage(<Header />);

    const logoImgs = screen.getAllByRole('img', {
      name: 'Shree Umreth Khadayta Mitra Mandal',
    });
    expect(logoImgs.length).toBeGreaterThanOrEqual(1);
    expect(logoImgs[0]).toHaveClass('object-contain');
    expect(screen.queryByText('UKMM')).not.toBeInTheDocument();

    const homeLink = screen.getByRole('link', { name: 'Home' });
    expect(homeLink).toHaveClass('border-burgundy');

    const menuButton = screen.getByRole('button', { name: 'Open navigation menu' });
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(menuButton);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('navigation', { name: 'Mobile navigation' })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
  });

  it('renders Footer with official logo, localized links, placeholder contact details, and bilingual switcher', () => {
    renderWithLanguage(<Footer />);
    expect(
      screen.getByRole('img', { name: 'Shree Umreth Khadayta Mitra Mandal' })
    ).toHaveClass('object-contain');
    expect(screen.queryByText('UKMM')).not.toBeInTheDocument();
    expect(screen.getByText(/All rights reserved/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'About Us' })).toHaveAttribute('href', '/en/about');
    expect(screen.getByRole('button', { name: 'ગુજરાતી' })).toBeInTheDocument();
  });

  it('renders fallback placeholder when image fails to load', () => {
    render(
      <ResponsiveImage
        src="https://example.invalid/broken.jpg"
        alt="Broken photo"
        placeholderLabel="Fallback Active"
      />
    );

    const img = screen.getByAltText('Broken photo');
    fireEvent.error(img);
    expect(screen.getByText('Fallback Active')).toBeInTheDocument();
  });

  it('groups multiple tenures for one person without duplicating person records on PresidentsPage', () => {
    const fixturePersons = [
      {
        _id: 'p1',
        name: { en: 'Sample Person One', gu: 'નમૂનો વ્યક્તિ ૧' },
        biography: { en: 'Sample biography text.', gu: 'નમૂનો પરિચય.' },
      },
    ];
    const fixtureTenures = [
      { _id: 't1', personId: 'p1', fromYear: 2023, toYear: null, status: 'published' },
      { _id: 't2', personId: 'p1', fromYear: 2015, toYear: 2019, status: 'published' },
      { _id: 't3', personId: 'p1', fromYear: 2010, toYear: 2014, status: 'draft' },
    ];

    renderWithLanguage(<PresidentsPage persons={fixturePersons} tenures={fixtureTenures} />);

    expect(screen.getAllByText('Sample Person One').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Terms Served: 2').length).toBeGreaterThan(0);
    expect(screen.queryByText(/2010/)).not.toBeInTheDocument();
  });

  it('separates upcoming and past events and excludes draft events on EventsPage', () => {
    const fixtureEvents = [
      {
        _id: 'e1',
        slug: 'future-evt',
        status: 'published',
        eventDate: '2099-05-01T10:00:00.000Z',
        title: { en: 'Future Published Event', gu: 'આગામી' },
        venue: { en: 'Umreth', gu: 'ઉમરેઠ' },
        description: { en: 'Future description', gu: 'વર્ણન' },
      },
      {
        _id: 'e2',
        slug: 'past-evt',
        status: 'published',
        eventDate: '2020-05-01T10:00:00.000Z',
        title: { en: 'Past Published Event', gu: 'પૂર્ણ' },
        venue: { en: 'Umreth', gu: 'ઉમરેઠ' },
        description: { en: 'Past description', gu: 'વર્ણન' },
      },
      {
        _id: 'e3',
        slug: 'draft-evt',
        status: 'draft',
        eventDate: '2099-06-01T10:00:00.000Z',
        title: { en: 'Hidden Draft Event', gu: 'ડ્રાફ્ટ' },
      },
    ];

    renderWithLanguage(<EventsPage events={fixtureEvents} />);

    expect(screen.getByText('Future Published Event')).toBeInTheDocument();
    expect(screen.queryByText('Past Published Event')).not.toBeInTheDocument();
    expect(screen.queryByText('Hidden Draft Event')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Past Events/i }));
    expect(screen.getByText('Past Published Event')).toBeInTheDocument();
    expect(screen.queryByText('Future Published Event')).not.toBeInTheDocument();
  });

  it('opens and navigates GalleryLightbox with buttons and Escape key', () => {
    const albums = [
      { _id: 'alb1', status: 'published', title: { en: 'Sample Album', gu: 'નમૂનો આલ્બમ' } },
    ];
    const images = [
      { _id: 'img1', albumId: 'alb1', url: '/sample-1.jpg', caption: { en: 'Photo One', gu: '૧' } },
      { _id: 'img2', albumId: 'alb1', url: '/sample-2.jpg', caption: { en: 'Photo Two', gu: '૨' } },
    ];

    renderWithLanguage(<GalleryPage albums={albums} images={images} />);

    fireEvent.click(screen.getByRole('button', { name: 'Photo One' }));
    expect(screen.getByRole('dialog', { name: 'Image lightbox viewer' })).toBeInTheDocument();
    expect(screen.getByText('1 of 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next photograph' }));
    expect(screen.getByText('2 of 2')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('validates ContactPage enquiry fields and never fakes backend submission', () => {
    renderWithLanguage(<ContactPage />);

    const submitDisabledBtn = screen.getByRole('button', {
      name: /Send Message \(Pending API\)/i,
    });
    expect(submitDisabledBtn).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Validate Form Fields' }));
    expect(screen.getByText('Please enter your full name.')).toBeInTheDocument();
    expect(screen.getByText('Please enter your email address.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Full Name/i), {
      target: { value: 'Test Visitor' },
    });
    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: 'visitor@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/Subject/i), {
      target: { value: 'Community Enquiry' },
    });
    fireEvent.change(screen.getByLabelText(/Message/i), {
      target: { value: 'Hello, checking form validation.' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Validate Form Fields' }));
    expect(
      screen.getByText(/All enquiry fields are valid. Live submission remains disabled/i)
    ).toBeInTheDocument();
  });

  it('keeps leadership and gallery empty by default while separating demo showcases', () => {
    renderWithLanguage(<PresidentsPage />);
    expect(
      screen.getByText('Presidential Archive Pending Verification')
    ).toBeInTheDocument();

    renderWithLanguage(<CommitteePage />);
    expect(
      screen.getByText('Committee Directory Pending Verification')
    ).toBeInTheDocument();

    renderWithLanguage(<GalleryPage />);
    expect(
      screen.getByText('Community Photo Gallery Coming Soon')
    ).toBeInTheDocument();

    renderWithLanguage(<EventsPage />);
    expect(screen.getByText('Upcoming Events (0)')).toBeInTheDocument();
    expect(
      screen.getByText('Illustrative Event Layout Previews')
    ).toBeInTheDocument();

    renderWithLanguage(<AnnouncementsPage />);
    expect(
      screen.getByText('Illustrative Demonstration Articles')
    ).toBeInTheDocument();
  });

  it('renders redesigned HomePage hero CTAs, quick-access localized links, explicit demo labels, and empty states', () => {
    renderWithLanguage(<HomePage />, '/en');

    const heroSection = screen.getByRole('region', {
      name: 'Shree Umreth Khadayta Mitra Mandal',
    });
    expect(within(heroSection).getByRole('link', { name: /About Us/i })).toHaveAttribute(
      'href',
      '/en/about'
    );
    expect(within(heroSection).getByRole('link', { name: 'Our Presidents' })).toHaveAttribute(
      'href',
      '/en/presidents'
    );

    const quickAccessNav = screen.getByRole('navigation', {
      name: 'Quick access navigation',
    });
    expect(within(quickAccessNav).getByRole('link', { name: /Our Community/i })).toHaveAttribute(
      'href',
      '/en/about'
    );
    expect(within(quickAccessNav).getByRole('link', { name: /Upcoming Events/i })).toHaveAttribute(
      'href',
      '/en/events'
    );
    expect(within(quickAccessNav).getByRole('link', { name: /Gallery/i })).toHaveAttribute(
      'href',
      '/en/gallery'
    );
    expect(within(quickAccessNav).getByRole('link', { name: /News & Updates/i })).toHaveAttribute(
      'href',
      '/en/announcements'
    );
    expect(within(quickAccessNav).getByRole('link', { name: /Get Involved/i })).toHaveAttribute(
      'href',
      '/en/contact'
    );

    expect(screen.getAllByText('Illustrative Demo').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Presidential Archive Pending Verification')).toBeInTheDocument();
    expect(screen.getByText('Community Photo Gallery Coming Soon')).toBeInTheDocument();
  });

  it('renders localized Gujarati Hero and Quick-Access routes on HomePage', () => {
    renderWithLanguage(<HomePage />, '/gu');

    const heroSection = screen.getByRole('region', {
      name: 'શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ',
    });
    expect(within(heroSection).getByRole('link', { name: /અમારા વિશે/ })).toHaveAttribute(
      'href',
      '/gu/about'
    );
    expect(within(heroSection).getByRole('link', { name: 'અમારા પ્રમુખો' })).toHaveAttribute(
      'href',
      '/gu/presidents'
    );

    const quickAccessNav = screen.getByRole('navigation', {
      name: 'ઝડપી નેવિગેશન',
    });
    expect(within(quickAccessNav).getByRole('link', { name: /અમારો સમાજ/ })).toHaveAttribute(
      'href',
      '/gu/about'
    );
    expect(within(quickAccessNav).getByRole('link', { name: /આગામી કાર્યક્રમો/ })).toHaveAttribute(
      'href',
      '/gu/events'
    );
    expect(within(quickAccessNav).getByRole('link', { name: /ફોટો ગેલેરી/ })).toHaveAttribute(
      'href',
      '/gu/gallery'
    );
    expect(within(quickAccessNav).getByRole('link', { name: /સમાચાર અને અપડેટ્સ/ })).toHaveAttribute(
      'href',
      '/gu/announcements'
    );
    expect(within(quickAccessNav).getByRole('link', { name: /સહભાગી થાઓ/ })).toHaveAttribute(
      'href',
      '/gu/contact'
    );
    expect(screen.getAllByText('નમૂનારૂપ દર્શન').length).toBeGreaterThanOrEqual(2);
  });

  it('prioritizes published CMS events, announcements, leadership, and gallery records over demo/empty states on HomePage', () => {
    const publishedEvents = [
      {
        _id: 'real-e1',
        slug: 'verified-milan-2099',
        status: 'published',
        eventDate: '2099-03-15T10:00:00.000Z',
        title: { en: 'Verified Annual Gathering', gu: 'પ્રમાણિત સ્નેહમિલન' },
        summary: { en: 'Official gathering notice.', gu: 'સત્તાવાર નોંધ.' },
      },
      {
        _id: 'draft-e2',
        slug: 'hidden-draft-event',
        status: 'draft',
        eventDate: '2099-04-01T10:00:00.000Z',
        title: { en: 'Hidden Draft Event', gu: 'ડ્રાફ્ટ કાર્યક્રમ' },
      },
    ];
    const publishedAnnouncements = [
      {
        _id: 'real-a1',
        slug: 'verified-circular',
        status: 'published',
        publishedAt: '2026-12-01T09:00:00.000Z',
        title: { en: 'Official Mandal Circular', gu: 'સત્તાવાર પરિપત્ર' },
        summary: { en: 'Published community notice.', gu: 'પ્રકાશિત જાહેરાત.' },
      },
    ];
    const publishedPersons = [
      {
        _id: 'real-p1',
        name: { en: 'Sample Verified Leader', gu: 'નમૂનારૂપ નેતા' },
        biography: { en: 'Sample bio.', gu: 'નમૂનારૂપ પરિચય.' },
      },
    ];
    const publishedTenures = [
      { _id: 'real-t1', personId: 'real-p1', fromYear: 2024, toYear: null, status: 'published' },
    ];
    const publishedAlbums = [
      { _id: 'real-alb1', status: 'published', title: { en: 'Official Album', gu: 'સત્તાવાર આલ્બમ' } },
    ];
    const publishedImages = [
      {
        _id: 'real-img1',
        albumId: 'real-alb1',
        url: '/official-sample-photo.jpg',
        caption: { en: 'Verified Event Photo', gu: 'પ્રમાણિત તસવીર' },
      },
    ];

    renderWithLanguage(
      <HomePage
        events={publishedEvents}
        announcements={publishedAnnouncements}
        persons={publishedPersons}
        tenures={publishedTenures}
        albums={publishedAlbums}
        images={publishedImages}
      />,
      '/en'
    );

    expect(screen.getByText('Verified Annual Gathering')).toBeInTheDocument();
    expect(screen.queryByText('Hidden Draft Event')).not.toBeInTheDocument();
    expect(screen.getByText('Official Mandal Circular')).toBeInTheDocument();
    expect(screen.getByText('Sample Verified Leader')).toBeInTheDocument();
    expect(screen.getByAltText('Verified Event Photo')).toBeInTheDocument();

    expect(screen.queryByText('Illustrative Demo')).not.toBeInTheDocument();
    expect(screen.queryByText('Annual Community Gathering (Illustrative Demo)')).not.toBeInTheDocument();
    expect(screen.queryByText('Community Photo Gallery Coming Soon')).not.toBeInTheDocument();
    expect(screen.queryByText('Presidential Archive Pending Verification')).not.toBeInTheDocument();
  });
});
