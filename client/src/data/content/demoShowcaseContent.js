import { siteVisualAssets } from '../../assets/images/index.js';

/**
 * Clearly isolated illustrative demonstration content for Phase 2 visual preview.
 *
 * IMPORTANT BOUNDARIES:
 * - Every record carries `isDemo: true` and MUST NOT be treated as verified Mandal data.
 * - `demoEvents` MUST NEVER be passed to the production AnnouncementBar.
 * - Real CMS records in `mandalContent.js` automatically supersede these demo records
 *   once Phase 3–6 backend APIs are integrated.
 */

export const demoEvents = [
  {
    _id: 'demo-evt-cultural-gathering',
    slug: 'demo-annual-community-gathering',
    isDemo: true,
    status: 'demo',
    displayDateLabel: {
      en: 'Illustrative Demo · Sample Event Preview',
      gu: 'નમૂનારૂપ દર્શન · ઉદાહરણ કાર્યક્રમ',
    },
    timeText: {
      en: 'Sample schedule pending',
      gu: 'નમૂનારૂપ સમય બાકી',
    },
    venue: {
      en: 'Community Hall (Illustrative Venue)',
      gu: 'સામાજિક સભાગૃહ (નમૂનારૂપ સ્થળ)',
    },
    title: {
      en: 'Annual Community Gathering (Illustrative Demo)',
      gu: 'વાર્ષિક સામાજિક સ્નેહમિલન (નમૂનારૂપ દર્શન)',
    },
    summary: {
      en: 'Illustrative preview demonstrating how upcoming cultural gatherings, programme details, and event photography will appear once published by Mandal administrators.',
      gu: 'મંડળના વહીવટકર્તા દ્વારા પ્રકાશિત થયા બાદ આગામી સાંસ્કૃતિક સંમેલનો, કાર્યક્રમની વિગતો અને તસવીરો કેવી રીતે દેખાશે તેનું નમૂનારૂપ દર્શન.',
    },
    description: {
      en: 'This is an illustrative demonstration record prepared for Phase 2 layout preview. It does not represent a confirmed Mandal event date or venue.\n\nOnce the Phase 3–6 Admin Portal is connected, authorized Events & Gallery Administrators will publish verified event titles, dates, venues, cover photographs, and linked gallery albums.',
      gu: 'આ Phase 2 લેઆઉટ દર્શન માટે તૈયાર કરાયેલ નમૂનારૂપ નોંધ છે. તે મંડળની કોઈ નિશ્ચિત તારીખ કે સ્થળ દર્શાવતી નથી.\n\nPhase 3–6 માં એડમિન પોર્ટલ જોડાયા બાદ, અધિકૃત વહીવટકર્તાઓ પ્રમાણિત કાર્યક્રમો, તારીખ, સ્થળ અને ફોટો આલ્બમ પ્રકાશિત કરી શકશે.',
    },
    coverImage: {
      url: siteVisualAssets.demoCulturalGathering,
      alt: {
        en: 'Illustrative Indian heritage hall decorated with marigold garlands and brass lamps',
        gu: 'ગલગોટાના હાર અને પિત્તળના દીવાઓથી શણગારેલો નમૂનારૂપ ભારતીય સાંસ્કૃતિક સભાગૃહ',
      },
    },
  },
  {
    _id: 'demo-evt-diwali-milan',
    slug: 'demo-diwali-milan-celebration',
    isDemo: true,
    status: 'demo',
    displayDateLabel: {
      en: 'Illustrative Demo · Cultural Celebration Preview',
      gu: 'નમૂનારૂપ દર્શન · સાંસ્કૃતિક ઉત્સવ',
    },
    timeText: {
      en: 'Sample schedule pending',
      gu: 'નમૂનારૂપ સમય બાકી',
    },
    venue: {
      en: 'Heritage Courtyard (Illustrative Venue)',
      gu: 'હેરિટેજ ચોક (નમૂનારૂપ સ્થળ)',
    },
    title: {
      en: 'Diwali Milan Celebration (Illustrative Demo)',
      gu: 'દિવાળી મિલન સમારોહ (નમૂનારૂપ દર્શન)',
    },
    summary: {
      en: 'Illustrative preview showcasing festive community celebrations, traditional hospitality, and bilingual event cards.',
      gu: 'સામાજિક ઉત્સવો, પરંપરાગત સ્વાગત અને દ્વિભાષી કાર્યક્રમ કાર્ડ્સ કેવી રીતે દેખાશે તેનું નમૂનારૂપ દર્શન.',
    },
    description: {
      en: 'This illustrative demonstration entry previews how festive programmes and cultural celebrations will be presented in both English and Gujarati.\n\nNo official date or registration is implied; verified programmes will be managed directly through the Mandal Admin Portal.',
      gu: 'આ નમૂનારૂપ નોંધ દર્શાવે છે કે તહેવારો અને સાંસ્કૃતિક કાર્યક્રમો અંગ્રેજી અને ગુજરાતી બંને ભાષામાં કેવી રીતે રજૂ થશે.\n\nકોઈ સત્તાવાર તારીખ સૂચિત નથી; પ્રમાણિત કાર્યક્રમો એડમિન પોર્ટલ દ્વારા સંચાલિત થશે.',
    },
    coverImage: {
      url: siteVisualAssets.demoDiwaliMilan,
      alt: {
        en: 'Illustrative heritage courtyard illuminated with floral rangoli and earthen diyas',
        gu: 'ફૂલોની રંગોળી અને માટીના દીવાઓથી સુશોભિત નમૂનારૂપ પ્રાંગણ',
      },
    },
  },
];

