import {
  PENDING_VERIFICATION_TEXT,
  siteSettings as staticSiteSettings,
} from '../data/content/mandalContent.js';

export const DEFAULT_SECTION_ORDER = Object.freeze([
  'leadership',
  'events',
  'announcements',
  'gallery',
  'contactSummary',
]);

export const DEFAULT_MANDAL_NAME = Object.freeze({
  en: 'Shree Umreth Khadayta Mitra Mandal',
  gu: 'શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ',
});

export function isDemoFallbackEnabled() {
  return import.meta.env.VITE_ENABLE_PUBLIC_DEMO_FALLBACK === 'true';
}

export const DEFAULT_PUBLIC_SETTINGS = Object.freeze({
  mandalName: DEFAULT_MANDAL_NAME,
  tagline: {
    en: 'Preserving Heritage · Strengthening Bonds · Serving Our Community',
    gu: 'વારસાનું જતન · સહિયારા બંધન · સમાજ સેવા',
  },
  establishmentYear: PENDING_VERIFICATION_TEXT,
  officialLogo: {
    url: staticSiteSettings.officialLogoUrl,
    alt: { ...DEFAULT_MANDAL_NAME },
    isCmsUploaded: false,
  },
  heroBanner: {
    url: staticSiteSettings.heroImageUrl,
    alt: { en: '', gu: '' },
    isCmsUploaded: false,
  },
  aboutImage: {
    url: staticSiteSettings.aboutImageUrl,
    alt: { en: '', gu: '' },
    isCmsUploaded: false,
  },
  bannerImages: {
    heritage: {
      url: staticSiteSettings.bannerImages.heritage,
      alt: { en: '', gu: '' },
      isCmsUploaded: false,
    },
    diyas: {
      url: staticSiteSettings.bannerImages.diyas,
      alt: { en: '', gu: '' },
      isCmsUploaded: false,
    },
  },
  decorativeImages: staticSiteSettings.decorativeImages,
  contact: {
    address: staticSiteSettings.contact.address,
    phone: staticSiteSettings.contact.phone,
    email: staticSiteSettings.contact.email,
    officeHours: staticSiteSettings.contact.officeHours,
    googleMapsUrl: staticSiteSettings.contact.googleMapsUrl,
    socialLinks: staticSiteSettings.contact.socialLinks,
  },
  homepage: {
    heroEyebrow: { en: '', gu: '' },
    heroTitle: { en: '', gu: '' },
    heroSubtitle: { en: '', gu: '' },
    heroPrimaryCtaLabel: { en: '', gu: '' },
    heroSecondaryCtaLabel: { en: '', gu: '' },
    introEyebrow: { en: '', gu: '' },
    introTitle: { en: '', gu: '' },
    introDescription: { en: '', gu: '' },
    valuesEyebrow: { en: '', gu: '' },
    valuesTitle: { en: '', gu: '' },
    valuesDescription: { en: '', gu: '' },
    sectionsVisibility: {
      leadership: true,
      events: true,
      announcements: true,
      gallery: true,
      contactSummary: true,
    },
    sectionOrder: [...DEFAULT_SECTION_ORDER],
  },
  seo: {
    defaultMetaTitle: { en: '', gu: '' },
    defaultMetaDescription: { en: '', gu: '' },
    keywords: { en: '', gu: '' },
    ogImage: { url: null, alt: { en: '', gu: '' }, isCmsUploaded: false },
  },
});

function pickNonEmptyBilingual(incoming, fallback) {
  const en =
    typeof incoming?.en === 'string' && incoming.en.trim()
      ? incoming.en.trim()
      : fallback?.en || '';
  const gu =
    typeof incoming?.gu === 'string' && incoming.gu.trim()
      ? incoming.gu.trim()
      : fallback?.gu || '';
  return { en, gu };
}

function mergePublicMediaSlot(incomingSlot, fallbackSlot) {
  const cmsUrl =
    typeof incomingSlot?.url === 'string' && incomingSlot.url.trim()
      ? incomingSlot.url.trim()
      : '';
  const url = cmsUrl || fallbackSlot.url;

  return {
    url,
    isCmsUploaded: Boolean(cmsUrl),
    alt: {
      en:
        typeof incomingSlot?.alt?.en === 'string' && incomingSlot.alt.en.trim()
          ? incomingSlot.alt.en.trim()
          : fallbackSlot.alt?.en || '',
      gu:
        typeof incomingSlot?.alt?.gu === 'string' && incomingSlot.alt.gu.trim()
          ? incomingSlot.alt.gu.trim()
          : fallbackSlot.alt?.gu || '',
    },
  };
}

