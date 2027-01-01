import { useCallback, useEffect, useRef, useState } from 'react';
import { MediaPickerModal } from '../../components/admin/MediaPickerModal.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { ADMIN_PERMISSIONS } from '../../constants/rbac.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  formatDashboardTimestamp,
  isRequestCanceled,
} from '../../services/dashboardService.js';
import {
  fetchAdminSettings,
  updateAdminSettings,
} from '../../services/settingsService.js';
import { cn } from '../../utils/cn.js';
import {
  buildUpdateSettingsPayload,
  createInitialSettingsFormValues,
  HOMEPAGE_SECTION_KEYS,
  HOMEPAGE_TEXT_FIELDS,
  MAX_SOCIAL_LINKS,
  MEDIA_SLOT_KEYS,
  validateSettingsForm,
} from '../../utils/settingsValidation.js';

const INPUT_CLASS =
  'mt-1.5 block w-full border border-bronze/40 bg-ivory px-3.5 py-2.5 text-sm text-charcoal focus:border-burgundy focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/30 disabled:cursor-not-allowed disabled:bg-sandstone/40';

/**
 * Website Settings Management page (/admin/settings).
 * Supports Super Admin bilingual updates with expectedVersion optimistic concurrency
 * and strict read-only rendering when lacking settings:manage.
 */
