import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { aboutPageContent as defaultAboutPageContent } from '../data/content/mandalContent.js';
import {
  fetchPublicAnnouncements,
  fetchPublicEvents,
  fetchPublicGallery,
} from '../services/communityContentService.js';
import { isRequestCanceled } from '../services/dashboardService.js';
import {
  fetchPublicCommittee,
  fetchPublicPresidents,
} from '../services/leadershipService.js';
import { fetchPublicPageBySlug } from '../services/pagesService.js';
import { fetchPublicSettings } from '../services/settingsService.js';
import {
  DEFAULT_PUBLIC_SETTINGS,
  isDemoFallbackEnabled,
  normalizePublicPage,
  normalizePublicSettings,
} from '../utils/publicSiteNormalizers.js';

const INITIAL_LOADING_STATES = Object.freeze({
  settings: 'loading',
  aboutPage: 'loading',
  presidents: 'loading',
  committee: 'loading',
  gallery: 'loading',
  events: 'loading',
  announcements: 'loading',
});

const INITIAL_ERRORS = Object.freeze({
  settings: null,
  aboutPage: null,
  presidents: null,
  committee: null,
  gallery: null,
  events: null,
  announcements: null,
});

const FALLBACK_CONTEXT_VALUE = Object.freeze({
  isProviderMounted: false,
  allowDemoFallback: true,
  settings: DEFAULT_PUBLIC_SETTINGS,
  aboutPage: defaultAboutPageContent,
  aboutPageStatus: 'fallback',
  presidentsData: { persons: [], tenures: [], currentPresident: null },
  committeeData: { term: null, members: [], persons: [] },
  galleryData: { albums: [], images: [] },
  events: [],
  announcements: [],
  moduleStates: Object.freeze({
    settings: 'fallback',
    aboutPage: 'fallback',
    presidents: 'empty',
    committee: 'empty',
    gallery: 'empty',
    events: 'empty',
    announcements: 'empty',
  }),
  moduleErrors: INITIAL_ERRORS,
  isLoading: false,
  reloadPublicSite: async () => {},
});

const PublicSiteContext = createContext(FALLBACK_CONTEXT_VALUE);

function getSafeErrorMessage(error) {
  if (typeof error?.message === 'string' && error.message.trim()) {
    return error.message.trim();
  }
  return 'Request failed';
}

/**
 * Provides hydrated public site settings and published CMS module data
 * with explicit per-module loading, empty, error, and unpublished states.
 */