export function normalizePublicSettings(apiSettings) {
  if (!apiSettings || typeof apiSettings !== 'object') {
    return DEFAULT_PUBLIC_SETTINGS;
  }

  const contact = apiSettings.contact || {};
  const emailRaw =
    typeof contact.email === 'string' && contact.email.trim()
      ? contact.email.trim()
      : null;

  return {
    mandalName: pickNonEmptyBilingual(
      apiSettings.mandalName,
      DEFAULT_PUBLIC_SETTINGS.mandalName
    ),
    tagline: pickNonEmptyBilingual(
      apiSettings.tagline,
      DEFAULT_PUBLIC_SETTINGS.tagline
    ),
    establishmentYear:
      apiSettings.establishmentYear?.en || apiSettings.establishmentYear?.gu
        ? {
            en: apiSettings.establishmentYear?.en || '',
            gu: apiSettings.establishmentYear?.gu || '',
          }
        : PENDING_VERIFICATION_TEXT,
    officialLogo: mergePublicMediaSlot(
      apiSettings.officialLogo,
      DEFAULT_PUBLIC_SETTINGS.officialLogo
    ),
    heroBanner: mergePublicMediaSlot(
      apiSettings.heroBanner,
      DEFAULT_PUBLIC_SETTINGS.heroBanner
    ),
    aboutImage: mergePublicMediaSlot(
      apiSettings.aboutImage,
      DEFAULT_PUBLIC_SETTINGS.aboutImage
    ),
    bannerImages: {
      heritage: mergePublicMediaSlot(
        apiSettings.bannerImages?.heritage,
        DEFAULT_PUBLIC_SETTINGS.bannerImages.heritage
      ),
      diyas: mergePublicMediaSlot(
        apiSettings.bannerImages?.diyas,
        DEFAULT_PUBLIC_SETTINGS.bannerImages.diyas
      ),
    },
    decorativeImages: DEFAULT_PUBLIC_SETTINGS.decorativeImages,
    contact: {
      address: pickNonEmptyBilingual(
        contact.address,
        PENDING_VERIFICATION_TEXT
      ),
      phone: pickNonEmptyBilingual(contact.phone, PENDING_VERIFICATION_TEXT),
      email: emailRaw
        ? { en: emailRaw, gu: emailRaw }
        : PENDING_VERIFICATION_TEXT,
      officeHours: pickNonEmptyBilingual(
        contact.officeHours,
        PENDING_VERIFICATION_TEXT
      ),
      googleMapsUrl:
        typeof contact.googleMapsUrl === 'string' && contact.googleMapsUrl.trim()
          ? contact.googleMapsUrl.trim()
          : null,
      socialLinks: Array.isArray(contact.socialLinks)
        ? contact.socialLinks.filter((item) => item?.label && item?.url)
        : [],
    },
    homepage: (() => {
      const hp = apiSettings.homepage || {};
      const vis = hp.sectionsVisibility || {};
      const rawOrder = Array.isArray(hp.sectionOrder) ? hp.sectionOrder : [];
      const order = rawOrder.filter((k) => DEFAULT_SECTION_ORDER.includes(k));
      for (const k of DEFAULT_SECTION_ORDER) {
        if (!order.includes(k)) order.push(k);
      }
      return {
        heroEyebrow: hp.heroEyebrow || { en: '', gu: '' },
        heroTitle: hp.heroTitle || { en: '', gu: '' },
        heroSubtitle: hp.heroSubtitle || { en: '', gu: '' },
        heroPrimaryCtaLabel: hp.heroPrimaryCtaLabel || { en: '', gu: '' },
        heroSecondaryCtaLabel: hp.heroSecondaryCtaLabel || { en: '', gu: '' },
        introEyebrow: hp.introEyebrow || { en: '', gu: '' },
        introTitle: hp.introTitle || { en: '', gu: '' },
        introDescription: hp.introDescription || { en: '', gu: '' },
        valuesEyebrow: hp.valuesEyebrow || { en: '', gu: '' },
        valuesTitle: hp.valuesTitle || { en: '', gu: '' },
        valuesDescription: hp.valuesDescription || { en: '', gu: '' },
        sectionsVisibility: {
          leadership: vis.leadership !== false,
          events: vis.events !== false,
          announcements: vis.announcements !== false,
          gallery: vis.gallery !== false,
          contactSummary: vis.contactSummary !== false,
        },
        sectionOrder: order,
      };
    })(),
    seo: {
      defaultMetaTitle: apiSettings.seo?.defaultMetaTitle || { en: '', gu: '' },
      defaultMetaDescription:
        apiSettings.seo?.defaultMetaDescription || { en: '', gu: '' },
      keywords: apiSettings.seo?.keywords || { en: '', gu: '' },
      ogImage: mergePublicMediaSlot(
        apiSettings.seo?.ogImage,
        DEFAULT_PUBLIC_SETTINGS.seo.ogImage
      ),
    },
  };
}

export function normalizePublicPage(apiPage) {
  if (!apiPage || typeof apiPage !== 'object') return null;

  const estEn = apiPage.establishmentYear?.en || null;
  const estGu = apiPage.establishmentYear?.gu || null;

  return {
    slug: apiPage.slug || '',
    title: apiPage.title || { en: '', gu: '' },
    subtitle: apiPage.subtitle || { en: '', gu: '' },
    introduction: apiPage.introduction || { en: '', gu: '' },
    history: apiPage.history || { en: '', gu: '' },
    establishmentYear:
      estEn || estGu
        ? { en: estEn || '', gu: estGu || '' }
        : PENDING_VERIFICATION_TEXT,
    hasVerifiedEstablishmentYear: Boolean(estEn || estGu),
    vision: apiPage.vision || { en: '', gu: '' },
    mission: apiPage.mission || { en: '', gu: '' },
    values: apiPage.values || { en: '', gu: '' },
    initiatives: Array.isArray(apiPage.initiatives)
      ? apiPage.initiatives.map((item, index) => ({
          id: item?.key || item?.id || `initiative-${index}`,
          title: item?.title || { en: '', gu: '' },
          description: item?.description || { en: '', gu: '' },
        }))
      : [],
    seo: {
      metaTitle: apiPage.seo?.metaTitle || { en: '', gu: '' },
      metaDescription: apiPage.seo?.metaDescription || { en: '', gu: '' },
      ogImage: {
        url: apiPage.seo?.ogImage?.url || null,
        alt: apiPage.seo?.ogImage?.alt || { en: '', gu: '' },
      },
    },
    publishedAt: apiPage.publishedAt || null,
  };
}
