import { useCallback, useEffect, useRef, useState } from 'react';
import { MediaPickerModal } from '../../components/admin/MediaPickerModal.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { isRequestCanceled } from '../../services/dashboardService.js';
import {
  createCommitteeMembership,
  createCommitteeTerm,
  deleteCommitteeMembership,
  listCommitteeMemberships,
  listCommitteeTerms,
  listPersons,
  updateCommitteeMembership,
  updateCommitteeTerm,
} from '../../services/leadershipService.js';
import { cn } from '../../utils/cn.js';

const INPUT_CLASS =
  'mt-1 block w-full border border-bronze/40 bg-ivory px-3 py-2 text-sm text-charcoal focus:border-burgundy focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/30';

const STATUS_OPTIONS = ['draft', 'published', 'unpublished', 'archived'];

/**
 * Current & Executive Committee Management (/admin/committee).
 */
export default function AdminCommitteePage() {
  const { isGujarati, t } = useLanguage();

  const [terms, setTerms] = useState([]);
  const [persons, setPersons] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  // Term Form
  const [editingTermId, setEditingTermId] = useState(null);
  const [termTitleEn, setTermTitleEn] = useState('');
  const [termTitleGu, setTermTitleGu] = useState('');
  const [termFromYear, setTermFromYear] = useState('');
  const [termToYear, setTermToYear] = useState('');
  const [termIsCurrent, setTermIsCurrent] = useState(true);
  const [termStatus, setTermStatus] = useState('draft');
  const [termGroupPhoto, setTermGroupPhoto] = useState({ url: '', publicId: '', alt: { en: '', gu: '' } });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [isSavingTerm, setIsSavingTerm] = useState(false);

  // Membership Form
  const [editingMemId, setEditingMemId] = useState(null);
  const [memTermId, setMemTermId] = useState('');
  const [memPersonId, setMemPersonId] = useState('');
  const [memDesigEn, setMemDesigEn] = useState('');
  const [memDesigGu, setMemDesigGu] = useState('');
  const [memOrder, setMemOrder] = useState(0);
  const [memStatus, setMemStatus] = useState('draft');
  const [isSavingMem, setIsSavingMem] = useState(false);

  const isMountedRef = useRef(true);
  const abortRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const loadAll = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setLoadError(null);

    try {
      const [termsRes, personsRes, memRes] = await Promise.all([
        listCommitteeTerms({ signal: controller.signal }),
        listPersons({ signal: controller.signal }),
        listCommitteeMemberships(null, { signal: controller.signal }),
      ]);
      if (!isMountedRef.current) return;

      const fetchedTerms = Array.isArray(termsRes?.data?.terms)
        ? termsRes.data.terms
        : [];
      const fetchedPersons = Array.isArray(personsRes?.data?.persons)
        ? personsRes.data.persons
        : [];

      setTerms(fetchedTerms);
      setPersons(fetchedPersons);
      setMemberships(
        Array.isArray(memRes?.data?.memberships) ? memRes.data.memberships : []
      );
      if (!memTermId && fetchedTerms[0]) setMemTermId(fetchedTerms[0].id);
      if (!memPersonId && fetchedPersons[0]) setMemPersonId(fetchedPersons[0].id);
    } catch (error) {
      if (!isMountedRef.current || isRequestCanceled(error)) return;
      setLoadError(error?.message || t('adminPortal.committee.loadError'));
    } finally {
      if (isMountedRef.current) setIsLoading(false);
    }
  }, [memPersonId, memTermId, t]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const resetTermForm = () => {
    setEditingTermId(null);
    setTermTitleEn('');
    setTermTitleGu('');
    setTermFromYear('');
    setTermToYear('');
    setTermIsCurrent(true);
    setTermStatus('draft');
    setTermGroupPhoto({ url: '', publicId: '', alt: { en: '', gu: '' } });
  };

  const resetMemForm = () => {
    setEditingMemId(null);
    setMemDesigEn('');
    setMemDesigGu('');
    setMemOrder(0);
    setMemStatus('draft');
  };

  const handleSaveTerm = async (event) => {
    event.preventDefault();
    if (isSavingTerm) return;

    const fromNum = Number.parseInt(termFromYear, 10);
    const toNum = termToYear.trim() ? Number.parseInt(termToYear, 10) : null;
    if (!termTitleEn.trim() || Number.isNaN(fromNum)) {
      setFeedback({
        variant: 'error',
        message: t('adminPortal.committee.termValidationRequired'),
      });
      return;
    }

    setIsSavingTerm(true);
    setFeedback(null);

    const payload = {
      title: { en: termTitleEn.trim(), gu: termTitleGu.trim() },
      fromYear: fromNum,
      toYear: toNum,
      isCurrent: termIsCurrent,
      status: termStatus,
      groupPhoto: {
        url: termGroupPhoto.url || null,
        publicId: termGroupPhoto.publicId || null,
        alt: termGroupPhoto.alt || { en: '', gu: '' },
      },
    };

    try {
      if (editingTermId) {
        await updateCommitteeTerm(editingTermId, payload);
      } else {
        await createCommitteeTerm(payload);
      }
      if (!isMountedRef.current) return;
      resetTermForm();
      setFeedback({
        variant: 'info',
        message: t('adminPortal.committee.termSaved'),
      });
      await loadAll();
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.committee.loadError'),
      });
    } finally {
      if (isMountedRef.current) setIsSavingTerm(false);
    }
  };

  const handleSaveMembership = async (event) => {
    event.preventDefault();
    if (isSavingMem) return;

    if (!memTermId || !memPersonId || !memDesigEn.trim()) {
      setFeedback({
        variant: 'error',
        message: t('adminPortal.committee.membershipValidationRequired'),
      });
      return;
    }

    setIsSavingMem(true);
    setFeedback(null);

    const payload = {
      committeeTermId: memTermId,
      personId: memPersonId,
      designation: { en: memDesigEn.trim(), gu: memDesigGu.trim() },
      displayOrder: Number(memOrder) || 0,
      status: memStatus,
    };

    try {
      if (editingMemId) {
        await updateCommitteeMembership(editingMemId, payload);
      } else {
        await createCommitteeMembership(payload);
      }
      if (!isMountedRef.current) return;
      resetMemForm();
      setFeedback({
        variant: 'info',
        message: t('adminPortal.committee.membershipSaved'),
      });
      await loadAll();
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.committee.loadError'),
      });
    } finally {
      if (isMountedRef.current) setIsSavingMem(false);
    }
  };

  const handleDeleteMembership = async (id) => {
    setFeedback(null);
    try {
      await deleteCommitteeMembership(id);
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'info',
        message: t('adminPortal.committee.membershipDeleted'),
      });
      await loadAll();
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.committee.loadError'),
      });
    }
  };

  if (isLoading) {
    return (
      <StatusState
        variant="loading"
        lang={isGujarati ? 'gu' : 'en'}
        title={t('adminPortal.committee.loadingTitle')}
      />
    );
  }

  if (loadError) {
    return (
      <StatusState
        variant="error"
        lang={isGujarati ? 'gu' : 'en'}
        title={loadError}
        actionLabel={t('adminPortal.committee.retryLabel')}
        onAction={loadAll}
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
          {t('adminPortal.committee.eyebrow')}
        </p>
        <h1
          className={cn(
            'mt-2 text-2xl font-semibold text-charcoal sm:text-3xl',
            isGujarati ? 'font-gujarati-heading' : 'font-heading'
          )}
        >
          {t('adminPortal.committee.title')}
        </h1>
        <p className="mt-1 text-sm text-charcoal/80">
          {t('adminPortal.committee.subtitle')}
        </p>
      </div>

      {feedback && (
        <StatusState variant={feedback.variant} title={feedback.message} />
      )}

      {/* Committee Terms */}
      <Card padding="lg" className="space-y-4">
        <h2
          className={cn(
            'border-b border-bronze/20 pb-3 text-lg font-semibold text-charcoal',
            isGujarati ? 'font-gujarati-heading' : 'font-heading'
          )}
        >
          {t('adminPortal.committee.termsHeading')}
        </h2>

        <form onSubmit={handleSaveTerm} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
            <div className="md:col-span-3">
              <label htmlFor="term-title-en" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.committee.termTitleEn')}
              </label>
              <input
                id="term-title-en"
                type="text"
                lang="en"
                value={termTitleEn}
                onChange={(e) => setTermTitleEn(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-3">
              <label htmlFor="term-title-gu" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.committee.termTitleGu')}
              </label>
              <input
                id="term-title-gu"
                type="text"
                lang="gu"
                value={termTitleGu}
                onChange={(e) => setTermTitleGu(e.target.value)}
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="term-from-year" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.presidents.fromYearLabel')}
              </label>
              <input
                id="term-from-year"
                type="number"
                value={termFromYear}
                onChange={(e) => setTermFromYear(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="term-to-year" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.presidents.toYearLabel')}
              </label>
              <input
                id="term-to-year"
                type="number"
                value={termToYear}
                onChange={(e) => setTermToYear(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="term-status-select" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.presidents.statusLabel')}
              </label>
              <select
                id="term-status-select"
                value={termStatus}
                onChange={(e) => setTermStatus(e.target.value)}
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

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-xs font-medium text-charcoal">
                <input
                  type="checkbox"
                  checked={termIsCurrent}
                  onChange={(e) => setTermIsCurrent(e.target.checked)}
                  className="h-4 w-4 accent-burgundy"
                />
                <span>{t('adminPortal.committee.isCurrentTermLabel')}</span>
              </label>

              <Button type="button" variant="outline" size="sm" onClick={() => setPickerOpen(true)}>
                {t('adminPortal.committee.chooseGroupPhotoButton')}
              </Button>
            </div>

            <div className="flex gap-2">
              {editingTermId && (
                <Button type="button" variant="outline" size="sm" onClick={resetTermForm}>
                  {t('adminPortal.presidents.cancelButton')}
                </Button>
              )}
              <Button type="submit" size="sm" disabled={isSavingTerm}>
                {editingTermId
                  ? t('adminPortal.committee.updateTermButton')
                  : t('adminPortal.committee.createTermButton')}
              </Button>
            </div>
          </div>
        </form>

        {terms.length > 0 && (
          <div className="space-y-2 pt-2">
            {terms.map((term) => (
              <div
                key={term.id}
                className="flex flex-wrap items-center justify-between gap-2 border border-bronze/20 bg-sandstone/15 p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-charcoal">
                    {term.title.en}
                  </span>
                  <Badge variant={term.status === 'published' ? 'burgundy' : 'accent'}>
                    {t(`adminPortal.pages.statuses.${term.status}`)}
                  </Badge>
                  {term.isCurrent && (
                    <Badge variant="outline">
                      {t('adminPortal.committee.currentBadge')}
                    </Badge>
                  )}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEditingTermId(term.id);
                    setTermTitleEn(term.title.en);
                    setTermTitleGu(term.title.gu || '');
                    setTermFromYear(String(term.fromYear));
                    setTermToYear(term.toYear ? String(term.toYear) : '');
                    setTermIsCurrent(Boolean(term.isCurrent));
                    setTermStatus(term.status);
                    setTermGroupPhoto({
                      url: term.groupPhoto?.url || '',
                      publicId: term.groupPhoto?.publicId || '',
                      alt: term.groupPhoto?.alt || { en: '', gu: '' },
                    });
                  }}
                >
                  {t('adminPortal.presidents.editButton')}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Committee Memberships */}
      <Card padding="lg" className="space-y-4">
        <h2
          className={cn(
            'border-b border-bronze/20 pb-3 text-lg font-semibold text-charcoal',
            isGujarati ? 'font-gujarati-heading' : 'font-heading'
          )}
        >
          {t('adminPortal.committee.membersHeading')}
        </h2>

        <form onSubmit={handleSaveMembership} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
            <div className="md:col-span-3">
              <label htmlFor="mem-term-select" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.committee.selectTermLabel')}
              </label>
              <select
                id="mem-term-select"
                value={memTermId}
                onChange={(e) => setMemTermId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">{t('adminPortal.committee.selectTermPlaceholder')}</option>
                {terms.map((term) => (
                  <option key={term.id} value={term.id}>
                    {term.title.en}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="mem-person-select" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.presidents.selectPersonLabel')}
              </label>
              <select
                id="mem-person-select"
                value={memPersonId}
                onChange={(e) => setMemPersonId(e.target.value)}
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
              <label htmlFor="mem-desig-en" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.committee.designationEn')}
              </label>
              <input
                id="mem-desig-en"
                type="text"
                lang="en"
                value={memDesigEn}
                onChange={(e) => setMemDesigEn(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="mem-desig-gu" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.committee.designationGu')}
              </label>
              <input
                id="mem-desig-gu"
                type="text"
                lang="gu"
                value={memDesigGu}
                onChange={(e) => setMemDesigGu(e.target.value)}
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="mem-status-select" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.presidents.statusLabel')}
              </label>
              <select
                id="mem-status-select"
                value={memStatus}
                onChange={(e) => setMemStatus(e.target.value)}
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

          <div className="flex justify-end gap-2">
            {editingMemId && (
              <Button type="button" variant="outline" size="sm" onClick={resetMemForm}>
                {t('adminPortal.presidents.cancelButton')}
              </Button>
            )}
            <Button type="submit" size="sm" disabled={isSavingMem}>
              {editingMemId
                ? t('adminPortal.committee.updateMemberButton')
                : t('adminPortal.committee.addMemberButton')}
            </Button>
          </div>
        </form>

        {memberships.length === 0 ? (
          <StatusState
            variant="empty"
            title={t('adminPortal.committee.emptyMembersTitle')}
          />
        ) : (
          <div className="space-y-2 pt-2">
            {memberships.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 border border-bronze/25 bg-sandstone/15 p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-charcoal">
                    {m.person?.fullName?.en || m.personId}
                  </span>
                  <Badge variant="outline">{m.designation.en}</Badge>
                  <Badge variant={m.status === 'published' ? 'burgundy' : 'accent'}>
                    {t(`adminPortal.pages.statuses.${m.status}`)}
                  </Badge>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingMemId(m.id);
                      setMemTermId(m.committeeTermId);
                      setMemPersonId(m.personId);
                      setMemDesigEn(m.designation.en);
                      setMemDesigGu(m.designation.gu || '');
                      setMemOrder(m.displayOrder ?? 0);
                      setMemStatus(m.status);
                    }}
                  >
                    {t('adminPortal.presidents.editButton')}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteMembership(m.id)}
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
        defaultCategory="committee"
        onSelectAsset={(asset) =>
          setTermGroupPhoto({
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
