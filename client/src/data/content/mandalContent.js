import { siteVisualAssets } from '../../assets/images/index.js';

/**
 * Centralized Phase 2 production content adapter aligned with Phase 3+ MongoDB schemas.
 *
 * STRICT NON-FABRICATION POLICY (AGENTS.md Section 2.1):
 * No fake community history, establishment year, presidents, committee members,
 * real events, real announcements, gallery photos, addresses, phone numbers, or emails
 * are invented here. Dynamic collections remain empty until verified data is published
 * through the Admin CMS/API.
 */

export const PENDING_VERIFICATION_TEXT = {
  en: 'Pending official verification from the Mandal',
  gu: 'મંડળ તરફથી સત્તાવાર ચકાસણી બાકી',
};

export const siteSettings = {
  officialLogoUrl: siteVisualAssets.officialLogo,
  heroImageUrl: siteVisualAssets.heroMandap,
  aboutImageUrl: siteVisualAssets.aboutCourtyard,
  bannerImages: {
    heritage: siteVisualAssets.sandstoneBanner,
    diyas: siteVisualAssets.diyasBanner,
  },
  decorativeImages: {
    skylineEtching: siteVisualAssets.heritageSkylineEtching,
  },
  contact: {
    address: PENDING_VERIFICATION_TEXT,
    phone: PENDING_VERIFICATION_TEXT,
    email: PENDING_VERIFICATION_TEXT,
    officeHours: PENDING_VERIFICATION_TEXT,
    googleMapsUrl: null,
    socialLinks: [],
  },
};

export const aboutPageContent = {
  introduction: {
    en: 'Shree Umreth Khadayta Mitra Mandal serves as the official community platform connecting members, preserving shared heritage, and supporting cultural and social welfare initiatives.',
    gu: 'શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ સમાજના સભ્યોને જોડતું, સહિયારા વારસાનું જતન કરતું અને સાંસ્કૃતિક તેમજ સામાજિક કલ્યાણ પ્રવૃત્તિઓને પ્રોત્સાહન આપતું સત્તાવાર મંચ છે.',
  },
  history: {
    en: 'Verified historical records, founding milestones, and archival documentation will be published here once officially provided by the Mandal.',
    gu: 'મંડળ દ્વારા સત્તાવાર રીતે પૂરી પાડવામાં આવ્યા બાદ પ્રમાણિત ઇતિહાસ, સ્થાપનાના સીમાચિહ્નો અને દસ્તાવેજી માહિતી અહીં પ્રકાશિત કરવામાં આવશે.',
  },
  establishmentYear: PENDING_VERIFICATION_TEXT,
  vision: {
    en: 'A united, culturally rooted, and progressive Khadayta community supporting mutual growth across generations.',
    gu: 'પેઢીઓ વચ્ચે પરસ્પર વિકાસ અને સહકારને પ્રોત્સાહન આપતો એકજૂથ, સંસ્કારી અને પ્રગતિશીલ ખડાયતા સમાજ.',
  },
  mission: {
    en: 'To preserve community traditions, foster fellowship, document leadership history, and encourage social and educational welfare.',
    gu: 'સામાજિક પરંપરાઓનું જતન કરવું, ભાઈચારો વધારવો, નેતૃત્વનો ઇતિહાસ સાચવવો અને સામાજિક તેમજ શૈક્ષણિક કલ્યાણને વેગ આપવો.',
  },
  values: {
    en: 'Unity · Service · Heritage · Transparency · Community Welfare',
    gu: 'એકતા · સેવા · વારસો · પારદર્શિતા · સમાજ કલ્યાણ',
  },
  initiatives: [
    {
      id: 'cultural-gatherings',
      title: {
        en: 'Cultural & Social Gatherings',
        gu: 'સાંસ્કૃતિક અને સામાજિક સંમેલનો',
      },
      description: {
        en: 'Bringing families together through seasonal celebrations, traditional gatherings, and community fellowship. Official programme records will be published via the Admin Portal.',
        gu: 'ઉત્સવો, પરંપરાગત સંમેલનો અને સામાજિક ભાઈચારા દ્વારા પરિવારોને એકજૂથ કરવા. સત્તાવાર કાર્યક્રમોની વિગતો એડમિન પોર્ટલ દ્વારા પ્રકાશિત થશે.',
      },
    },
    {
      id: 'educational-support',
      title: {
        en: 'Education & Youth Initiatives',
        gu: 'શિક્ષણ અને યુવા પ્રવૃત્તિઓ',
      },
      description: {
        en: 'Encouraging educational excellence, youth participation, and community mentorship. Specific programme announcements will appear once verified.',
        gu: 'શૈક્ષણિક ઉત્કૃષ્ટતા, યુવા સહભાગિતા અને માર્ગદર્શનને પ્રોત્સાહન. પ્રમાણિત કાર્યક્રમોની જાહેરાત સમયસર પ્રકાશિત કરવામાં આવશે.',
      },
    },
    {
      id: 'community-archive',
      title: {
        en: 'Digital Heritage & Leadership Archive',
        gu: 'ડિજિટલ વારસો અને નેતૃત્વ સંગ્રહ',
      },
      description: {
        en: 'Preserving presidential history, executive committee terms, and authentic community photography for future generations.',
        gu: 'ભવિષ્યની પેઢીઓ માટે પ્રમુખોનો ઇતિહાસ, કારોબારી સમિતિના કાર્યકાળ અને સામાજિક તસવીરોનું સત્તાવાર જતન.',
      },
    },
  ],
};

