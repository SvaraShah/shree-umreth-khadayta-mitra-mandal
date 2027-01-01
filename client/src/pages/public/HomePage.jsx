import { usePublicSite } from '../../context/PublicSiteContext.jsx';
import { SeoHead } from '../../components/common/SeoHead.jsx';
import { HomeHero } from '../../components/home/HomeHero.jsx';
import { HomeQuickAccessStrip } from '../../components/home/HomeQuickAccessStrip.jsx';
import {
  HomeCommunityIntroSection,
  HomeLeadershipSection,
  HomeValuesSection,
} from '../../components/home/HomeSections.jsx';
import {
  HomeAnnouncementsPreviewSection,
  HomeEngagementCtaSection,
  HomeEventsPreviewSection,
  HomeGalleryHighlightSection,
} from '../../components/home/HomeShowcaseSections.jsx';

const DEFAULT_ORDER = [
  'leadership',
  'events',
  'announcements',
  'gallery',
  'contactSummary',
];

export default function HomePage({
  persons,
  tenures,
  memberships,
  term,
  events,
  announcements,
  albums,
  images,
}) {
  const { settings } = usePublicSite();
  const vis = settings.homepage?.sectionsVisibility || {};
  const order =
    Array.isArray(settings.homepage?.sectionOrder) &&
    settings.homepage.sectionOrder.length > 0
      ? settings.homepage.sectionOrder
      : DEFAULT_ORDER;

  const renderSection = (key) => {
    if (vis[key] === false) return null;
    switch (key) {
      case 'leadership':
        return (
          <HomeLeadershipSection
            key="leadership"
            persons={persons}
            tenures={tenures}
            memberships={memberships}
            term={term}
          />
        );
      case 'events':
        return <HomeEventsPreviewSection key="events" events={events} />;
      case 'announcements':
        return (
          <HomeAnnouncementsPreviewSection
            key="announcements"
            announcements={announcements}
          />
        );
      case 'gallery':
        return (
          <HomeGalleryHighlightSection
            key="gallery"
            albums={albums}
            images={images}
          />
        );
      case 'contactSummary':
        return <HomeEngagementCtaSection key="contactSummary" />;
      default:
        return null;
    }
  };

  return (
    <>
      <SeoHead />
      <HomeHero />
      <HomeQuickAccessStrip />
      <HomeCommunityIntroSection />
      <HomeValuesSection />
      {order.map(renderSection)}
    </>
  );
}
