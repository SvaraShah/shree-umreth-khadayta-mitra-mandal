import { HomeHero } from '../../components/home/HomeHero.jsx';
import {
  HomeContactSummarySection,
  HomeHighlightsSection,
  HomeLeadershipSection,
  HomeWelcomeSection,
} from '../../components/home/HomeSections.jsx';

export default function HomePage() {
  return (
    <>
      <HomeHero />
      <HomeWelcomeSection />
      <HomeHighlightsSection />
      <HomeLeadershipSection />
      <HomeContactSummarySection />
    </>
  );
}
