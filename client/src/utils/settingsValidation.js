import { hasDisallowedControlChars } from './pageValidation.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MAX_SOCIAL_LINKS = 10;

export const MEDIA_SLOT_KEYS = Object.freeze([
  'officialLogo',
  'heroBanner',
  'aboutImage',
  'heritageBanner',
  'diyasBanner',
]);

export const HOMEPAGE_SECTION_KEYS = Object.freeze([
  'leadership',
  'events',
  'announcements',
  'gallery',
  'contactSummary',
]);

export const HOMEPAGE_TEXT_FIELDS = Object.freeze([
  { key: 'heroEyebrow', maxEn: 80, maxGu: 120 },
  { key: 'heroTitle', maxEn: 160, maxGu: 240 },
  { key: 'heroSubtitle', maxEn: 300, maxGu: 450 },
  { key: 'heroPrimaryCtaLabel', maxEn: 60, maxGu: 90 },
  { key: 'heroSecondaryCtaLabel', maxEn: 60, maxGu: 90 },
  { key: 'introEyebrow', maxEn: 80, maxGu: 120 },
  { key: 'introTitle', maxEn: 160, maxGu: 240 },
  { key: 'introDescription', maxEn: 1500, maxGu: 2250 },
  { key: 'valuesEyebrow', maxEn: 80, maxGu: 120 },
  { key: 'valuesTitle', maxEn: 160, maxGu: 240 },
  { key: 'valuesDescription', maxEn: 300, maxGu: 450 },
]);

export const SEO_TEXT_FIELDS = Object.freeze([
  { key: 'defaultMetaTitle', maxEn: 160, maxGu: 240 },
  { key: 'defaultMetaDescription', maxEn: 320, maxGu: 480 },
  { key: 'keywords', maxEn: 300, maxGu: 450 },
]);