/**
 * Persons + PresidentTenures mirror AGENTS.md Section 8.
 * Intentionally empty until verified leadership records are provided by the Mandal.
 */
export const persons = [];
export const presidentTenures = [];

/**
 * CommitteeTerm + CommitteeMemberships.
 * Intentionally empty until verified committee records are provided by the Mandal.
 */
export const currentCommitteeTerm = null;
export const committeeMemberships = [];

/**
 * Real CMS Events, GalleryAlbums, GalleryImages, and Announcements.
 * Intentionally empty until published via Phase 3–6 backend APIs.
 */
export const events = [];
export const galleryAlbums = [];
export const galleryImages = [];
export const announcements = [];

/**
 * Joins Person records with PresidentTenures, grouping multiple tenures under one person
 * while returning chronological timeline entries.
 */
export function getPublishedPresidentsData(personList = persons, tenureList = presidentTenures) {
  const personMap = new Map(personList.map((person) => [person._id, person]));

  const publishedTenures = tenureList
    .filter((tenure) => tenure && tenure.status === 'published' && personMap.has(tenure.personId))
    .map((tenure) => ({
      ...tenure,
      person: personMap.get(tenure.personId),
      isCurrent: tenure.toYear === null || tenure.toYear === undefined,
    }))
    .sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      if ((b.fromYear || 0) !== (a.fromYear || 0)) return (b.fromYear || 0) - (a.fromYear || 0);
      return (a.displayOrder || 0) - (b.displayOrder || 0);
    });

  const currentPresident = publishedTenures.find((tenure) => tenure.isCurrent) || null;

  const tenuresByPerson = new Map();
  for (const tenure of publishedTenures) {
    const existing = tenuresByPerson.get(tenure.personId) || [];
    existing.push({
      _id: tenure._id,
      fromYear: tenure.fromYear,
      toYear: tenure.toYear,
      isCurrent: tenure.isCurrent,
    });
    tenuresByPerson.set(tenure.personId, existing);
  }

  return {
    timeline: publishedTenures.map((tenure) => ({
      ...tenure,
      allPersonTenures: tenuresByPerson.get(tenure.personId) || [],
    })),
    currentPresident,
  };
}

/**
 * Joins Person records with CommitteeMemberships for the active term.
 */
export function getPublishedCommitteeData(
  personList = persons,
  memberships = committeeMemberships,
  term = currentCommitteeTerm
) {
  const personMap = new Map(personList.map((person) => [person._id, person]));
  const publishedMembers = memberships
    .filter((m) => m && m.status === 'published' && personMap.has(m.personId))
    .map((m) => ({
      ...m,
      person: personMap.get(m.personId),
    }))
    .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));

  return {
    term,
    members: publishedMembers,
  };
}
