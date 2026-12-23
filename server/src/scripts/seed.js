import { pathToFileURL } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { ROLE_DEFINITIONS, SYSTEM_ROLES } from '../constants/rbac.js';
import { Admin } from '../models/Admin.js';
import { Page } from '../models/Page.js';
import { Role } from '../models/Role.js';
import { Setting } from '../models/Setting.js';
import { recordActivity } from '../services/activityLogService.js';
import { hashPassword } from '../utils/crypto.js';
import { passwordSchema } from '../validators/authValidators.js';

const PENDING_VERIFICATION_TEXT = Object.freeze({
  en: 'Pending official verification from the Mandal',
  gu: 'મંડળ તરફથી સત્તાવાર ચકાસણી બાકી',
});

const DEFAULT_SITE_SETTINGS_PAYLOAD = Object.freeze({
  mandalName: {
    en: 'Shree Umreth Khadayta Mitra Mandal',
    gu: 'શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ',
  },
  tagline: {
    en: 'A United Community, A Stronger Tomorrow',
    gu: 'એકજૂથ સમાજ, સશક્ત આવતીકાલ',
  },
  establishmentYear: { ...PENDING_VERIFICATION_TEXT },
  officialLogo: {
    url: null,
    publicId: null,
    alt: {
      en: 'Shree Umreth Khadayta Mitra Mandal',
      gu: 'શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ',
    },
  },
  heroBanner: {
    url: null,
    publicId: null,
    alt: {
      en: 'Shree Umreth Khadayta Mitra Mandal',
      gu: 'શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ',
    },
  },
  aboutImage: {
    url: null,
    publicId: null,
    alt: {
      en: 'About Us',
      gu: 'અમારા વિશે',
    },
  },
  bannerImages: {
    heritage: {
      url: null,
      publicId: null,
      alt: { en: '', gu: '' },
    },
    diyas: {
      url: null,
      publicId: null,
      alt: { en: '', gu: '' },
    },
  },
  contact: {
    address: { ...PENDING_VERIFICATION_TEXT },
    phone: { ...PENDING_VERIFICATION_TEXT },
    email: null,
    officeHours: { ...PENDING_VERIFICATION_TEXT },
    googleMapsUrl: null,
    socialLinks: [],
  },
  updatedBy: null,
});

const DEFAULT_ABOUT_PAGE_PAYLOAD = Object.freeze({
  status: 'draft',
  isSystem: true,
  title: {
    en: 'About Us',
    gu: 'અમારા વિશે',
  },
  subtitle: {
    en: 'Learn about the purpose, heritage, and guiding values of our Mandal.',
    gu: 'મંડળના ઉદ્દેશ્ય, વારસા અને માર્ગદર્શક મૂલ્યો વિશે જાણો.',
  },
  introduction: {
    en: 'Shree Umreth Khadayta Mitra Mandal serves as the official community platform connecting members, preserving shared heritage, and supporting cultural and social welfare initiatives.',
    gu: 'શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ સમાજના સભ્યોને જોડતું, સહિયારા વારસાનું જતન કરતું અને સાંસ્કૃતિક તેમજ સામાજિક કલ્યાણ પ્રવૃત્તિઓને પ્રોત્સાહન આપતું સત્તાવાર મંચ છે.',
  },
  history: {
    en: 'Verified historical records, founding milestones, and archival documentation will be published here once officially provided by the Mandal.',
    gu: 'મંડળ દ્વારા સત્તાવાર રીતે પૂરી પાડવામાં આવ્યા બાદ પ્રમાણિત ઇતિહાસ, સ્થાપનાના સીમાચિહ્નો અને દસ્તાવેજી માહિતી અહીં પ્રકાશિત કરવામાં આવશે.',
  },
  establishmentYear: { ...PENDING_VERIFICATION_TEXT },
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
      key: 'cultural-gatherings',
      title: {
        en: 'Cultural & Social Gatherings',
        gu: 'સાંસ્કૃતિક અને સામાજિક સંમેલનો',
      },
      description: {
        en: 'Bringing families together through seasonal celebrations, traditional gatherings, and community fellowship. Official programme records will be published via the Admin Portal.',
        gu: 'ઉત્સવો, પરંપરાગત સંમેલનો અને સામાજિક ભાઈચારા દ્વારા પરિવારોને એકજૂથ કરવા. સત્તાવાર કાર્યક્રમોની વિગતો એડમિન પોર્ટલ દ્વારા પ્રકાશિત થશે.',
      },
      displayOrder: 0,
    },
    {
      key: 'educational-support',
      title: {
        en: 'Education & Youth Initiatives',
        gu: 'શિક્ષણ અને યુવા પ્રવૃત્તિઓ',
      },
      description: {
        en: 'Encouraging educational excellence, youth participation, and community mentorship. Specific programme announcements will appear once verified.',
        gu: 'શૈક્ષણિક ઉત્કૃષ્ટતા, યુવા સહભાગિતા અને માર્ગદર્શનને પ્રોત્સાહન. પ્રમાણિત કાર્યક્રમોની જાહેરાત સમયસર પ્રકાશિત કરવામાં આવશે.',
      },
      displayOrder: 1,
    },
    {
      key: 'community-archive',
      title: {
        en: 'Digital Heritage & Leadership Archive',
        gu: 'ડિજિટલ વારસો અને નેતૃત્વ સંગ્રહ',
      },
      description: {
        en: 'Preserving presidential history, executive committee terms, and authentic community photography for future generations.',
        gu: 'ભવિષ્યની પેઢીઓ માટે પ્રમુખોનો ઇતિહાસ, કારોબારી સમિતિના કાર્યકાળ અને સામાજિક તસવીરોનું સત્તાવાર જતન.',
      },
      displayOrder: 2,
    },
  ],
  deletedAt: null,
  deletedBy: null,
  publishedAt: null,
  createdBy: null,
  updatedBy: null,
});