export const demoAnnouncements = [
  {
    _id: 'demo-ann-portal-launch',
    slug: 'demo-digital-portal-preview',
    isDemo: true,
    status: 'demo',
    displayDateLabel: {
      en: 'Illustrative Demo · Sample Notice',
      gu: 'નમૂનારૂપ દર્શન · ઉદાહરણ સૂચના',
    },
    title: {
      en: 'Bilingual Community Portal Preview (Illustrative Demo)',
      gu: 'દ્વિભાષી સામાજિક પોર્ટલ દર્શન (નમૂનારૂપ જાહેરાત)',
    },
    summary: {
      en: 'Demonstrating how official community circulars, notices, and bilingual updates will appear once published by authorized Mandal administrators.',
      gu: 'અધિકૃત મંડળ વહીવટકર્તા દ્વારા પ્રકાશિત થયા બાદ સત્તાવાર પરિપત્રો અને સૂચનાઓ કેવી રીતે દેખાશે તેનું નમૂનારૂપ દર્શન.',
    },
    description: {
      en: 'This demonstration notice illustrates the editorial layout for News & Announcements.\n\nOnce the backend CMS is connected in Phase 3+, administrators will be able to draft, preview, publish, and archive official announcements in both English and Gujarati.',
      gu: 'આ નમૂનારૂપ સૂચના સમાચાર અને જાહેરાતો માટેનું સંપાદકીય માળખું દર્શાવે છે.\n\nPhase 3+ માં બેકએન્ડ CMS જોડાયા બાદ વહીવટકર્તાઓ અંગ્રેજી અને ગુજરાતી બંને ભાષામાં સત્તાવાર જાહેરાતો ડ્રાફ્ટ, પ્રકાશિત અને આર્કાઇવ કરી શકશે.',
    },
    featuredImage: {
      url: siteVisualAssets.demoAnnouncementScroll,
      alt: {
        en: 'Illustrative ceremonial brass kalash, marigold flowers, and parchment paper',
        gu: 'પિત્તળનો કળશ, ગલગોટાના ફૂલો અને કાગળનું નમૂનારૂપ દ્રશ્ય',
      },
    },
  },
  {
    _id: 'demo-ann-leadership-archive',
    slug: 'demo-leadership-archive-preparation',
    isDemo: true,
    status: 'demo',
    displayDateLabel: {
      en: 'Illustrative Demo · Archive Format',
      gu: 'નમૂનારૂપ દર્શન · સંગ્રહ માળખું',
    },
    title: {
      en: 'Presidential & Committee Archive Preparation (Illustrative Demo)',
      gu: 'પ્રમુખો અને સમિતિ દસ્તાવેજ સંગ્રહ (નમૂનારૂપ જાહેરાત)',
    },
    summary: {
      en: 'Illustrative preview showing how community archive updates and administrative milestones will be communicated clearly.',
      gu: 'સામાજિક ઇતિહાસના સંગ્રહ અને વહીવટી માહિતીની જાહેરાતો કેવી રીતે રજૂ થશે તેનું નમૂનારૂપ દર્શન.',
    },
    description: {
      en: 'Official historical records, presidential tenures, and committee rosters are intentionally kept empty until verified by the Mandal.\n\nThis demo article shows how progress updates and community notices will be formatted once live publishing begins.',
      gu: 'મંડળ દ્વારા પ્રમાણિત માહિતી પ્રાપ્ત ન થાય ત્યાં સુધી ઐતિહાસિક નોંધ, પ્રમુખોના કાર્યકાળ અને સમિતિની યાદી જાણીજોઈને ખાલી રાખવામાં આવી છે.\n\nલાઇવ પ્રકાશન શરૂ થયા બાદ સામાજિક સૂચનાઓ આ સ્વરૂપે દર્શાવવામાં આવશે.',
    },
    featuredImage: {
      url: siteVisualAssets.aboutCourtyard,
      alt: {
        en: 'Illustrative carved wooden pillars and hanging brass lamps in heritage courtyard',
        gu: 'લાકડાના કોતરણીવાળા સ્તંભો અને પિત્તળના દીવાઓનું નમૂનારૂપ પ્રાંગણ',
      },
    },
  },
];