export function isValidHttpUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 1000) return false;
  if (/^https?:\/\/[^/?#]*@/i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      Boolean(parsed.hostname) &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}

function trimStr(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function readSlot(slot) {
  return {
    url: slot?.url ?? '',
    publicId: slot?.publicId ?? '',
    alt: {
      en: slot?.alt?.en ?? '',
      gu: slot?.alt?.gu ?? '',
    },
  };
}

function normalizeSectionOrder(rawOrder) {
  const seen = new Set();
  const order = [];
  if (Array.isArray(rawOrder)) {
    for (const k of rawOrder) {
      if (HOMEPAGE_SECTION_KEYS.includes(k) && !seen.has(k)) {
        seen.add(k);
        order.push(k);
      }
    }
  }
  for (const k of HOMEPAGE_SECTION_KEYS) {
    if (!seen.has(k)) {
      order.push(k);
    }
  }
  return order;
}

export function createInitialSettingsFormValues(settings = null) {
  const socialLinks = Array.isArray(settings?.contact?.socialLinks)
    ? settings.contact.socialLinks.map((item) => ({
        label: item?.label || '',
        url: item?.url || '',
      }))
    : [];

  const homepage = {};
  for (const { key } of HOMEPAGE_TEXT_FIELDS) {
    homepage[key] = {
      en: settings?.homepage?.[key]?.en ?? '',
      gu: settings?.homepage?.[key]?.gu ?? '',
    };
  }
  const vis = settings?.homepage?.sectionsVisibility || {};
  homepage.sectionsVisibility = {
    leadership: vis.leadership !== false,
    events: vis.events !== false,
    announcements: vis.announcements !== false,
    gallery: vis.gallery !== false,
    contactSummary: vis.contactSummary !== false,
  };
  homepage.sectionOrder = normalizeSectionOrder(settings?.homepage?.sectionOrder);

  return {
    mandalName: {
      en: settings?.mandalName?.en || '',
      gu: settings?.mandalName?.gu || '',
    },
    tagline: {
      en: settings?.tagline?.en || '',
      gu: settings?.tagline?.gu || '',
    },
    establishmentYear: {
      en: settings?.establishmentYear?.en ?? '',
      gu: settings?.establishmentYear?.gu ?? '',
    },
    media: {
      officialLogo: readSlot(settings?.officialLogo),
      heroBanner: readSlot(settings?.heroBanner),
      aboutImage: readSlot(settings?.aboutImage),
      heritageBanner: readSlot(settings?.bannerImages?.heritage),
      diyasBanner: readSlot(settings?.bannerImages?.diyas),
    },
    contact: {
      address: {
        en: settings?.contact?.address?.en ?? '',
        gu: settings?.contact?.address?.gu ?? '',
      },
      phone: {
        en: settings?.contact?.phone?.en ?? '',
        gu: settings?.contact?.phone?.gu ?? '',
      },
      email: settings?.contact?.email ?? '',
      officeHours: {
        en: settings?.contact?.officeHours?.en ?? '',
        gu: settings?.contact?.officeHours?.gu ?? '',
      },
      googleMapsUrl: settings?.contact?.googleMapsUrl ?? '',
      socialLinks,
    },
    homepage,
    seo: {
      defaultMetaTitle: {
        en: settings?.seo?.defaultMetaTitle?.en ?? '',
        gu: settings?.seo?.defaultMetaTitle?.gu ?? '',
      },
      defaultMetaDescription: {
        en: settings?.seo?.defaultMetaDescription?.en ?? '',
        gu: settings?.seo?.defaultMetaDescription?.gu ?? '',
      },
      keywords: {
        en: settings?.seo?.keywords?.en ?? '',
        gu: settings?.seo?.keywords?.gu ?? '',
      },
      ogImage: readSlot(settings?.seo?.ogImage),
    },
  };
}

export function validateSettingsForm(values) {
  const errors = {};

  if (!trimStr(values?.mandalName?.en)) {
    errors['mandalName.en'] = 'required';
  } else if (trimStr(values.mandalName.en).length > 160) {
    errors['mandalName.en'] = 'maxLength';
  } else if (hasDisallowedControlChars(values.mandalName.en)) {
    errors['mandalName.en'] = 'controlChars';
  }

  if (!trimStr(values?.mandalName?.gu)) {
    errors['mandalName.gu'] = 'required';
  } else if (trimStr(values.mandalName.gu).length > 240) {
    errors['mandalName.gu'] = 'maxLength';
  } else if (hasDisallowedControlChars(values.mandalName.gu)) {
    errors['mandalName.gu'] = 'controlChars';
  }

  if (!trimStr(values?.tagline?.en)) {
    errors['tagline.en'] = 'required';
  } else if (trimStr(values.tagline.en).length > 240) {
    errors['tagline.en'] = 'maxLength';
  } else if (hasDisallowedControlChars(values.tagline.en)) {
    errors['tagline.en'] = 'controlChars';
  }

  if (!trimStr(values?.tagline?.gu)) {
    errors['tagline.gu'] = 'required';
  } else if (trimStr(values.tagline.gu).length > 360) {
    errors['tagline.gu'] = 'maxLength';
  } else if (hasDisallowedControlChars(values.tagline.gu)) {
    errors['tagline.gu'] = 'controlChars';
  }

  const emailVal = trimStr(values?.contact?.email);
  if (emailVal && (!EMAIL_REGEX.test(emailVal) || emailVal.length > 254)) {
    errors['contact.email'] = 'invalidEmail';
  }

  const mapsVal = trimStr(values?.contact?.googleMapsUrl);
  if (mapsVal && !isValidHttpUrl(mapsVal)) {
    errors['contact.googleMapsUrl'] = 'invalidUrl';
  }

  const bilingualOptional = [
    ['establishmentYear.en', values?.establishmentYear?.en, 80],
    ['establishmentYear.gu', values?.establishmentYear?.gu, 120],
    ['contact.address.en', values?.contact?.address?.en, 500],
    ['contact.address.gu', values?.contact?.address?.gu, 800],
    ['contact.phone.en', values?.contact?.phone?.en, 60],
    ['contact.phone.gu', values?.contact?.phone?.gu, 80],
    ['contact.officeHours.en', values?.contact?.officeHours?.en, 200],
    ['contact.officeHours.gu', values?.contact?.officeHours?.gu, 300],
  ];

  for (const slotKey of MEDIA_SLOT_KEYS) {
    bilingualOptional.push(
      [`media.${slotKey}.alt.en`, values?.media?.[slotKey]?.alt?.en, 200],
      [`media.${slotKey}.alt.gu`, values?.media?.[slotKey]?.alt?.gu, 300]
    );
  }

  for (const { key, maxEn, maxGu } of HOMEPAGE_TEXT_FIELDS) {
    bilingualOptional.push(
      [`homepage.${key}.en`, values?.homepage?.[key]?.en, maxEn],
      [`homepage.${key}.gu`, values?.homepage?.[key]?.gu, maxGu]
    );
  }

  for (const { key, maxEn, maxGu } of SEO_TEXT_FIELDS) {
    bilingualOptional.push(
      [`seo.${key}.en`, values?.seo?.[key]?.en, maxEn],
      [`seo.${key}.gu`, values?.seo?.[key]?.gu, maxGu]
    );
  }
  bilingualOptional.push(
    ['seo.ogImage.alt.en', values?.seo?.ogImage?.alt?.en, 200],
    ['seo.ogImage.alt.gu', values?.seo?.ogImage?.alt?.gu, 300]
  );

  for (const [key, raw, max] of bilingualOptional) {
    const trimmed = trimStr(raw);
    if (trimmed.length > max) {
      errors[key] = 'maxLength';
    } else if (hasDisallowedControlChars(trimmed)) {
      errors[key] = 'controlChars';
    }
  }

  const links = Array.isArray(values?.contact?.socialLinks)
    ? values.contact.socialLinks
    : [];
  if (links.length > MAX_SOCIAL_LINKS) {
    errors['contact.socialLinks'] = 'socialMax';
  }

  const seenLabels = new Set();
  links.forEach((link, idx) => {
    const lbl = trimStr(link?.label);
    const url = trimStr(link?.url);
    if (!lbl) {
      errors[`contact.socialLinks.${idx}.label`] = 'socialLabelRequired';
    } else if (lbl.length > 60) {
      errors[`contact.socialLinks.${idx}.label`] = 'maxLength';
    } else {
      const lower = lbl.toLowerCase();
      if (seenLabels.has(lower)) {
        errors[`contact.socialLinks.${idx}.label`] = 'socialLabelDuplicate';
      } else {
        seenLabels.add(lower);
      }
    }

    if (!url || !isValidHttpUrl(url)) {
      errors[`contact.socialLinks.${idx}.url`] = 'invalidUrl';
    }
  });

  return errors;
}

function diffRequiredBilingual(nextObj, origObj) {
  const patch = {};
  const nextEn = trimStr(nextObj?.en);
  const nextGu = trimStr(nextObj?.gu);
  const origEn = trimStr(origObj?.en);
  const origGu = trimStr(origObj?.gu);
  if (nextEn !== origEn) patch.en = nextEn;
  if (nextGu !== origGu) patch.gu = nextGu;
  return Object.keys(patch).length > 0 ? patch : null;
}

function diffNullableBilingual(nextObj, origObj) {
  const patch = {};
  const nextEn = trimStr(nextObj?.en) || null;
  const nextGu = trimStr(nextObj?.gu) || null;
  const origEn = trimStr(origObj?.en) || null;
  const origGu = trimStr(origObj?.gu) || null;
  if (nextEn !== origEn) patch.en = nextEn;
  if (nextGu !== origGu) patch.gu = nextGu;
  return Object.keys(patch).length > 0 ? patch : null;
}

function diffMediaSlot(nextSlot, origSlot) {
  const patch = {};
  const nextUrl = trimStr(nextSlot?.url) || null;
  const origUrl = trimStr(origSlot?.url) || null;
  if (nextUrl !== origUrl) patch.url = nextUrl;

  const nextPub = trimStr(nextSlot?.publicId) || null;
  const origPub = trimStr(origSlot?.publicId) || null;
  if (nextPub !== origPub) patch.publicId = nextPub;

  const altPatch = diffRequiredBilingual(nextSlot?.alt, origSlot?.alt);
  if (altPatch) patch.alt = altPatch;

  return Object.keys(patch).length > 0 ? patch : null;
}

export function buildUpdateSettingsPayload(values, originalSettings) {
  if (!originalSettings) {
    return { hasChanges: false, payload: {} };
  }

  const updates = {};

  const mandalPatch = diffRequiredBilingual(
    values?.mandalName,
    originalSettings.mandalName
  );
  if (mandalPatch) updates.mandalName = mandalPatch;

  const taglinePatch = diffRequiredBilingual(
    values?.tagline,
    originalSettings.tagline
  );
  if (taglinePatch) updates.tagline = taglinePatch;

  const estPatch = diffNullableBilingual(
    values?.establishmentYear,
    originalSettings.establishmentYear
  );
  if (estPatch) updates.establishmentYear = estPatch;

  const logoPatch = diffMediaSlot(
    values?.media?.officialLogo,
    originalSettings.officialLogo
  );
  if (logoPatch) updates.officialLogo = logoPatch;

  const heroPatch = diffMediaSlot(
    values?.media?.heroBanner,
    originalSettings.heroBanner
  );
  if (heroPatch) updates.heroBanner = heroPatch;

  const aboutPatch = diffMediaSlot(
    values?.media?.aboutImage,
    originalSettings.aboutImage
  );
  if (aboutPatch) updates.aboutImage = aboutPatch;

  const heritagePatch = diffMediaSlot(
    values?.media?.heritageBanner,
    originalSettings.bannerImages?.heritage
  );
  const diyasPatch = diffMediaSlot(
    values?.media?.diyasBanner,
    originalSettings.bannerImages?.diyas
  );
  if (heritagePatch || diyasPatch) {
    updates.bannerImages = {};
    if (heritagePatch) updates.bannerImages.heritage = heritagePatch;
    if (diyasPatch) updates.bannerImages.diyas = diyasPatch;
  }

  const contactUpdates = {};
  const addrPatch = diffNullableBilingual(
    values?.contact?.address,
    originalSettings.contact?.address
  );
  if (addrPatch) contactUpdates.address = addrPatch;

  const phonePatch = diffNullableBilingual(
    values?.contact?.phone,
    originalSettings.contact?.phone
  );
  if (phonePatch) contactUpdates.phone = phonePatch;

  const nextEmail = trimStr(values?.contact?.email).toLowerCase() || null;
  const origEmail =
    trimStr(originalSettings.contact?.email).toLowerCase() || null;
  if (nextEmail !== origEmail) {
    contactUpdates.email = nextEmail;
  }

  const hoursPatch = diffNullableBilingual(
    values?.contact?.officeHours,
    originalSettings.contact?.officeHours
  );
  if (hoursPatch) contactUpdates.officeHours = hoursPatch;

  const nextMaps = trimStr(values?.contact?.googleMapsUrl) || null;
  const origMaps = trimStr(originalSettings.contact?.googleMapsUrl) || null;
  if (nextMaps !== origMaps) {
    contactUpdates.googleMapsUrl = nextMaps;
  }

  const nextLinks = (values?.contact?.socialLinks || []).map((item) => ({
    label: trimStr(item.label),
    url: trimStr(item.url),
  }));
  const origLinks = (originalSettings.contact?.socialLinks || []).map(
    (item) => ({
      label: trimStr(item.label),
      url: trimStr(item.url),
    })
  );
  if (JSON.stringify(nextLinks) !== JSON.stringify(origLinks)) {
    contactUpdates.socialLinks = nextLinks;
  }

  if (Object.keys(contactUpdates).length > 0) {
    updates.contact = contactUpdates;
  }

  const homepageUpdates = {};
  for (const { key } of HOMEPAGE_TEXT_FIELDS) {
    const fieldPatch = diffRequiredBilingual(
      values?.homepage?.[key],
      originalSettings.homepage?.[key]
    );
    if (fieldPatch) homepageUpdates[key] = fieldPatch;
  }

  const visUpdates = {};
  const origVis = originalSettings.homepage?.sectionsVisibility || {};
  const nextVis = values?.homepage?.sectionsVisibility || {};
  for (const k of HOMEPAGE_SECTION_KEYS) {
    const nextVal = nextVis[k] !== false;
    const origVal = origVis[k] !== false;
    if (nextVal !== origVal) visUpdates[k] = nextVal;
  }
  if (Object.keys(visUpdates).length > 0) {
    homepageUpdates.sectionsVisibility = visUpdates;
  }

  const nextOrder = normalizeSectionOrder(values?.homepage?.sectionOrder);
  const origOrder = normalizeSectionOrder(originalSettings.homepage?.sectionOrder);
  if (JSON.stringify(nextOrder) !== JSON.stringify(origOrder)) {
    homepageUpdates.sectionOrder = nextOrder;
  }

  if (Object.keys(homepageUpdates).length > 0) {
    updates.homepage = homepageUpdates;
  }

  const seoUpdates = {};
  for (const { key } of SEO_TEXT_FIELDS) {
    const fieldPatch = diffRequiredBilingual(
      values?.seo?.[key],
      originalSettings.seo?.[key]
    );
    if (fieldPatch) seoUpdates[key] = fieldPatch;
  }
  const ogPatch = diffMediaSlot(
    values?.seo?.ogImage,
    originalSettings.seo?.ogImage
  );
  if (ogPatch) seoUpdates.ogImage = ogPatch;

  if (Object.keys(seoUpdates).length > 0) {
    updates.seo = seoUpdates;
  }

  const hasChanges = Object.keys(updates).length > 0;
  if (!hasChanges) {
    return { hasChanges: false, payload: {} };
  }

  return {
    hasChanges: true,
    payload: {
      expectedVersion:
        typeof originalSettings.version === 'number'
          ? originalSettings.version
          : 0,
      ...updates,
    },
  };
}