export function PublicSiteProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_PUBLIC_SETTINGS);
  const [aboutPage, setAboutPage] = useState(null);
  const [aboutPageStatus, setAboutPageStatus] = useState('loading');
  const [presidentsData, setPresidentsData] = useState({
    persons: [],
    tenures: [],
    currentPresident: null,
  });
  const [committeeData, setCommitteeData] = useState({
    term: null,
    members: [],
    persons: [],
  });
  const [galleryData, setGalleryData] = useState({
    albums: [],
    images: [],
  });
  const [events, setEvents] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [moduleStates, setModuleStates] = useState(INITIAL_LOADING_STATES);
  const [moduleErrors, setModuleErrors] = useState(INITIAL_ERRORS);
  const [isLoading, setIsLoading] = useState(true);

  const isMountedRef = useRef(true);
  const abortRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const loadPublicSite = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setAboutPageStatus('loading');
    setModuleStates(INITIAL_LOADING_STATES);
    setModuleErrors(INITIAL_ERRORS);

    const [
      settingsResult,
      aboutResult,
      presidentsResult,
      committeeResult,
      galleryResult,
      eventsResult,
      announcementsResult,
    ] = await Promise.allSettled([
      fetchPublicSettings({ signal: controller.signal }),
      fetchPublicPageBySlug('about', { signal: controller.signal }),
      fetchPublicPresidents({ signal: controller.signal }),
      fetchPublicCommittee({ signal: controller.signal }),
      fetchPublicGallery({ signal: controller.signal }),
      fetchPublicEvents({ signal: controller.signal }),
      fetchPublicAnnouncements({ signal: controller.signal }),
    ]);

    if (!isMountedRef.current || abortRef.current !== controller) {
      return;
    }

    const nextStates = { ...INITIAL_LOADING_STATES };
    const nextErrors = { ...INITIAL_ERRORS };

    if (
      settingsResult.status === 'fulfilled' &&
      settingsResult.value?.data?.settings
    ) {
      setSettings(normalizePublicSettings(settingsResult.value.data.settings));
      nextStates.settings = 'success';
    } else {
      const error =
        settingsResult.status === 'rejected' ? settingsResult.reason : null;
      if (!isRequestCanceled(error)) {
        nextStates.settings = 'error';
        nextErrors.settings = getSafeErrorMessage(error);
      }
    }

    if (
      presidentsResult.status === 'fulfilled' &&
      presidentsResult.value?.data
    ) {
      const d = presidentsResult.value.data;
      const persons = Array.isArray(d.persons) ? d.persons : [];
      const tenures = Array.isArray(d.tenures) ? d.tenures : [];
      setPresidentsData({
        persons,
        tenures,
        currentPresident: d.currentPresident || null,
      });
      nextStates.presidents = tenures.length > 0 ? 'success' : 'empty';
    } else {
      const error =
        presidentsResult.status === 'rejected' ? presidentsResult.reason : null;
      if (!isRequestCanceled(error)) {
        setPresidentsData({ persons: [], tenures: [], currentPresident: null });
        nextStates.presidents = 'error';
        nextErrors.presidents = getSafeErrorMessage(error);
      }
    }

    if (committeeResult.status === 'fulfilled' && committeeResult.value?.data) {
      const d = committeeResult.value.data;
      const members = Array.isArray(d.members) ? d.members : [];
      const persons = Array.isArray(d.persons) ? d.persons : [];
      setCommitteeData({
        term: d.term || null,
        members,
        persons,
      });
      nextStates.committee = members.length > 0 || d.term ? 'success' : 'empty';
    } else {
      const error =
        committeeResult.status === 'rejected' ? committeeResult.reason : null;
      if (!isRequestCanceled(error)) {
        setCommitteeData({ term: null, members: [], persons: [] });
        nextStates.committee = 'error';
        nextErrors.committee = getSafeErrorMessage(error);
      }
    }

    if (galleryResult.status === 'fulfilled' && galleryResult.value?.data) {
      const d = galleryResult.value.data;
      const albums = Array.isArray(d.albums) ? d.albums : [];
      const images = Array.isArray(d.images) ? d.images : [];
      setGalleryData({ albums, images });
      nextStates.gallery = albums.length > 0 ? 'success' : 'empty';
    } else {
      const error =
        galleryResult.status === 'rejected' ? galleryResult.reason : null;
      if (!isRequestCanceled(error)) {
        setGalleryData({ albums: [], images: [] });
        nextStates.gallery = 'error';
        nextErrors.gallery = getSafeErrorMessage(error);
      }
    }

    if (
      eventsResult.status === 'fulfilled' &&
      Array.isArray(eventsResult.value?.data?.events)
    ) {
      const list = eventsResult.value.data.events;
      setEvents(list);
      nextStates.events = list.length > 0 ? 'success' : 'empty';
    } else {
      const error =
        eventsResult.status === 'rejected' ? eventsResult.reason : null;
      if (!isRequestCanceled(error)) {
        setEvents([]);
        nextStates.events = 'error';
        nextErrors.events = getSafeErrorMessage(error);
      }
    }

    if (
      announcementsResult.status === 'fulfilled' &&
      Array.isArray(announcementsResult.value?.data?.announcements)
    ) {
      const list = announcementsResult.value.data.announcements;
      setAnnouncements(list);
      nextStates.announcements = list.length > 0 ? 'success' : 'empty';
    } else {
      const error =
        announcementsResult.status === 'rejected'
          ? announcementsResult.reason
          : null;
      if (!isRequestCanceled(error)) {
        setAnnouncements([]);
        nextStates.announcements = 'error';
        nextErrors.announcements = getSafeErrorMessage(error);
      }
    }

    if (aboutResult.status === 'fulfilled' && aboutResult.value?.data?.page) {
      setAboutPage(normalizePublicPage(aboutResult.value.data.page));
      setAboutPageStatus('published');
      nextStates.aboutPage = 'published';
    } else if (aboutResult.status === 'rejected') {
      const error = aboutResult.reason;
      if (!isRequestCanceled(error)) {
        if (error?.status === 404) {
          setAboutPage(null);
          setAboutPageStatus('unpublished');
          nextStates.aboutPage = 'unpublished';
        } else {
          setAboutPage(defaultAboutPageContent);
          setAboutPageStatus('fallback');
          nextStates.aboutPage = 'fallback';
          nextErrors.aboutPage = getSafeErrorMessage(error);
        }
      }
    } else {
      setAboutPage(defaultAboutPageContent);
      setAboutPageStatus('fallback');
      nextStates.aboutPage = 'fallback';
    }

    setModuleStates(nextStates);
    setModuleErrors(nextErrors);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadPublicSite();
  }, [loadPublicSite]);

  const allowDemoFallback = isDemoFallbackEnabled();

  const contextValue = useMemo(
    () => ({
      isProviderMounted: true,
      allowDemoFallback,
      settings,
      aboutPage,
      aboutPageStatus,
      presidentsData,
      committeeData,
      galleryData,
      events,
      announcements,
      moduleStates,
      moduleErrors,
      isLoading,
      reloadPublicSite: loadPublicSite,
    }),
    [
      aboutPage,
      aboutPageStatus,
      allowDemoFallback,
      announcements,
      committeeData,
      events,
      galleryData,
      isLoading,
      loadPublicSite,
      moduleErrors,
      moduleStates,
      presidentsData,
      settings,
    ]
  );

  return (
    <PublicSiteContext.Provider value={contextValue}>
      {children}
    </PublicSiteContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePublicSite() {
  return useContext(PublicSiteContext);
}
