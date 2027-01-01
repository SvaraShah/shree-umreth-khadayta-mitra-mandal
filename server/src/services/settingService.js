import { HOMEPAGE_SECTION_KEYS, Setting } from '../models/Setting.js';
import { ApiError } from '../utils/ApiError.js';
import { runWithTransaction } from '../utils/dbTransaction.js';
import { recordActivity } from './activityLogService.js';

const PENDING_VERIFICATION_TEXT = Object.freeze({
  en: 'Pending official verification from the Mandal',
  gu: 'મંડળ તરફથી સત્તાવાર ચકાસણી બાકી',
});

const PUBLIC_FALLBACK_SETTINGS = Object.freeze({
  mandalName: {
    en: 'Shree Umreth Khadayta Mitra Mandal',
    gu: 'શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ',
  },
  tagline: {
    en: 'A United Community, A Stronger Tomorrow',
    gu: 'એકજૂથ સમાજ, સશક્ત આવતીકાલ',
  },
  establishmentYear: null,
  officialLogo: {
    url: null,
    alt: {
      en: 'Shree Umreth Khadayta Mitra Mandal',
      gu: 'શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ',
    },
  },
  heroBanner: {
    url: null,
    alt: {
      en: 'Shree Umreth Khadayta Mitra Mandal',
      gu: 'શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ',
    },
  },
  aboutImage: {
    url: null,
    alt: {
      en: 'About Us',
      gu: 'અમારા વિશે',
    },
  },
  bannerImages: {
    heritage: {
      url: null,
      alt: { en: '', gu: '' },
    },
    diyas: {
      url: null,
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
    sectionOrder: [...HOMEPAGE_SECTION_KEYS],
  },
  seo: {
    defaultMetaTitle: { en: '', gu: '' },
    defaultMetaDescription: { en: '', gu: '' },
    keywords: { en: '', gu: '' },
    ogImage: {
      url: null,
      alt: { en: '', gu: '' },
    },
  },
});

function serializeHomepageSection(homepage) {
  const src = homepage || {};
  const vis = src.sectionsVisibility || {};
  const rawOrder = Array.isArray(src.sectionOrder) ? src.sectionOrder : [];
  const validOrder = rawOrder.filter((key) => HOMEPAGE_SECTION_KEYS.includes(key));
  for (const key of HOMEPAGE_SECTION_KEYS) {
    if (!validOrder.includes(key)) {
      validOrder.push(key);
    }
  }

  return {
    heroEyebrow: { en: src.heroEyebrow?.en ?? '', gu: src.heroEyebrow?.gu ?? '' },
    heroTitle: { en: src.heroTitle?.en ?? '', gu: src.heroTitle?.gu ?? '' },
    heroSubtitle: { en: src.heroSubtitle?.en ?? '', gu: src.heroSubtitle?.gu ?? '' },
    heroPrimaryCtaLabel: {
      en: src.heroPrimaryCtaLabel?.en ?? '',
      gu: src.heroPrimaryCtaLabel?.gu ?? '',
    },
    heroSecondaryCtaLabel: {
      en: src.heroSecondaryCtaLabel?.en ?? '',
      gu: src.heroSecondaryCtaLabel?.gu ?? '',
    },
    introEyebrow: { en: src.introEyebrow?.en ?? '', gu: src.introEyebrow?.gu ?? '' },
    introTitle: { en: src.introTitle?.en ?? '', gu: src.introTitle?.gu ?? '' },
    introDescription: {
      en: src.introDescription?.en ?? '',
      gu: src.introDescription?.gu ?? '',
    },
    valuesEyebrow: { en: src.valuesEyebrow?.en ?? '', gu: src.valuesEyebrow?.gu ?? '' },
    valuesTitle: { en: src.valuesTitle?.en ?? '', gu: src.valuesTitle?.gu ?? '' },
    valuesDescription: {
      en: src.valuesDescription?.en ?? '',
      gu: src.valuesDescription?.gu ?? '',
    },
    sectionsVisibility: {
      leadership: vis.leadership !== false,
      events: vis.events !== false,
      announcements: vis.announcements !== false,
      gallery: vis.gallery !== false,
      contactSummary: vis.contactSummary !== false,
    },
    sectionOrder: validOrder,
  };
}

function isVerifiedBilingualValue(field) {
  if (!field || typeof field !== 'object') {
    return false;
  }

  const en = typeof field.en === 'string' ? field.en.trim() : '';
  const gu = typeof field.gu === 'string' ? field.gu.trim() : '';

  const enVerified = Boolean(en) && en !== PENDING_VERIFICATION_TEXT.en;
  const guVerified = Boolean(gu) && gu !== PENDING_VERIFICATION_TEXT.gu;
  return enVerified || guVerified;
}

function serializePublicMediaSlot(slot, fallback) {
  return {
    url: slot?.url ?? fallback.url,
    alt: {
      en: slot?.alt?.en ?? fallback.alt.en,
      gu: slot?.alt?.gu ?? fallback.alt.gu,
    },
  };
}

function serializeAdminMediaSlot(slot) {
  return {
    url: slot?.url ?? null,
    publicId: slot?.publicId ?? null,
    alt: {
      en: slot?.alt?.en ?? '',
      gu: slot?.alt?.gu ?? '',
    },
  };
}

export function serializePublicSettings(settings) {
  if (!settings) {
    return structuredClone(PUBLIC_FALLBACK_SETTINGS);
  }

  const verifiedYear = isVerifiedBilingualValue(settings.establishmentYear)
    ? {
        en: settings.establishmentYear?.en ?? null,
        gu: settings.establishmentYear?.gu ?? null,
      }
    : null;

  return {
    mandalName: {
      en: settings.mandalName?.en || PUBLIC_FALLBACK_SETTINGS.mandalName.en,
      gu: settings.mandalName?.gu || PUBLIC_FALLBACK_SETTINGS.mandalName.gu,
    },
    tagline: {
      en: settings.tagline?.en || PUBLIC_FALLBACK_SETTINGS.tagline.en,
      gu: settings.tagline?.gu || PUBLIC_FALLBACK_SETTINGS.tagline.gu,
    },
    establishmentYear: verifiedYear,
    officialLogo: serializePublicMediaSlot(
      settings.officialLogo,
      PUBLIC_FALLBACK_SETTINGS.officialLogo
    ),
    heroBanner: serializePublicMediaSlot(
      settings.heroBanner,
      PUBLIC_FALLBACK_SETTINGS.heroBanner
    ),
    aboutImage: serializePublicMediaSlot(
      settings.aboutImage,
      PUBLIC_FALLBACK_SETTINGS.aboutImage
    ),
    bannerImages: {
      heritage: serializePublicMediaSlot(
        settings.bannerImages?.heritage,
        PUBLIC_FALLBACK_SETTINGS.bannerImages.heritage
      ),
      diyas: serializePublicMediaSlot(
        settings.bannerImages?.diyas,
        PUBLIC_FALLBACK_SETTINGS.bannerImages.diyas
      ),
    },
    contact: {
      address: {
        en: settings.contact?.address?.en ?? null,
        gu: settings.contact?.address?.gu ?? null,
      },
      phone: {
        en: settings.contact?.phone?.en ?? null,
        gu: settings.contact?.phone?.gu ?? null,
      },
      email: settings.contact?.email ?? null,
      officeHours: {
        en: settings.contact?.officeHours?.en ?? null,
        gu: settings.contact?.officeHours?.gu ?? null,
      },
      googleMapsUrl: settings.contact?.googleMapsUrl ?? null,
      socialLinks: Array.isArray(settings.contact?.socialLinks)
        ? settings.contact.socialLinks.map((link) => ({
            label: link.label,
            url: link.url,
          }))
        : [],
    },
    homepage: serializeHomepageSection(settings.homepage),
    seo: {
      defaultMetaTitle: {
        en: settings.seo?.defaultMetaTitle?.en ?? '',
        gu: settings.seo?.defaultMetaTitle?.gu ?? '',
      },
      defaultMetaDescription: {
        en: settings.seo?.defaultMetaDescription?.en ?? '',
        gu: settings.seo?.defaultMetaDescription?.gu ?? '',
      },
      keywords: {
        en: settings.seo?.keywords?.en ?? '',
        gu: settings.seo?.keywords?.gu ?? '',
      },
      ogImage: serializePublicMediaSlot(
        settings.seo?.ogImage,
        PUBLIC_FALLBACK_SETTINGS.seo.ogImage
      ),
    },
  };
}

export function serializeAdminSettings(settings) {
  const updatedByObj =
    settings.updatedBy &&
    typeof settings.updatedBy === 'object' &&
    settings.updatedBy._id
      ? {
          id: settings.updatedBy._id.toString(),
          fullName: settings.updatedBy.fullName,
          email: settings.updatedBy.email,
        }
      : null;

  return {
    key: settings.key,
    version: settings.version ?? 0,
    mandalName: {
      en: settings.mandalName?.en ?? '',
      gu: settings.mandalName?.gu ?? '',
    },
    tagline: {
      en: settings.tagline?.en ?? '',
      gu: settings.tagline?.gu ?? '',
    },
    establishmentYear: {
      en: settings.establishmentYear?.en ?? null,
      gu: settings.establishmentYear?.gu ?? null,
    },
    officialLogo: serializeAdminMediaSlot(settings.officialLogo),
    heroBanner: serializeAdminMediaSlot(settings.heroBanner),
    aboutImage: serializeAdminMediaSlot(settings.aboutImage),
    bannerImages: {
      heritage: serializeAdminMediaSlot(settings.bannerImages?.heritage),
      diyas: serializeAdminMediaSlot(settings.bannerImages?.diyas),
    },
    contact: {
      address: {
        en: settings.contact?.address?.en ?? null,
        gu: settings.contact?.address?.gu ?? null,
      },
      phone: {
        en: settings.contact?.phone?.en ?? null,
        gu: settings.contact?.phone?.gu ?? null,
      },
      email: settings.contact?.email ?? null,
      officeHours: {
        en: settings.contact?.officeHours?.en ?? null,
        gu: settings.contact?.officeHours?.gu ?? null,
      },
      googleMapsUrl: settings.contact?.googleMapsUrl ?? null,
      socialLinks: Array.isArray(settings.contact?.socialLinks)
        ? settings.contact.socialLinks.map((link) => ({
            label: link.label,
            url: link.url,
          }))
        : [],
    },
    homepage: serializeHomepageSection(settings.homepage),
    seo: {
      defaultMetaTitle: {
        en: settings.seo?.defaultMetaTitle?.en ?? '',
        gu: settings.seo?.defaultMetaTitle?.gu ?? '',
      },
      defaultMetaDescription: {
        en: settings.seo?.defaultMetaDescription?.en ?? '',
        gu: settings.seo?.defaultMetaDescription?.gu ?? '',
      },
      keywords: {
        en: settings.seo?.keywords?.en ?? '',
        gu: settings.seo?.keywords?.gu ?? '',
      },
      ogImage: serializeAdminMediaSlot(settings.seo?.ogImage),
    },
    updatedBy: updatedByObj,
    createdAt: settings.createdAt || null,
    updatedAt: settings.updatedAt || null,
  };
}

function applyBilingualPatch(targetObj, patchObj, prefix, updatedFields) {
  if (!patchObj) return;
  if (patchObj.en !== undefined) {
    targetObj.en = patchObj.en;
    updatedFields.push(`${prefix}.en`);
  }
  if (patchObj.gu !== undefined) {
    targetObj.gu = patchObj.gu;
    updatedFields.push(`${prefix}.gu`);
  }
}

function applyMediaSlotPatch(targetSlot, patchSlot, prefix, updatedFields) {
  if (!patchSlot) return;
  if (patchSlot.url !== undefined) {
    targetSlot.url = patchSlot.url;
    updatedFields.push(`${prefix}.url`);
  }
  if (patchSlot.publicId !== undefined) {
    targetSlot.publicId = patchSlot.publicId;
    updatedFields.push(`${prefix}.publicId`);
  }
  if (patchSlot.alt !== undefined) {
    applyBilingualPatch(targetSlot.alt, patchSlot.alt, `${prefix}.alt`, updatedFields);
  }
}

function applySocialLinksPatch(currentLinks, patch) {
  const nextLinks = (currentLinks || []).map((item) => ({
    label: item.label,
    url: item.url,
  }));

  if (Array.isArray(patch.removeLabels) && patch.removeLabels.length > 0) {
    const removalSet = new Set(
      patch.removeLabels.map((label) => label.trim().toLowerCase())
    );
    for (let i = nextLinks.length - 1; i >= 0; i -= 1) {
      if (removalSet.has(nextLinks[i].label.trim().toLowerCase())) {
        nextLinks.splice(i, 1);
      }
    }
  }

  if (Array.isArray(patch.upsert)) {
    for (const entry of patch.upsert) {
      const matchKey = (entry.targetLabel || entry.label).trim().toLowerCase();
      const newKey = entry.label.trim().toLowerCase();
      const existingIndex = nextLinks.findIndex(
        (item) => item.label.trim().toLowerCase() === matchKey
      );
      const duplicateTarget = nextLinks.findIndex(
        (item, idx) =>
          idx !== existingIndex &&
          item.label.trim().toLowerCase() === newKey
      );
      if (duplicateTarget !== -1) {
        throw new ApiError(
          409,
          `A social link with label "${entry.label}" already exists.`
        );
      }

      const normalizedEntry = {
        label: entry.label.trim(),
        url: entry.url.trim(),
      };
      if (existingIndex !== -1) {
        nextLinks[existingIndex] = normalizedEntry;
      } else {
        nextLinks.push(normalizedEntry);
      }
    }
  }

  if (nextLinks.length > 10) {
    throw new ApiError(400, 'Cannot store more than 10 social links.');
  }

  return nextLinks;
}

export async function getPublicSettings() {
  const settings = await Setting.findOne({ key: 'site_settings' });
  return serializePublicSettings(settings);
}

export async function getAdminSettings() {
  const settings = await Setting.findOne({ key: 'site_settings' }).populate(
    'updatedBy',
    'fullName email'
  );
  if (!settings) {
    throw new ApiError(404, 'Website settings have not been initialized.');
  }
  return serializeAdminSettings(settings);
}

export async function updateSiteSettings({
  updates,
  actorAdmin,
  ipAddress = '',
}) {
  const { expectedVersion, ...fields } = updates;

  const updatedDoc = await runWithTransaction(async (session) => {
    const settingsDoc = await Setting.findOne({ key: 'site_settings' }).session(
      session
    );

    if (!settingsDoc) {
      throw new ApiError(404, 'Website settings have not been initialized.');
    }

    const currentVersion = settingsDoc.version ?? 0;
    if (
      expectedVersion !== undefined &&
      currentVersion !== expectedVersion
    ) {
      throw new ApiError(
        409,
        'Website settings were modified by another administrator. Please reload and try again.'
      );
    }

    const updatedFields = [];

    applyBilingualPatch(
      settingsDoc.mandalName,
      fields.mandalName,
      'mandalName',
      updatedFields
    );
    applyBilingualPatch(
      settingsDoc.tagline,
      fields.tagline,
      'tagline',
      updatedFields
    );
    applyBilingualPatch(
      settingsDoc.establishmentYear,
      fields.establishmentYear,
      'establishmentYear',
      updatedFields
    );

    applyMediaSlotPatch(
      settingsDoc.officialLogo,
      fields.officialLogo,
      'officialLogo',
      updatedFields
    );
    applyMediaSlotPatch(
      settingsDoc.heroBanner,
      fields.heroBanner,
      'heroBanner',
      updatedFields
    );
    applyMediaSlotPatch(
      settingsDoc.aboutImage,
      fields.aboutImage,
      'aboutImage',
      updatedFields
    );

    if (fields.bannerImages) {
      applyMediaSlotPatch(
        settingsDoc.bannerImages.heritage,
        fields.bannerImages.heritage,
        'bannerImages.heritage',
        updatedFields
      );
      applyMediaSlotPatch(
        settingsDoc.bannerImages.diyas,
        fields.bannerImages.diyas,
        'bannerImages.diyas',
        updatedFields
      );
    }

    if (fields.contact) {
      applyBilingualPatch(
        settingsDoc.contact.address,
        fields.contact.address,
        'contact.address',
        updatedFields
      );
      applyBilingualPatch(
        settingsDoc.contact.phone,
        fields.contact.phone,
        'contact.phone',
        updatedFields
      );
      if (fields.contact.email !== undefined) {
        settingsDoc.contact.email = fields.contact.email;
        updatedFields.push('contact.email');
      }
      applyBilingualPatch(
        settingsDoc.contact.officeHours,
        fields.contact.officeHours,
        'contact.officeHours',
        updatedFields
      );
      if (fields.contact.googleMapsUrl !== undefined) {
        settingsDoc.contact.googleMapsUrl = fields.contact.googleMapsUrl;
        updatedFields.push('contact.googleMapsUrl');
      }
      if (fields.contact.socialLinks !== undefined) {
        settingsDoc.contact.socialLinks = fields.contact.socialLinks;
        updatedFields.push('contact.socialLinks');
      } else if (fields.contact.socialLinksPatch !== undefined) {
        settingsDoc.contact.socialLinks = applySocialLinksPatch(
          settingsDoc.contact.socialLinks,
          fields.contact.socialLinksPatch
        );
        updatedFields.push('contact.socialLinks');
      }
    }

    if (fields.homepage) {
      settingsDoc.homepage ??= {};
      const homepageTextKeys = [
        'heroEyebrow',
        'heroTitle',
        'heroSubtitle',
        'heroPrimaryCtaLabel',
        'heroSecondaryCtaLabel',
        'introEyebrow',
        'introTitle',
        'introDescription',
        'valuesEyebrow',
        'valuesTitle',
        'valuesDescription',
      ];
      for (const hKey of homepageTextKeys) {
        if (fields.homepage[hKey] !== undefined) {
          settingsDoc.homepage[hKey] ??= {};
          applyBilingualPatch(
            settingsDoc.homepage[hKey],
            fields.homepage[hKey],
            `homepage.${hKey}`,
            updatedFields
          );
        }
      }
      if (fields.homepage.sectionsVisibility) {
        settingsDoc.homepage.sectionsVisibility ??= {};
        for (const key of HOMEPAGE_SECTION_KEYS) {
          if (fields.homepage.sectionsVisibility[key] !== undefined) {
            settingsDoc.homepage.sectionsVisibility[key] =
              fields.homepage.sectionsVisibility[key];
            updatedFields.push(`homepage.sectionsVisibility.${key}`);
          }
        }
      }
      if (fields.homepage.sectionOrder !== undefined) {
        const order = [...fields.homepage.sectionOrder];
        for (const key of HOMEPAGE_SECTION_KEYS) {
          if (!order.includes(key)) order.push(key);
        }
        settingsDoc.homepage.sectionOrder = order;
        updatedFields.push('homepage.sectionOrder');
      }
    }

    if (fields.seo) {
      settingsDoc.seo ??= {};
      if (fields.seo.defaultMetaTitle) {
        settingsDoc.seo.defaultMetaTitle ??= {};
        applyBilingualPatch(
          settingsDoc.seo.defaultMetaTitle,
          fields.seo.defaultMetaTitle,
          'seo.defaultMetaTitle',
          updatedFields
        );
      }
      if (fields.seo.defaultMetaDescription) {
        settingsDoc.seo.defaultMetaDescription ??= {};
        applyBilingualPatch(
          settingsDoc.seo.defaultMetaDescription,
          fields.seo.defaultMetaDescription,
          'seo.defaultMetaDescription',
          updatedFields
        );
      }
      if (fields.seo.keywords) {
        settingsDoc.seo.keywords ??= {};
        applyBilingualPatch(
          settingsDoc.seo.keywords,
          fields.seo.keywords,
          'seo.keywords',
          updatedFields
        );
      }
      if (fields.seo.ogImage) {
        settingsDoc.seo.ogImage ??= { url: null, publicId: null, alt: {} };
        settingsDoc.seo.ogImage.alt ??= {};
        applyMediaSlotPatch(
          settingsDoc.seo.ogImage,
          fields.seo.ogImage,
          'seo.ogImage',
          updatedFields
        );
      }
    }

    settingsDoc.updatedBy = actorAdmin._id;
    settingsDoc.version = currentVersion + 1;

    await settingsDoc.save({ session });
    await settingsDoc.populate('updatedBy', 'fullName email');

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'settings.update',
        resourceType: 'setting',
        resourceId: 'site_settings',
        summary: `Super Admin ${actorAdmin.email} updated website settings`,
        metadata: {
          previousVersion: currentVersion,
          newVersion: settingsDoc.version,
          updatedFields,
        },
        ipAddress,
      },
      session
    );

    return settingsDoc;
  });

  return serializeAdminSettings(updatedDoc);
}
