import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../../../context/LanguageContext.jsx';
import {
  getPastPublishedEvents,
  getUpcomingPublishedEvents,
  parseEventDate,
} from '../../../utils/eventsAdapter.js';
import { AnnouncementBar } from '../AnnouncementBar.jsx';

const FUTURE_DATE_1 = '2099-02-15T10:00:00.000Z';
const FUTURE_DATE_2 = '2099-04-20T10:00:00.000Z';
const PAST_DATE = '2020-01-10T10:00:00.000Z';

const FIXTURE_EVENTS = [
  {
    _id: 'evt-upcoming-1',
    slug: 'fixture-gathering-1',
    status: 'published',
    eventDate: FUTURE_DATE_1,
    title: { en: 'Fixture Upcoming Gathering 1', gu: 'નમૂનો આગામી કાર્યક્રમ ૧' },
    venue: { en: 'Umreth', gu: 'ઉમરેઠ' },
  },
  {
    _id: 'evt-upcoming-2',
    slug: 'fixture-gathering-2',
    status: 'published',
    eventDate: FUTURE_DATE_2,
    title: { en: 'Fixture Upcoming Gathering 2', gu: 'નમૂનો આગામી કાર્યક્રમ ૨' },
    venue: { en: 'Umreth', gu: 'ઉમરેઠ' },
  },
  {
    _id: 'evt-past',
    slug: 'fixture-past-event',
    status: 'published',
    eventDate: PAST_DATE,
    title: { en: 'Fixture Past Event', gu: 'નમૂનો જૂનો કાર્યક્રમ' },
  },
  {
    _id: 'evt-draft',
    slug: 'fixture-draft-event',
    status: 'draft',
    eventDate: FUTURE_DATE_1,
    title: { en: 'Fixture Draft Event', gu: 'નમૂનો ડ્રાફ્ટ કાર્યક્રમ' },
  },
];

function renderWithRouter(ui, initialEntry = '/en') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LanguageProvider>{ui}</LanguageProvider>
    </MemoryRouter>
  );
}

describe('AnnouncementBar', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('does not render when there are zero upcoming published events', () => {
    const { container } = renderWithRouter(<AnnouncementBar events={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('stays completely hidden when only past or unpublished events exist', () => {
    const nonEligible = FIXTURE_EVENTS.filter(
      (evt) => evt._id === 'evt-past' || evt._id === 'evt-draft'
    );
    const { container } = renderWithRouter(<AnnouncementBar events={nonEligible} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders a single upcoming published event without carousel controls and links to detail', () => {
    const single = [FIXTURE_EVENTS[0], FIXTURE_EVENTS[2], FIXTURE_EVENTS[3]];
    renderWithRouter(<AnnouncementBar events={single} />);

    const link = screen.getByRole('link', { name: 'Fixture Upcoming Gathering 1' });
    expect(link).toHaveAttribute('href', '/en/events/fixture-gathering-1');
    expect(screen.queryByRole('button', { name: 'Next announcement' })).not.toBeInTheDocument();
  });

  it('slides between multiple upcoming events, supports controls, hover pause, and keyboard', () => {
    const multiple = [FIXTURE_EVENTS[0], FIXTURE_EVENTS[1]];
    renderWithRouter(<AnnouncementBar events={multiple} intervalMs={3000} />);

    expect(screen.getByText('Fixture Upcoming Gathering 1')).toBeInTheDocument();
    expect(screen.getByText('1/2')).toBeInTheDocument();

    // Auto-slide advances after interval
    act(() => {
      vi.advanceTimersByTime(3100);
    });
    expect(screen.getByText('Fixture Upcoming Gathering 2')).toBeInTheDocument();
    expect(screen.getByText('2/2')).toBeInTheDocument();

    // Hover pauses automatic advancement
    const region = screen.getByRole('region', {
      name: 'Upcoming community event announcements',
    });
    fireEvent.mouseEnter(region);
    act(() => {
      vi.advanceTimersByTime(3500);
    });
    expect(screen.getByText('Fixture Upcoming Gathering 2')).toBeInTheDocument();
    fireEvent.mouseLeave(region);

    // Previous button & keyboard ArrowRight
    fireEvent.click(screen.getByRole('button', { name: 'Previous announcement' }));
    expect(screen.getByText('Fixture Upcoming Gathering 1')).toBeInTheDocument();

    fireEvent.keyDown(region, { key: 'ArrowRight' });
    expect(screen.getByText('Fixture Upcoming Gathering 2')).toBeInTheDocument();
  });

  it('renders localized Gujarati announcement text and link', () => {
    renderWithRouter(<AnnouncementBar events={[FIXTURE_EVENTS[0]]} />, '/gu');

    const link = screen.getByRole('link', { name: 'નમૂનો આગામી કાર્યક્રમ ૧' });
    expect(link).toHaveAttribute('href', '/gu/events/fixture-gathering-1');
  });

  it('parses date-only ISO strings in local calendar time without UTC day shift', () => {
    const parsedSameDay = parseEventDate('2026-12-22');
    expect(parsedSameDay).not.toBeNull();
    expect(parsedSameDay.getFullYear()).toBe(2026);
    expect(parsedSameDay.getMonth()).toBe(11);
    expect(parsedSameDay.getDate()).toBe(22);

    expect(parseEventDate('2026-02-30')).toBeNull();

    const refLateEvening = new Date(2026, 11, 22, 23, 30, 0);
    const sameDayEvt = {
      _id: 'evt-today',
      slug: 'today-event',
      status: 'published',
      eventDate: '2026-12-22',
      title: { en: 'Same Day Event', gu: 'આજનો કાર્યક્રમ' },
    };
    const yesterdayEvt = {
      _id: 'evt-yesterday',
      slug: 'yesterday-event',
      status: 'published',
      eventDate: '2026-12-21',
      title: { en: 'Yesterday Event', gu: 'ગઈકાલનો કાર્યક્રમ' },
    };

    expect(
      getUpcomingPublishedEvents([sameDayEvt, yesterdayEvt], refLateEvening).map((e) => e._id)
    ).toEqual(['evt-today']);
    expect(
      getPastPublishedEvents([sameDayEvt, yesterdayEvt], refLateEvening).map((e) => e._id)
    ).toEqual(['evt-yesterday']);
  });
});