export default function AdminSettingsPage() {
  const { language, isGujarati, t } = useLanguage();
  const { hasPermission } = useAuth();
  const canManageSettings = hasPermission(ADMIN_PERMISSIONS.SETTINGS_MANAGE);

  const [settingsRecord, setSettingsRecord] = useState(null);
  const [values, setValues] = useState(() => createInitialSettingsFormValues(null));
  const [fieldErrors, setFieldErrors] = useState({});

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isReloading, setIsReloading] = useState(false);

  const [feedback, setFeedback] = useState(null);
  const [conflictState, setConflictState] = useState(null);
  const [pickerSlotKey, setPickerSlotKey] = useState(null);

  const isMountedRef = useRef(true);
  const abortRef = useRef(null);
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const loadSettings = useCallback(
    async ({ isConflictReload = false } = {}) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (isConflictReload) {
        setIsReloading(true);
      } else {
        setIsLoading(true);
      }
      setLoadError(null);

      try {
        const response = await fetchAdminSettings({ signal: controller.signal });
        if (!isMountedRef.current) return;

        const fetched = response?.data?.settings || null;
        setSettingsRecord(fetched);
        setValues(createInitialSettingsFormValues(fetched));
        setFieldErrors({});
        setConflictState(null);
      } catch (error) {
        if (!isMountedRef.current || isRequestCanceled(error)) return;
        setLoadError(
          error?.message || t('adminPortal.settings.errorFallback')
        );
      } finally {
        if (isMountedRef.current) {
          setIsLoading(false);
          setIsReloading(false);
        }
      }
    },
    [t]
  );

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const isDisabled = !canManageSettings || isSaving || isReloading;

  const clearFieldError = (key) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleBilingualChange = (groupKey, langKey, nextValue) => {
    setValues((prev) => ({
      ...prev,
      [groupKey]: {
        ...prev[groupKey],
        [langKey]: nextValue,
      },
    }));
    clearFieldError(`${groupKey}.${langKey}`);
    setFeedback(null);
  };

  const handleContactBilingualChange = (fieldKey, langKey, nextValue) => {
    setValues((prev) => ({
      ...prev,
      contact: {
        ...prev.contact,
        [fieldKey]: {
          ...prev.contact[fieldKey],
          [langKey]: nextValue,
        },
      },
    }));
    clearFieldError(`contact.${fieldKey}.${langKey}`);
    setFeedback(null);
  };

  const handleContactScalarChange = (fieldKey, nextValue) => {
    setValues((prev) => ({
      ...prev,
      contact: {
        ...prev.contact,
        [fieldKey]: nextValue,
      },
    }));
    clearFieldError(`contact.${fieldKey}`);
    setFeedback(null);
  };

  const handleMediaAltChange = (slotKey, langKey, nextValue) => {
    setValues((prev) => ({
      ...prev,
      media: {
        ...prev.media,
        [slotKey]: {
          ...prev.media[slotKey],
          alt: {
            ...prev.media[slotKey].alt,
            [langKey]: nextValue,
          },
        },
      },
    }));
    clearFieldError(`media.${slotKey}.alt.${langKey}`);
    setFeedback(null);
  };

  const handleAssignMediaSlot = (slotKey, asset) => {
    if (!slotKey || !asset) return;
    if (slotKey === 'seoOgImage') {
      setValues((prev) => ({
        ...prev,
        seo: {
          ...prev.seo,
          ogImage: {
            url: asset.url || '',
            publicId: asset.publicId || '',
            alt: {
              en: asset.alt?.en || prev.seo.ogImage.alt.en || '',
              gu: asset.alt?.gu || prev.seo.ogImage.alt.gu || '',
            },
          },
        },
      }));
      setFeedback(null);
      return;
    }
    setValues((prev) => ({
      ...prev,
      media: {
        ...prev.media,
        [slotKey]: {
          url: asset.url || '',
          publicId: asset.publicId || '',
          alt: {
            en: asset.alt?.en || prev.media[slotKey].alt.en || '',
            gu: asset.alt?.gu || prev.media[slotKey].alt.gu || '',
          },
        },
      },
    }));
    setFeedback(null);
  };

  const handleHomepageBilingualChange = (fieldKey, langKey, nextValue) => {
    setValues((prev) => ({
      ...prev,
      homepage: {
        ...prev.homepage,
        [fieldKey]: {
          ...prev.homepage[fieldKey],
          [langKey]: nextValue,
        },
      },
    }));
    clearFieldError(`homepage.${fieldKey}.${langKey}`);
    setFeedback(null);
  };

  const handleHomepageVisibilityToggle = (sectionKey) => {
    if (isDisabled) return;
    setValues((prev) => ({
      ...prev,
      homepage: {
        ...prev.homepage,
        sectionsVisibility: {
          ...prev.homepage.sectionsVisibility,
          [sectionKey]: !prev.homepage.sectionsVisibility[sectionKey],
        },
      },
    }));
    setFeedback(null);
  };

  const handleMoveHomepageSection = (index, direction) => {
    if (isDisabled) return;
    setValues((prev) => {
      const order = [...(prev.homepage.sectionOrder || HOMEPAGE_SECTION_KEYS)];
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= order.length) return prev;
      [order[index], order[targetIndex]] = [order[targetIndex], order[index]];
      return {
        ...prev,
        homepage: {
          ...prev.homepage,
          sectionOrder: order,
        },
      };
    });
    setFeedback(null);
  };

  const handleSeoBilingualChange = (fieldKey, langKey, nextValue) => {
    setValues((prev) => ({
      ...prev,
      seo: {
        ...prev.seo,
        [fieldKey]: {
          ...prev.seo[fieldKey],
          [langKey]: nextValue,
        },
      },
    }));
    clearFieldError(`seo.${fieldKey}.${langKey}`);
    setFeedback(null);
  };

  const handleClearMediaSlot = (slotKey) => {
    setValues((prev) => ({
      ...prev,
      media: {
        ...prev.media,
        [slotKey]: {
          ...prev.media[slotKey],
          url: '',
          publicId: '',
        },
      },
    }));
    setFeedback(null);
  };

  const handleAddSocialLink = () => {
    if (isDisabled) return;
    setValues((prev) => {
      if (prev.contact.socialLinks.length >= MAX_SOCIAL_LINKS) return prev;
      return {
        ...prev,
        contact: {
          ...prev.contact,
          socialLinks: [...prev.contact.socialLinks, { label: '', url: '' }],
        },
      };
    });
    clearFieldError('contact.socialLinks');
    setFeedback(null);
  };

  const handleSocialLinkChange = (index, fieldKey, nextValue) => {
    setValues((prev) => {
      const updated = prev.contact.socialLinks.map((item, idx) =>
        idx === index ? { ...item, [fieldKey]: nextValue } : item
      );
      return {
        ...prev,
        contact: {
          ...prev.contact,
          socialLinks: updated,
        },
      };
    });
    clearFieldError(`contact.socialLinks.${index}.${fieldKey}`);
    setFeedback(null);
  };

  const handleRemoveSocialLink = (index) => {
    if (isDisabled) return;
    setValues((prev) => ({
      ...prev,
      contact: {
        ...prev.contact,
        socialLinks: prev.contact.socialLinks.filter((_, idx) => idx !== index),
      },
    }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        if (key.startsWith('contact.socialLinks')) {
          delete next[key];
        }
      });
      return next;
    });
    setFeedback(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canManageSettings || isSubmittingRef.current) return;

    const validationErrors = validateSettingsForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setFeedback({
        variant: 'error',
        message: t('adminPortal.settings.validation.summaryError'),
      });
      return;
    }

    const { payload, hasChanges } = buildUpdateSettingsPayload(
      values,
      settingsRecord
    );
    if (!hasChanges) {
      setFeedback({
        variant: 'info',
        message: t('adminPortal.settings.noChangesNotice'),
      });
      return;
    }

    isSubmittingRef.current = true;
    setIsSaving(true);
    setFeedback(null);
    setConflictState(null);

    try {
      const response = await updateAdminSettings(payload);
      if (!isMountedRef.current) return;

      const updated = response?.data?.settings || null;
      setSettingsRecord(updated);
      setValues(createInitialSettingsFormValues(updated));
      setFieldErrors({});
      setFeedback({
        variant: 'info',
        message: t('adminPortal.settings.savedSuccess'),
      });
    } catch (error) {
      if (!isMountedRef.current) return;

      if (error?.status === 409) {
        setConflictState({
          message:
            error?.message || t('adminPortal.settings.conflictMessage'),
        });
      } else {
        setFeedback({
          variant: 'error',
          message:
            error?.message || t('adminPortal.settings.errorFallback'),
        });
      }
    } finally {
      isSubmittingRef.current = false;
      if (isMountedRef.current) {
        setIsSaving(false);
      }
    }
  };

  const renderErrorText = (key) => {
    const code = fieldErrors[key];
    if (!code) return null;
    return (
      <p role="alert" className="mt-1 text-xs text-burgundy">
        {t(`adminPortal.settings.validation.${code}`)}
      </p>
    );
  };

  if (isLoading) {
    return (
      <StatusState
        variant="loading"
        lang={isGujarati ? 'gu' : 'en'}
        title={t('adminPortal.settings.loadingTitle')}
        message={t('adminPortal.settings.loadingMessage')}
      />
    );
  }

  if (loadError) {
    return (
      <StatusState
        variant="error"
        lang={isGujarati ? 'gu' : 'en'}
        title={t('adminPortal.settings.errorTitle')}
        message={loadError}
        actionLabel={t('adminPortal.settings.retryLabel')}
        onAction={() => loadSettings()}
      />
    );
  }

  return (
    <div
      lang={isGujarati ? 'gu' : 'en'}
      className={cn('space-y-6', isGujarati && 'font-gujarati-body')}
    >
      <div className="flex flex-col gap-3 border-b border-bronze/25 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-bronze">
            {t('adminPortal.settings.eyebrow')}
          </p>
          <h1
            className={cn(
              'mt-2 text-2xl font-semibold text-charcoal sm:text-3xl',
              isGujarati ? 'font-gujarati-heading' : 'font-heading'
            )}
          >
            {t('adminPortal.settings.title')}
          </h1>
          <p className="mt-1 text-sm text-charcoal/80">
            {t('adminPortal.settings.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">
            {t('adminPortal.settings.versionLabel')}: {settingsRecord?.version ?? 0}
          </Badge>
          {settingsRecord?.updatedAt && (
            <span className="text-xs text-charcoal/70">
              {t('adminPortal.settings.lastUpdatedLabel')}:{' '}
              {formatDashboardTimestamp(settingsRecord.updatedAt, language)}
            </span>
          )}
        </div>
      </div>

      {!canManageSettings && (
        <StatusState
          variant="info"
          title={t('adminPortal.settings.readOnlyNotice')}
        />
      )}

      {conflictState && (
        <StatusState
          variant="error"
          title={t('adminPortal.settings.conflictTitle')}
          message={t('adminPortal.settings.conflictMessage')}
          actionLabel={
            isReloading
              ? t('adminPortal.settings.reloadingLabel')
              : t('adminPortal.settings.reloadLatestButton')
          }
          actionDisabled={isReloading}
          onAction={() => loadSettings({ isConflictReload: true })}
        />
      )}

      {feedback && (
        <StatusState variant={feedback.variant} title={feedback.message} />
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* 1. Mandal Identity */}
        <Card padding="lg" className="space-y-4">
          <div className="border-b border-bronze/20 pb-3">
            <h2
              className={cn(
                'text-lg font-semibold text-charcoal',
                isGujarati ? 'font-gujarati-heading' : 'font-heading'
              )}
            >
              {t('adminPortal.settings.identitySection.heading')}
            </h2>
            <p className="mt-1 text-xs text-charcoal/75">
              {t('adminPortal.settings.identitySection.subtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="settings-mandal-en"
                className="block text-sm font-medium text-charcoal"
              >
                {t('adminPortal.settings.identitySection.mandalNameEn')}
              </label>
              <input
                id="settings-mandal-en"
                type="text"
                lang="en"
                disabled={isDisabled}
                value={values.mandalName.en}
                onChange={(e) =>
                  handleBilingualChange('mandalName', 'en', e.target.value)
                }
                className={INPUT_CLASS}
              />
              {renderErrorText('mandalName.en')}
            </div>

            <div>
              <label
                htmlFor="settings-mandal-gu"
                className="block text-sm font-medium text-charcoal"
              >
                {t('adminPortal.settings.identitySection.mandalNameGu')}
              </label>
              <input
                id="settings-mandal-gu"
                type="text"
                lang="gu"
                disabled={isDisabled}
                value={values.mandalName.gu}
                onChange={(e) =>
                  handleBilingualChange('mandalName', 'gu', e.target.value)
                }
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
              {renderErrorText('mandalName.gu')}
            </div>

            <div>
              <label
                htmlFor="settings-tagline-en"
                className="block text-sm font-medium text-charcoal"
              >
                {t('adminPortal.settings.identitySection.taglineEn')}
              </label>
              <input
                id="settings-tagline-en"
                type="text"
                lang="en"
                disabled={isDisabled}
                value={values.tagline.en}
                onChange={(e) =>
                  handleBilingualChange('tagline', 'en', e.target.value)
                }
                className={INPUT_CLASS}
              />
              {renderErrorText('tagline.en')}
            </div>

            <div>
              <label
                htmlFor="settings-tagline-gu"
                className="block text-sm font-medium text-charcoal"
              >
                {t('adminPortal.settings.identitySection.taglineGu')}
              </label>
              <input
                id="settings-tagline-gu"
                type="text"
                lang="gu"
                disabled={isDisabled}
                value={values.tagline.gu}
                onChange={(e) =>
                  handleBilingualChange('tagline', 'gu', e.target.value)
                }
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
              {renderErrorText('tagline.gu')}
            </div>

            <div>
              <label
                htmlFor="settings-est-en"
                className="block text-sm font-medium text-charcoal"
              >
                {t('adminPortal.settings.identitySection.estYearEn')}
              </label>
              <input
                id="settings-est-en"
                type="text"
                lang="en"
                disabled={isDisabled}
                value={values.establishmentYear.en}
                onChange={(e) =>
                  handleBilingualChange('establishmentYear', 'en', e.target.value)
                }
                className={INPUT_CLASS}
              />
              {renderErrorText('establishmentYear.en')}
            </div>

            <div>
              <label
                htmlFor="settings-est-gu"
                className="block text-sm font-medium text-charcoal"
              >
                {t('adminPortal.settings.identitySection.estYearGu')}
              </label>
              <input
                id="settings-est-gu"
                type="text"
                lang="gu"
                disabled={isDisabled}
                value={values.establishmentYear.gu}
                onChange={(e) =>
                  handleBilingualChange('establishmentYear', 'gu', e.target.value)
                }
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
              {renderErrorText('establishmentYear.gu')}
            </div>
          </div>
          <p className="text-xs text-charcoal/70">
            {t('adminPortal.settings.identitySection.estYearHint')}
          </p>
        </Card>

        {/* 2. Official Contact Details */}
        <Card padding="lg" className="space-y-4">
          <div className="border-b border-bronze/20 pb-3">
            <h2
              className={cn(
                'text-lg font-semibold text-charcoal',
                isGujarati ? 'font-gujarati-heading' : 'font-heading'
              )}
            >
              {t('adminPortal.settings.contactSection.heading')}
            </h2>
            <p className="mt-1 text-xs text-charcoal/75">
              {t('adminPortal.settings.contactSection.subtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="settings-address-en"
                className="block text-sm font-medium text-charcoal"
              >
                {t('adminPortal.settings.contactSection.addressEn')}
              </label>
              <textarea
                id="settings-address-en"
                rows={3}
                lang="en"
                disabled={isDisabled}
                value={values.contact.address.en}
                onChange={(e) =>
                  handleContactBilingualChange('address', 'en', e.target.value)
                }
                className={INPUT_CLASS}
              />
              {renderErrorText('contact.address.en')}
            </div>

            <div>
              <label
                htmlFor="settings-address-gu"
                className="block text-sm font-medium text-charcoal"
              >
                {t('adminPortal.settings.contactSection.addressGu')}
              </label>
              <textarea
                id="settings-address-gu"
                rows={3}
                lang="gu"
                disabled={isDisabled}
                value={values.contact.address.gu}
                onChange={(e) =>
                  handleContactBilingualChange('address', 'gu', e.target.value)
                }
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
              {renderErrorText('contact.address.gu')}
            </div>

            <div>
              <label
                htmlFor="settings-phone-en"
                className="block text-sm font-medium text-charcoal"
              >
                {t('adminPortal.settings.contactSection.phoneEn')}
              </label>
              <input
                id="settings-phone-en"
                type="text"
                lang="en"
                disabled={isDisabled}
                value={values.contact.phone.en}
                onChange={(e) =>
                  handleContactBilingualChange('phone', 'en', e.target.value)
                }
                className={INPUT_CLASS}
              />
              {renderErrorText('contact.phone.en')}
            </div>

            <div>
              <label
                htmlFor="settings-phone-gu"
                className="block text-sm font-medium text-charcoal"
              >
                {t('adminPortal.settings.contactSection.phoneGu')}
              </label>
              <input
                id="settings-phone-gu"
                type="text"
                lang="gu"
                disabled={isDisabled}
                value={values.contact.phone.gu}
                onChange={(e) =>
                  handleContactBilingualChange('phone', 'gu', e.target.value)
                }
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
              {renderErrorText('contact.phone.gu')}
            </div>

            <div>
              <label
                htmlFor="settings-hours-en"
                className="block text-sm font-medium text-charcoal"
              >
                {t('adminPortal.settings.contactSection.officeHoursEn')}
              </label>
              <input
                id="settings-hours-en"
                type="text"
                lang="en"
                disabled={isDisabled}
                value={values.contact.officeHours.en}
                onChange={(e) =>
                  handleContactBilingualChange('officeHours', 'en', e.target.value)
                }
                className={INPUT_CLASS}
              />
              {renderErrorText('contact.officeHours.en')}
            </div>

            <div>
              <label
                htmlFor="settings-hours-gu"
                className="block text-sm font-medium text-charcoal"
              >
                {t('adminPortal.settings.contactSection.officeHoursGu')}
              </label>
              <input
                id="settings-hours-gu"
                type="text"
                lang="gu"
                disabled={isDisabled}
                value={values.contact.officeHours.gu}
                onChange={(e) =>
                  handleContactBilingualChange('officeHours', 'gu', e.target.value)
                }
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
              {renderErrorText('contact.officeHours.gu')}
            </div>

            <div>
              <label
                htmlFor="settings-email"
                className="block text-sm font-medium text-charcoal"
              >
                {t('adminPortal.settings.contactSection.email')}
              </label>
              <input
                id="settings-email"
                type="email"
                disabled={isDisabled}
                value={values.contact.email}
                onChange={(e) =>
                  handleContactScalarChange('email', e.target.value)
                }
                className={INPUT_CLASS}
              />
              {renderErrorText('contact.email')}
            </div>

            <div>
              <label
                htmlFor="settings-maps-url"
                className="block text-sm font-medium text-charcoal"
              >
                {t('adminPortal.settings.contactSection.googleMapsUrl')}
              </label>
              <input
                id="settings-maps-url"
                type="url"
                disabled={isDisabled}
                value={values.contact.googleMapsUrl}
                onChange={(e) =>
                  handleContactScalarChange('googleMapsUrl', e.target.value)
                }
                className={INPUT_CLASS}
              />
              {renderErrorText('contact.googleMapsUrl')}
            </div>
          </div>
        </Card>

        {/* 3. Social Media Links */}
        <Card padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-bronze/20 pb-3">
            <div>
              <h2
                className={cn(
                  'text-lg font-semibold text-charcoal',
                  isGujarati ? 'font-gujarati-heading' : 'font-heading'
                )}
              >
                {t('adminPortal.settings.socialSection.heading')}
              </h2>
              <p className="mt-1 text-xs text-charcoal/75">
                {t('adminPortal.settings.socialSection.subtitle')}
              </p>
            </div>
            {canManageSettings && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddSocialLink}
                disabled={
                  isDisabled ||
                  values.contact.socialLinks.length >= MAX_SOCIAL_LINKS
                }
              >
                {t('adminPortal.settings.socialSection.addButton')}
              </Button>
            )}
          </div>

          {renderErrorText('contact.socialLinks')}

          {values.contact.socialLinks.length === 0 ? (
            <p className="text-sm text-charcoal/70">
              {t('adminPortal.settings.socialSection.emptyMessage')}
            </p>
          ) : (
            <div className="space-y-3">
              {values.contact.socialLinks.map((link, index) => (
                <div
                  key={`social-link-${index}`}
                  className="grid grid-cols-1 gap-3 border border-bronze/20 bg-sandstone/20 p-3 md:grid-cols-12 md:items-start"
                >
                  <div className="md:col-span-4">
                    <label
                      htmlFor={`social-label-${index}`}
                      className="block text-xs font-medium text-charcoal"
                    >
                      {t('adminPortal.settings.socialSection.labelField')}
                    </label>
                    <input
                      id={`social-label-${index}`}
                      type="text"
                      disabled={isDisabled}
                      value={link.label}
                      onChange={(e) =>
                        handleSocialLinkChange(index, 'label', e.target.value)
                      }
                      className={INPUT_CLASS}
                    />
                    {renderErrorText(`contact.socialLinks.${index}.label`)}
                  </div>

                  <div className="md:col-span-6">
                    <label
                      htmlFor={`social-url-${index}`}
                      className="block text-xs font-medium text-charcoal"
                    >
                      {t('adminPortal.settings.socialSection.urlField')}
                    </label>
                    <input
                      id={`social-url-${index}`}
                      type="url"
                      disabled={isDisabled}
                      value={link.url}
                      onChange={(e) =>
                        handleSocialLinkChange(index, 'url', e.target.value)
                      }
                      className={INPUT_CLASS}
                    />
                    {renderErrorText(`contact.socialLinks.${index}.url`)}
                  </div>

                  {canManageSettings && (
                    <div className="flex items-end pt-5 md:col-span-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isDisabled}
                        onClick={() => handleRemoveSocialLink(index)}
                      >
                        {t('adminPortal.settings.socialSection.removeButton')}
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* 4. Website Media Slots */}
        <Card padding="lg" className="space-y-4">
          <div className="border-b border-bronze/20 pb-3">
            <h2
              className={cn(
                'text-lg font-semibold text-charcoal',
                isGujarati ? 'font-gujarati-heading' : 'font-heading'
              )}
            >
              {t('adminPortal.settings.mediaSection.heading')}
            </h2>
            <p className="mt-1 text-xs text-charcoal/75">
              {t('adminPortal.settings.mediaSection.subtitle')}
            </p>
          </div>

          <div className="space-y-4">
            {MEDIA_SLOT_KEYS.map((slotKey) => {
              const slot = values.media[slotKey];
              return (
                <div
                  key={slotKey}
                  className="border border-bronze/25 bg-sandstone/15 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-charcoal">
                      {t(`adminPortal.settings.mediaSection.slotNames.${slotKey}`)}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      {canManageSettings && (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isDisabled}
                            onClick={() => setPickerSlotKey(slotKey)}
                          >
                            {t('adminPortal.settings.mediaSection.selectImageButton')}
                          </Button>
                          {slot.url && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={isDisabled}
                              onClick={() => handleClearMediaSlot(slotKey)}
                            >
                              {t('adminPortal.settings.mediaSection.clearImageButton')}
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {slot.url && (
                    <img
                      src={slot.url}
                      alt={slot.alt.en || slotKey}
                      className="h-24 w-auto border border-bronze/25 bg-ivory object-contain p-1"
                    />
                  )}

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div>
                      <p className="text-xs font-medium text-charcoal/75">
                        {t('adminPortal.settings.mediaSection.urlLabel')}
                      </p>
                      <p className="mt-1 break-all border border-bronze/20 bg-sandstone/30 px-3 py-2 text-xs text-charcoal/80">
                        {slot.url ||
                          t('adminPortal.settings.mediaSection.notAssigned')}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-charcoal/75">
                        {t('adminPortal.settings.mediaSection.publicIdLabel')}
                      </p>
                      <p className="mt-1 break-all border border-bronze/20 bg-sandstone/30 px-3 py-2 text-xs text-charcoal/80">
                        {slot.publicId ||
                          t('adminPortal.settings.mediaSection.notAssigned')}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label
                        htmlFor={`media-${slotKey}-alt-en`}
                        className="block text-xs font-medium text-charcoal"
                      >
                        {t('adminPortal.settings.mediaSection.altEnLabel')}
                      </label>
                      <input
                        id={`media-${slotKey}-alt-en`}
                        type="text"
                        lang="en"
                        disabled={isDisabled}
                        value={slot.alt.en}
                        onChange={(e) =>
                          handleMediaAltChange(slotKey, 'en', e.target.value)
                        }
                        className={INPUT_CLASS}
                      />
                      {renderErrorText(`media.${slotKey}.alt.en`)}
                    </div>

                    <div>
                      <label
                        htmlFor={`media-${slotKey}-alt-gu`}
                        className="block text-xs font-medium text-charcoal"
                      >
                        {t('adminPortal.settings.mediaSection.altGuLabel')}
                      </label>
                      <input
                        id={`media-${slotKey}-alt-gu`}
                        type="text"
                        lang="gu"
                        disabled={isDisabled}
                        value={slot.alt.gu}
                        onChange={(e) =>
                          handleMediaAltChange(slotKey, 'gu', e.target.value)
                        }
                        className={cn(INPUT_CLASS, 'font-gujarati-body')}
                      />
                      {renderErrorText(`media.${slotKey}.alt.gu`)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* 5. Homepage Content & Section Layout */}
        <Card padding="lg" className="space-y-5">
          <div className="border-b border-bronze/20 pb-3">
            <h2
              className={cn(
                'text-lg font-semibold text-charcoal',
                isGujarati ? 'font-gujarati-heading' : 'font-heading'
              )}
            >
              {t('adminPortal.settings.homepageSection.heading')}
            </h2>
            <p className="mt-1 text-xs text-charcoal/75">
              {t('adminPortal.settings.homepageSection.subtitle')}
            </p>
          </div>

          <div className="space-y-4">
            {HOMEPAGE_TEXT_FIELDS.map(({ key }) => (
              <div key={key} className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor={`hp-${key}-en`}
                    className="block text-xs font-medium text-charcoal"
                  >
                    {t(`adminPortal.settings.homepageSection.fields.${key}`)} (EN)
                  </label>
                  <input
                    id={`hp-${key}-en`}
                    type="text"
                    lang="en"
                    disabled={isDisabled}
                    value={values.homepage?.[key]?.en || ''}
                    onChange={(e) =>
                      handleHomepageBilingualChange(key, 'en', e.target.value)
                    }
                    className={INPUT_CLASS}
                  />
                  {renderErrorText(`homepage.${key}.en`)}
                </div>
                <div>
                  <label
                    htmlFor={`hp-${key}-gu`}
                    className="block text-xs font-medium text-charcoal"
                  >
                    {t(`adminPortal.settings.homepageSection.fields.${key}`)} (GU)
                  </label>
                  <input
                    id={`hp-${key}-gu`}
                    type="text"
                    lang="gu"
                    disabled={isDisabled}
                    value={values.homepage?.[key]?.gu || ''}
                    onChange={(e) =>
                      handleHomepageBilingualChange(key, 'gu', e.target.value)
                    }
                    className={cn(INPUT_CLASS, 'font-gujarati-body')}
                  />
                  {renderErrorText(`homepage.${key}.gu`)}
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-bronze/20 pt-4 space-y-3">
            <h3 className="text-sm font-semibold text-charcoal">
              {t('adminPortal.settings.homepageSection.layoutHeading')}
            </h3>
            <div className="space-y-2">
              {(values.homepage?.sectionOrder || HOMEPAGE_SECTION_KEYS).map(
                (sectionKey, idx, arr) => (
                  <div
                    key={sectionKey}
                    className="flex flex-wrap items-center justify-between gap-3 border border-bronze/20 bg-sandstone/15 px-3 py-2"
                  >
                    <label className="flex items-center gap-2 text-xs font-medium text-charcoal">
                      <input
                        type="checkbox"
                        disabled={isDisabled}
                        checked={
                          values.homepage?.sectionsVisibility?.[sectionKey] !==
                          false
                        }
                        onChange={() =>
                          handleHomepageVisibilityToggle(sectionKey)
                        }
                        className="h-4 w-4 accent-burgundy"
                      />
                      <span>
                        {t(
                          `adminPortal.settings.homepageSection.sections.${sectionKey}`
                        )}
                      </span>
                    </label>

                    {canManageSettings && (
                      <div className="flex gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isDisabled || idx === 0}
                          onClick={() => handleMoveHomepageSection(idx, -1)}
                        >
                          {t('adminPortal.settings.homepageSection.moveUp')}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isDisabled || idx === arr.length - 1}
                          onClick={() => handleMoveHomepageSection(idx, 1)}
                        >
                          {t('adminPortal.settings.homepageSection.moveDown')}
                        </Button>
                      </div>
                    )}
                  </div>
                )
              )}
            </div>
          </div>
        </Card>

        {/* 6. SEO Metadata & Open Graph */}
        <Card padding="lg" className="space-y-4">
          <div className="border-b border-bronze/20 pb-3">
            <h2
              className={cn(
                'text-lg font-semibold text-charcoal',
                isGujarati ? 'font-gujarati-heading' : 'font-heading'
              )}
            >
              {t('adminPortal.settings.seoSection.heading')}
            </h2>
            <p className="mt-1 text-xs text-charcoal/75">
              {t('adminPortal.settings.seoSection.subtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="seo-title-en"
                className="block text-xs font-medium text-charcoal"
              >
                {t('adminPortal.settings.seoSection.metaTitleEn')}
              </label>
              <input
                id="seo-title-en"
                type="text"
                lang="en"
                disabled={isDisabled}
                value={values.seo?.defaultMetaTitle?.en || ''}
                onChange={(e) =>
                  handleSeoBilingualChange(
                    'defaultMetaTitle',
                    'en',
                    e.target.value
                  )
                }
                className={INPUT_CLASS}
              />
              {renderErrorText('seo.defaultMetaTitle.en')}
            </div>

            <div>
              <label
                htmlFor="seo-title-gu"
                className="block text-xs font-medium text-charcoal"
              >
                {t('adminPortal.settings.seoSection.metaTitleGu')}
              </label>
              <input
                id="seo-title-gu"
                type="text"
                lang="gu"
                disabled={isDisabled}
                value={values.seo?.defaultMetaTitle?.gu || ''}
                onChange={(e) =>
                  handleSeoBilingualChange(
                    'defaultMetaTitle',
                    'gu',
                    e.target.value
                  )
                }
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
              {renderErrorText('seo.defaultMetaTitle.gu')}
            </div>

            <div>
              <label
                htmlFor="seo-desc-en"
                className="block text-xs font-medium text-charcoal"
              >
                {t('adminPortal.settings.seoSection.metaDescEn')}
              </label>
              <textarea
                id="seo-desc-en"
                rows={2}
                lang="en"
                disabled={isDisabled}
                value={values.seo?.defaultMetaDescription?.en || ''}
                onChange={(e) =>
                  handleSeoBilingualChange(
                    'defaultMetaDescription',
                    'en',
                    e.target.value
                  )
                }
                className={INPUT_CLASS}
              />
              {renderErrorText('seo.defaultMetaDescription.en')}
            </div>

            <div>
              <label
                htmlFor="seo-desc-gu"
                className="block text-xs font-medium text-charcoal"
              >
                {t('adminPortal.settings.seoSection.metaDescGu')}
              </label>
              <textarea
                id="seo-desc-gu"
                rows={2}
                lang="gu"
                disabled={isDisabled}
                value={values.seo?.defaultMetaDescription?.gu || ''}
                onChange={(e) =>
                  handleSeoBilingualChange(
                    'defaultMetaDescription',
                    'gu',
                    e.target.value
                  )
                }
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
              {renderErrorText('seo.defaultMetaDescription.gu')}
            </div>

            <div>
              <label
                htmlFor="seo-keywords-en"
                className="block text-xs font-medium text-charcoal"
              >
                {t('adminPortal.settings.seoSection.keywordsEn')}
              </label>
              <input
                id="seo-keywords-en"
                type="text"
                lang="en"
                disabled={isDisabled}
                value={values.seo?.keywords?.en || ''}
                onChange={(e) =>
                  handleSeoBilingualChange('keywords', 'en', e.target.value)
                }
                className={INPUT_CLASS}
              />
              {renderErrorText('seo.keywords.en')}
            </div>

            <div>
              <label
                htmlFor="seo-keywords-gu"
                className="block text-xs font-medium text-charcoal"
              >
                {t('adminPortal.settings.seoSection.keywordsGu')}
              </label>
              <input
                id="seo-keywords-gu"
                type="text"
                lang="gu"
                disabled={isDisabled}
                value={values.seo?.keywords?.gu || ''}
                onChange={(e) =>
                  handleSeoBilingualChange('keywords', 'gu', e.target.value)
                }
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
              {renderErrorText('seo.keywords.gu')}
            </div>
          </div>

          <div className="border-t border-bronze/20 pt-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-charcoal">
                {t('adminPortal.settings.seoSection.ogImageLabel')}
              </p>
              <p className="text-xs text-charcoal/70 break-all">
                {values.seo?.ogImage?.url ||
                  t('adminPortal.settings.mediaSection.notAssigned')}
              </p>
            </div>
            {canManageSettings && (
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isDisabled}
                  onClick={() => setPickerSlotKey('seoOgImage')}
                >
                  {t('adminPortal.settings.mediaSection.selectImageButton')}
                </Button>
                {values.seo?.ogImage?.url && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isDisabled}
                    onClick={() =>
                      setValues((prev) => ({
                        ...prev,
                        seo: {
                          ...prev.seo,
                          ogImage: { ...prev.seo.ogImage, url: '', publicId: '' },
                        },
                      }))
                    }
                  >
                    {t('adminPortal.settings.mediaSection.clearImageButton')}
                  </Button>
                )}
              </div>
            )}
          </div>
        </Card>

        {canManageSettings && (
          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={isReloading || isSaving}
              onClick={() => loadSettings({ isConflictReload: true })}
            >
              {isReloading
                ? t('adminPortal.settings.reloadingLabel')
                : t('adminPortal.settings.reloadLatestButton')}
            </Button>
            <Button type="submit" disabled={isDisabled}>
              {isSaving
                ? t('adminPortal.settings.savingButton')
                : t('adminPortal.settings.saveButton')}
            </Button>
          </div>
        )}
      </form>

      <MediaPickerModal
        isOpen={Boolean(pickerSlotKey)}
        defaultCategory={
          pickerSlotKey === 'officialLogo' ? 'general' : 'banners'
        }
        onSelectAsset={(asset) => handleAssignMediaSlot(pickerSlotKey, asset)}
        onClose={() => setPickerSlotKey(null)}
      />
    </div>
  );
}