export async function seedRoles() {
  const roleMap = {};

  for (const roleDef of ROLE_DEFINITIONS) {
    const role = await Role.findOneAndUpdate(
      { name: roleDef.name },
      {
        $set: {
          displayName: roleDef.displayName,
          description: roleDef.description,
          permissions: roleDef.permissions,
        },
        $setOnInsert: {
          name: roleDef.name,
          isSystem: true,
        },
      },
      { upsert: true, new: true, runValidators: true }
    );
    roleMap[role.name] = role;
  }

  return roleMap;
}

export async function seedInitialSuperAdmin({ name, email, password }) {
  const roleMap = await seedRoles();
  const superAdminRole = roleMap[SYSTEM_ROLES.SUPER_ADMIN];

  const existingSuperAdmin = await Admin.findOne({ role: superAdminRole._id });
  if (existingSuperAdmin) {
    return { created: false, reason: 'super_admin_exists', admin: existingSuperAdmin };
  }

  if (!email || !password) {
    return { created: false, reason: 'credentials_not_provided', admin: null };
  }

  const parsedPassword = passwordSchema.safeParse(password);
  if (!parsedPassword.success) {
    throw new Error(
      `SEED_SUPER_ADMIN_PASSWORD failed policy: ${parsedPassword.error.issues[0]?.message}`
    );
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existingByEmail = await Admin.findOne({ email: normalizedEmail });
  if (existingByEmail) {
    return { created: false, reason: 'email_exists', admin: existingByEmail };
  }

  const passwordHash = await hashPassword(password);
  const admin = await Admin.create({
    fullName: (name || 'Mandal Super Admin').trim(),
    email: normalizedEmail,
    passwordHash,
    role: superAdminRole._id,
    isActive: true,
  });

  await recordActivity({
    actor: admin._id,
    actorEmail: admin.email,
    actorRole: SYSTEM_ROLES.SUPER_ADMIN,
    action: 'seed.super_admin.create',
    resourceType: 'admin',
    resourceId: admin._id.toString(),
    summary: `Bootstrapped initial Super Admin ${admin.email}`,
    metadata: { seededVia: 'cli' },
  });

  return { created: true, reason: 'created', admin };
}

export async function seedDefaultSiteSettings() {
  try {
    const result = await Setting.findOneAndUpdate(
      { key: 'site_settings' },
      { $setOnInsert: DEFAULT_SITE_SETTINGS_PAYLOAD },
      {
        upsert: true,
        new: true,
        runValidators: true,
        includeResultMetadata: true,
      }
    );

    const created = !result.lastErrorObject?.updatedExisting;
    return {
      created,
      reason: created ? 'created' : 'settings_exist',
      settings: result.value,
    };
  } catch (error) {
    if (error?.code === 11000) {
      const existing = await Setting.findOne({ key: 'site_settings' });
      return {
        created: false,
        reason: 'settings_exist',
        settings: existing,
      };
    }
    throw error;
  }
}

export async function seedDefaultAboutPage() {
  try {
    const result = await Page.findOneAndUpdate(
      { slug: 'about', isDeleted: false },
      { $setOnInsert: DEFAULT_ABOUT_PAGE_PAYLOAD },
      {
        upsert: true,
        new: true,
        runValidators: true,
        includeResultMetadata: true,
      }
    );

    const created = !result.lastErrorObject?.updatedExisting;
    return {
      created,
      reason: created ? 'created' : 'about_page_exists',
      page: result.value,
    };
  } catch (error) {
    if (error?.code === 11000) {
      const existing = await Page.findOne({ slug: 'about', isDeleted: false });
      return {
        created: false,
        reason: 'about_page_exists',
        page: existing,
      };
    }
    throw error;
  }
}

async function runCliSeed() {
  const connection = await connectDatabase();
  if (!connection.connected) {
    console.error('[Seed] Cannot run seed script without MongoDB connection.');
    process.exit(1);
  }

  try {
    const roles = await seedRoles();
    console.info(
      `[Seed] Verified ${Object.keys(roles).length} fixed system roles.`
    );

    const seedEmail = (process.env.SEED_SUPER_ADMIN_EMAIL || '').trim();
    const seedPassword = process.env.SEED_SUPER_ADMIN_PASSWORD || '';
    const seedName = (process.env.SEED_SUPER_ADMIN_NAME || '').trim();

    const result = await seedInitialSuperAdmin({
      name: seedName,
      email: seedEmail,
      password: seedPassword,
    });

    if (result.created) {
      console.info(`[Seed] Initial Super Admin created (${result.admin.email}).`);
    } else {
      console.info(`[Seed] Super Admin skipped (${result.reason}).`);
    }

    const settingsResult = await seedDefaultSiteSettings();
    console.info(
      `[Seed] Site settings ${settingsResult.created ? 'created' : `skipped (${settingsResult.reason})`}.`
    );

    const aboutResult = await seedDefaultAboutPage();
    console.info(
      `[Seed] About page ${aboutResult.created ? 'created (draft)' : `skipped (${aboutResult.reason})`}.`
    );
  } finally {
    await disconnectDatabase();
  }
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  runCliSeed().catch((err) => {
    console.error('[Seed] Failed:', err.message);
    process.exit(1);
  });
}
