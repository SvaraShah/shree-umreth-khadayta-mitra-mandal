import { useState } from 'react';
import { CommunityCtaSection } from '../../components/common/CommunityCtaSection.jsx';
import { PageBanner } from '../../components/common/PageBanner.jsx';
import { EventCard } from '../../components/events/EventCard.jsx';
import { Container } from '../../components/ui/Container.jsx';
import { Section } from '../../components/ui/Section.jsx';
import { SectionHeading } from '../../components/ui/SectionHeading.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { demoEvents } from '../../data/content/demoShowcaseContent.js';
import {
  events as defaultEvents,
  siteSettings,
} from '../../data/content/mandalContent.js';
import { cn } from '../../utils/cn.js';
import {
  getPastPublishedEvents,
  getUpcomingPublishedEvents,
} from '../../utils/eventsAdapter.js';

export default function EventsPage({ events = defaultEvents }) {
  const { language, isGujarati, t, toLocalizedPath } = useLanguage();
  const [activeTab, setActiveTab] = useState('upcoming');

  const upcomingEvents = getUpcomingPublishedEvents(events);
  const pastEvents = getPastPublishedEvents(events);
  const visibleEvents = activeTab === 'upcoming' ? upcomingEvents : pastEvents;
  const hasAnyRealEvents = upcomingEvents.length > 0 || pastEvents.length > 0;

  return (
    <>
      <PageBanner
        title={t('events.title')}
        subtitle={t('events.subtitle')}
        backgroundImage={siteSettings.bannerImages.diyas}
        lang={language}
        breadcrumbs={[
          { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
          { label: t('events.title') },
        ]}
      />

      <Section variant="ivory" spacing="lg">
        <Container>
          <div
            role="tablist"
            aria-label={t('events.title')}
            className="flex flex-wrap justify-center gap-3 border-b border-bronze/25 pb-6"
          >
            <button
              type="button"
              role="tab"
              id="tab-upcoming"
              aria-selected={activeTab === 'upcoming'}
              aria-controls="panel-events"
              onClick={() => setActiveTab('upcoming')}
              className={cn(
                'min-h-11 rounded-sm border px-5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy',
                isGujarati && 'font-gujarati-body',
                activeTab === 'upcoming'
                  ? 'border-burgundy bg-burgundy text-ivory'
                  : 'border-bronze/40 bg-ivory-surface text-charcoal hover:border-burgundy hover:text-burgundy'
              )}
            >
              {t('events.upcomingTab')} ({upcomingEvents.length})
            </button>

            <button
              type="button"
              role="tab"
              id="tab-past"
              aria-selected={activeTab === 'past'}
              aria-controls="panel-events"
              onClick={() => setActiveTab('past')}
              className={cn(
                'min-h-11 rounded-sm border px-5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy',
                isGujarati && 'font-gujarati-body',
                activeTab === 'past'
                  ? 'border-burgundy bg-burgundy text-ivory'
                  : 'border-bronze/40 bg-ivory-surface text-charcoal hover:border-burgundy hover:text-burgundy'
              )}
            >
              {t('events.pastTab')} ({pastEvents.length})
            </button>
          </div>

          <div
            id="panel-events"
            role="tabpanel"
            aria-labelledby={activeTab === 'upcoming' ? 'tab-upcoming' : 'tab-past'}
            className="mt-8 space-y-6"
          >
            {visibleEvents.length === 0 ? (
              <StatusState
                variant="empty"
                title={
                  activeTab === 'upcoming'
                    ? t('events.emptyUpcomingTitle')
                    : t('events.emptyPastTitle')
                }
                message={
                  activeTab === 'upcoming'
                    ? t('events.emptyUpcomingMessage')
                    : t('events.emptyPastMessage')
                }
                lang={language}
                className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
              />
            ) : (
              visibleEvents.map((event) => (
                <EventCard
                  key={event._id || event.slug}
                  event={event}
                  isUpcoming={activeTab === 'upcoming'}
                />
              ))
            )}
          </div>
        </Container>
      </Section>

      {!hasAnyRealEvents && demoEvents.length > 0 && (
        <Section variant="sandstone" spacing="lg" bordered>
          <Container className="space-y-6">
            <SectionHeading
              eyebrow={t('common.demoBadge')}
              title={t('events.demoSectionTitle')}
              description={t('events.demoSectionNotice')}
              lang={language}
            />

            <div className="space-y-6">
              {demoEvents.map((event) => (
                <EventCard key={event._id} event={event} isUpcoming={false} />
              ))}
            </div>
          </Container>
        </Section>
      )}

      <CommunityCtaSection
        variant={!hasAnyRealEvents && demoEvents.length > 0 ? 'ivory' : 'sandstone'}
        bordered={hasAnyRealEvents || demoEvents.length === 0}
        eyebrow={t('home.eventsSection.eyebrow')}
        title={t('events.ctaTitle')}
        description={t('events.ctaDescription')}
        primaryAction={{
          to: toLocalizedPath('/gallery'),
          label: t('home.galleryHighlight.viewGallery'),
        }}
        secondaryAction={{
          to: toLocalizedPath('/contact'),
          label: t('about.ctaContact'),
        }}
      />
    </>
  );
}
