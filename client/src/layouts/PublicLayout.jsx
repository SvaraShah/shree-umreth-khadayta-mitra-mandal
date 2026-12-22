import { Outlet } from 'react-router-dom';
import { events } from '../data/content/mandalContent.js';
import { AnnouncementBar } from '../components/events/AnnouncementBar.jsx';
import { Footer } from '../components/layout/Footer.jsx';
import { Header } from '../components/layout/Header.jsx';

/**
 * Primary layout shell for all localized public pages.
 */
export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-ivory text-charcoal">
      <Header />
      <AnnouncementBar events={events} />
      <main id="main-content" className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
