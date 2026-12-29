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
  return (
    <>
      <HomeHero />
      <HomeQuickAccessStrip />
      <HomeCommunityIntroSection />
      <HomeValuesSection />
      <HomeLeadershipSection
        persons={persons}
        tenures={tenures}
        memberships={memberships}
        term={term}
      />
      <HomeEventsPreviewSection events={events} />
      <HomeAnnouncementsPreviewSection announcements={announcements} />
      <HomeGalleryHighlightSection albums={albums} images={images} />
      <HomeEngagementCtaSection />
    </>
  );
}
