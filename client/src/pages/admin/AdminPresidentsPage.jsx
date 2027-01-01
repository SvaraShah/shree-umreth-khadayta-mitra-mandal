import { useCallback, useEffect, useRef, useState } from 'react';
import { MediaPickerModal } from '../../components/admin/MediaPickerModal.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { isRequestCanceled } from '../../services/dashboardService.js';
import {
  createPerson,
  createPresidentTenure,
  deletePerson,
  deletePresidentTenure,
  listPersons,
  listPresidentTenures,
  updatePerson,
  updatePresidentTenure,
} from '../../services/leadershipService.js';
import { cn } from '../../utils/cn.js';

const INPUT_CLASS =
  'mt-1 block w-full border border-bronze/40 bg-ivory px-3 py-2 text-sm text-charcoal focus:border-burgundy focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/30';

const STATUS_OPTIONS = ['draft', 'published', 'unpublished', 'archived'];

/**
 * Our Presidents & Shared Person Profiles Management (/admin/presidents).
 */
export default function AdminPresidentsPage() {
  const { isGujarati, t } = useLanguage();

  const [persons, setPersons] = useState([]);
  const [tenures, setTenures] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  // Person Form
  const [editingPersonId, setEditingPersonId] = useState(null);
  const [personNameEn, setPersonNameEn] = useState('');
  const [personNameGu, setPersonNameGu] = useState('');
  const [personBioEn, setPersonBioEn] = useState('');
  const [personBioGu, setPersonBioGu] = useState('');
  const [personPhoto, setPersonPhoto] = useState({ url: '', publicId: '', alt: { en: '', gu: '' } });
  const [isSavingPerson, setIsSavingPerson] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Tenure Form
  const [editingTenureId, setEditingTenureId] = useState(null);
  const [tenurePersonId, setTenurePersonId] = useState('');
  const [tenureFromYear, setTenureFromYear] = useState('');
  const [tenureToYear, setTenureToYear] = useState('');
  const [tenureIsCurrent, setTenureIsCurrent] = useState(false);
  const [tenureAchEn, setTenureAchEn] = useState('');
  const [tenureAchGu, setTenureAchGu] = useState('');
  const [tenureOrder, setTenureOrder] = useState(0);
  const [tenureStatus, setTenureStatus] = useState('draft');
  const [isSavingTenure, setIsSavingTenure] = useState(false);

  const isMountedRef = useRef(true);
  const abortRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const loadData = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setLoadError(null);

    try {
      const [personsRes, tenuresRes] = await Promise.all([
        listPersons({ signal: controller.signal }),
        listPresidentTenures({ signal: controller.signal }),
      ]);
      if (!isMountedRef.current) return;

      const fetchedPersons = Array.isArray(personsRes?.data?.persons)
        ? personsRes.data.persons
        : [];
      setPersons(fetchedPersons);
      setTenures(
        Array.isArray(tenuresRes?.data?.tenures) ? tenuresRes.data.tenures : []
      );
      if (!tenurePersonId && fetchedPersons[0]) {
        setTenurePersonId(fetchedPersons[0].id);
      }
    } catch (error) {
      if (!isMountedRef.current || isRequestCanceled(error)) return;
      setLoadError(error?.message || t('adminPortal.presidents.loadError'));
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [t, tenurePersonId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetPersonForm = () => {
    setEditingPersonId(null);
    setPersonNameEn('');
    setPersonNameGu('');
    setPersonBioEn('');
    setPersonBioGu('');
    setPersonPhoto({ url: '', publicId: '', alt: { en: '', gu: '' } });
  };

  const resetTenureForm = () => {
    setEditingTenureId(null);
    setTenureFromYear('');
    setTenureToYear('');
    setTenureIsCurrent(false);
    setTenureAchEn('');
    setTenureAchGu('');
    setTenureOrder(0);
    setTenureStatus('draft');
  };

  const handleSavePerson = async (event) => {
    event.preventDefault();
    if (isSavingPerson) return;

    if (!personNameEn.trim()) {
      setFeedback({
        variant: 'error',
        message: t('adminPortal.presidents.personValidationName'),
      });
      return;
    }

    setIsSavingPerson(true);
    setFeedback(null);

    const payload = {
      fullName: { en: personNameEn.trim(), gu: personNameGu.trim() },
      biography: { en: personBioEn.trim(), gu: personBioGu.trim() },
      photo: {
        url: personPhoto.url || null,
        publicId: personPhoto.publicId || null,
        alt: {
          en: personPhoto.alt?.en || '',
          gu: personPhoto.alt?.gu || '',
        },
      },
    };

    try {
      if (editingPersonId) {
        await updatePerson(editingPersonId, payload);
      } else {
        await createPerson(payload);
      }
      if (!isMountedRef.current) return;
      resetPersonForm();
      setFeedback({
        variant: 'info',
        message: t('adminPortal.presidents.personSaved'),
      });
      await loadData();
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.presidents.loadError'),
      });
    } finally {
      if (isMountedRef.current) setIsSavingPerson(false);
    }
  };

  const handleDeletePerson = async (personId) => {
    setFeedback(null);
    try {
      await deletePerson(personId);
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'info',
        message: t('adminPortal.presidents.personDeleted'),
      });
      await loadData();
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.presidents.loadError'),
      });
    }
  };

  const handleSaveTenure = async (event) => {
    event.preventDefault();
    if (isSavingTenure) return;

    const fromNum = Number.parseInt(tenureFromYear, 10);
    const toNum = tenureIsCurrent
      ? null
      : tenureToYear.trim()
      ? Number.parseInt(tenureToYear, 10)
      : null;

    if (!tenurePersonId || Number.isNaN(fromNum)) {
      setFeedback({
        variant: 'error',
        message: t('adminPortal.presidents.tenureValidationRequired'),
      });
      return;
    }

    setIsSavingTenure(true);
    setFeedback(null);

    const payload = {
      personId: tenurePersonId,
      fromYear: fromNum,
      toYear: toNum,
      achievements: { en: tenureAchEn.trim(), gu: tenureAchGu.trim() },
      displayOrder: Number(tenureOrder) || 0,
      status: tenureStatus,
    };

    try {
      if (editingTenureId) {
        await updatePresidentTenure(editingTenureId, payload);
      } else {
        await createPresidentTenure(payload);
      }
      if (!isMountedRef.current) return;
      resetTenureForm();
      setFeedback({
        variant: 'info',
        message: t('adminPortal.presidents.tenureSaved'),
      });
      await loadData();
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.presidents.loadError'),
      });
    } finally {
      if (isMountedRef.current) setIsSavingTenure(false);
    }
  };

  const handleDeleteTenure = async (tenureId) => {
    setFeedback(null);
    try {
      await deletePresidentTenure(tenureId);
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'info',
        message: t('adminPortal.presidents.tenureDeleted'),
      });
      await loadData();
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.presidents.loadError'),
      });
    }
  };

  if (isLoading) {
    return (
      <StatusState
        variant="loading"
        lang={isGujarati ? 'gu' : 'en'}
        title={t('adminPortal.presidents.loadingTitle')}
      />
    );
  }

  if (loadError) {
    return (
      <StatusState
        variant="error"
        lang={isGujarati ? 'gu' : 'en'}
        title={loadError}
        actionLabel={t('adminPortal.presidents.retryLabel')}
        onAction={loadData}
      />
    );
  }

  return (
    <div
      lang={isGujarati ? 'gu' : 'en'}
      className={cn('space-y-6', isGujarati && 'font-gujarati-body')}
    >
      <div className="border-b border-bronze/25 pb-5">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-bronze">
          {t('adminPortal.presidents.eyebrow')}
        </p>
        <h1
          className={cn(
            'mt-2 text-2xl font-semibold text-charcoal sm:text-3xl',
            isGujarati ? 'font-gujarati-heading' : 'font-heading'
          )}
        >
          {t('adminPortal.presidents.title')}
        </h1>
        <p className="mt-1 text-sm text-charcoal/80">
          {t('adminPortal.presidents.subtitle')}
        </p>
      </div>

      {feedback && (
        <StatusState variant={feedback.variant} title={feedback.message} />
      )}

      {/* 1. Person Profiles */}
      <Card padding="lg" className="space-y-4">
        <div className="border-b border-bronze/20 pb-3">
          <h2
            className={cn(
              'text-lg font-semibold text-charcoal',
              isGujarati ? 'font-gujarati-heading' : 'font-heading'
            )}
          >
            {t('adminPortal.presidents.personSectionHeading')}
          </h2>
          <p className="mt-1 text-xs text-charcoal/75">
            {t('adminPortal.presidents.personSectionSubtitle')}
          </p>
        </div>

        <form onSubmit={handleSavePerson} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="person-name-en" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.presidents.nameEnLabel')}
              </label>
              <input
                id="person-name-en"
                type="text"
                lang="en"
                value={personNameEn}
                onChange={(e) => setPersonNameEn(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="person-name-gu" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.presidents.nameGuLabel')}
              </label>
              <input
                id="person-name-gu"
                type="text"
                lang="gu"
                value={personNameGu}
                onChange={(e) => setPersonNameGu(e.target.value)}
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
            </div>

            <div>
              <label htmlFor="person-bio-en" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.presidents.bioEnLabel')}
              </label>
              <textarea
                id="person-bio-en"
                rows={2}
                lang="en"
                value={personBioEn}
                onChange={(e) => setPersonBioEn(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="person-bio-gu" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.presidents.bioGuLabel')}
              </label>
              <textarea
                id="person-bio-gu"
                rows={2}
                lang="gu"
                value={personBioGu}
                onChange={(e) => setPersonBioGu(e.target.value)}
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-bronze/15 pt-3">
            <div className="flex items-center gap-3">
              {personPhoto.url && (
                <img
                  src={personPhoto.url}
                  alt={personNameEn || 'Portrait'}
                  className="h-14 w-14 border border-bronze/30 object-cover"
                />
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPickerOpen(true)}
              >
                {t('adminPortal.presidents.choosePortraitButton')}
              </Button>
            </div>

            <div className="flex gap-2">
              {editingPersonId && (
                <Button type="button" variant="outline" size="sm" onClick={resetPersonForm}>
                  {t('adminPortal.presidents.cancelButton')}
                </Button>
              )}
              <Button type="submit" size="sm" disabled={isSavingPerson}>
                {editingPersonId
                  ? t('adminPortal.presidents.updatePersonButton')
                  : t('adminPortal.presidents.createPersonButton')}
              </Button>
            </div>
          </div>
        </form>

        {persons.length > 0 && (
          <div className="grid grid-cols-1 gap-3 pt-2 md:grid-cols-2">
            {persons.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-3 border border-bronze/20 bg-sandstone/15 p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-charcoal">
                    {p.fullName.en} {p.fullName.gu ? `· ${p.fullName.gu}` : ''}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingPersonId(p.id);
                      setPersonNameEn(p.fullName.en || '');
                      setPersonNameGu(p.fullName.gu || '');
                      setPersonBioEn(p.biography?.en || '');
                      setPersonBioGu(p.biography?.gu || '');
                      setPersonPhoto({
                        url: p.photo?.url || '',
                        publicId: p.photo?.publicId || '',
                        alt: p.photo?.alt || { en: '', gu: '' },
                      });
                    }}
                  >
                    {t('adminPortal.presidents.editButton')}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeletePerson(p.id)}
                  >
                    {t('adminPortal.presidents.deleteButton')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 2. Presidential Tenures */}
      <Card padding="lg" className="space-y-4">
        <div className="border-b border-bronze/20 pb-3">
          <h2
            className={cn(
              'text-lg font-semibold text-charcoal',
              isGujarati ? 'font-gujarati-heading' : 'font-heading'
            )}
          >
            {t('adminPortal.presidents.tenureSectionHeading')}
          </h2>
        </div>

        <form onSubmit={handleSaveTenure} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
            <div className="md:col-span-4">
              <label htmlFor="tenure-person-select" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.presidents.selectPersonLabel')}
              </label>
              <select
                id="tenure-person-select"
                value={tenurePersonId}
                onChange={(e) => setTenurePersonId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">{t('adminPortal.presidents.selectPersonPlaceholder')}</option>
                {persons.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName.en}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="tenure-from-year" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.presidents.fromYearLabel')}
              </label>
              <input
                id="tenure-from-year"
                type="number"
                value={tenureFromYear}
                onChange={(e) => setTenureFromYear(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="tenure-to-year" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.presidents.toYearLabel')}
              </label>
              <input
                id="tenure-to-year"
                type="number"
                disabled={tenureIsCurrent}
                value={tenureIsCurrent ? '' : tenureToYear}
                onChange={(e) => setTenureToYear(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex items-center gap-2 pb-2 md:col-span-2">
              <input
                id="tenure-is-current"
                type="checkbox"
                checked={tenureIsCurrent}
                onChange={(e) => setTenureIsCurrent(e.target.checked)}
                className="h-4 w-4 accent-burgundy"
              />
              <label htmlFor="tenure-is-current" className="text-xs font-medium text-charcoal">
                {t('adminPortal.presidents.currentlyServingLabel')}
              </label>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="tenure-status-select" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.presidents.statusLabel')}
              </label>
              <select
                id="tenure-status-select"
                value={tenureStatus}
                onChange={(e) => setTenureStatus(e.target.value)}
                className={INPUT_CLASS}
              >
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {t(`adminPortal.pages.statuses.${st}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="tenure-ach-en" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.presidents.achievementsEnLabel')}
              </label>
              <textarea
                id="tenure-ach-en"
                rows={2}
                lang="en"
                value={tenureAchEn}
                onChange={(e) => setTenureAchEn(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="tenure-ach-gu" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.presidents.achievementsGuLabel')}
              </label>
              <textarea
                id="tenure-ach-gu"
                rows={2}
                lang="gu"
                value={tenureAchGu}
                onChange={(e) => setTenureAchGu(e.target.value)}
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            {editingTenureId && (
              <Button type="button" variant="outline" size="sm" onClick={resetTenureForm}>
                {t('adminPortal.presidents.cancelButton')}
              </Button>
            )}
            <Button type="submit" size="sm" disabled={isSavingTenure}>
              {editingTenureId
                ? t('adminPortal.presidents.updateTenureButton')
                : t('adminPortal.presidents.createTenureButton')}
            </Button>
          </div>
        </form>

        {tenures.length === 0 ? (
          <StatusState
            variant="empty"
            title={t('adminPortal.presidents.emptyTenuresTitle')}
          />
        ) : (
          <div className="space-y-3 pt-2">
            {tenures.map((tenure) => (
              <div
                key={tenure.id}
                className="flex flex-col gap-3 border border-bronze/25 bg-sandstone/15 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-charcoal">
                      {tenure.person?.fullName?.en || tenure.personId}
                    </span>
                    <Badge variant={tenure.status === 'published' ? 'burgundy' : 'accent'}>
                      {t(`adminPortal.pages.statuses.${tenure.status}`)}
                    </Badge>
                    <Badge variant="outline">
                      {tenure.fromYear} – {tenure.isCurrent ? t('presidents.presentLabel') : tenure.toYear}
                    </Badge>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingTenureId(tenure.id);
                      setTenurePersonId(tenure.personId);
                      setTenureFromYear(String(tenure.fromYear));
                      setTenureIsCurrent(Boolean(tenure.isCurrent));
                      setTenureToYear(tenure.toYear ? String(tenure.toYear) : '');
                      setTenureAchEn(tenure.achievements?.en || '');
                      setTenureAchGu(tenure.achievements?.gu || '');
                      setTenureOrder(tenure.displayOrder ?? 0);
                      setTenureStatus(tenure.status);
                    }}
                  >
                    {t('adminPortal.presidents.editButton')}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteTenure(tenure.id)}
                  >
                    {t('adminPortal.presidents.deleteButton')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <MediaPickerModal
        isOpen={pickerOpen}
        defaultCategory="presidents"
        onSelectAsset={(asset) =>
          setPersonPhoto({
            url: asset.url,
            publicId: asset.publicId,
            alt: asset.alt || { en: '', gu: '' },
          })
        }
        onClose={() => setPickerOpen(false)}
      />
    </div>
  );
}
