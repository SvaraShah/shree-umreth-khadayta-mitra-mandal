import { useCallback, useEffect, useRef, useState } from 'react';
import { MediaPickerModal } from '../../components/admin/MediaPickerModal.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  createAnnouncement,
  deleteAnnouncement,
  listAdminAnnouncements,
  updateAnnouncement,
} from '../../services/communityContentService.js';
import { isRequestCanceled } from '../../services/dashboardService.js';
import { cn } from '../../utils/cn.js';

const INPUT_CLASS =
  'mt-1 block w-full border border-bronze/40 bg-ivory px-3 py-2 text-sm text-charcoal focus:border-burgundy focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/30';

const STATUS_OPTIONS = ['draft', 'published', 'unpublished', 'archived'];

/**
 * News & Announcements Management page (/admin/announcements).
 */
export default function AdminAnnouncementsPage() {
  const { isGujarati, t } = useLanguage();

  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [slug, setSlug] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [titleGu, setTitleGu] = useState('');
  const [summaryEn, setSummaryEn] = useState('');
  const [summaryGu, setSummaryGu] = useState('');
  const [descEn, setDescEn] = useState('');
  const [descGu, setDescGu] = useState('');
  const [priority, setPriority] = useState(0);
  const [status, setStatus] = useState('draft');
  const [featuredImage, setFeaturedImage] = useState({ url: '', publicId: '', alt: { en: '', gu: '' } });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const isMountedRef = useRef(true);
  const abortRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const loadAnnouncements = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setLoadError(null);

    try {
      const res = await listAdminAnnouncements({ signal: controller.signal });
      if (!isMountedRef.current) return;
      setItems(
        Array.isArray(res?.data?.announcements) ? res.data.announcements : []
      );
    } catch (error) {
      if (!isMountedRef.current || isRequestCanceled(error)) return;
      setLoadError(error?.message || t('adminPortal.announcements.loadError'));
    } finally {
      if (isMountedRef.current) setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  const resetForm = () => {
    setEditingId(null);
    setSlug('');
    setTitleEn('');
    setTitleGu('');
    setSummaryEn('');
    setSummaryGu('');
    setDescEn('');
    setDescGu('');
    setPriority(0);
    setStatus('draft');
    setFeaturedImage({ url: '', publicId: '', alt: { en: '', gu: '' } });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving) return;

    if (!slug.trim() || !titleEn.trim()) {
      setFeedback({
        variant: 'error',
        message: t('adminPortal.announcements.validationRequired'),
      });
      return;
    }

    setIsSaving(true);
    setFeedback(null);

    const payload = {
      slug: slug.trim().toLowerCase(),
      title: { en: titleEn.trim(), gu: titleGu.trim() },
      summary: { en: summaryEn.trim(), gu: summaryGu.trim() },
      description: { en: descEn.trim(), gu: descGu.trim() },
      priority: Number(priority) || 0,
      featuredImage: {
        url: featuredImage.url || null,
        publicId: featuredImage.publicId || null,
        alt: featuredImage.alt || { en: '', gu: '' },
      },
      status,
    };

    try {
      if (editingId) {
        await updateAnnouncement(editingId, payload);
      } else {
        await createAnnouncement(payload);
      }
      if (!isMountedRef.current) return;
      resetForm();
      setFeedback({
        variant: 'info',
        message: t('adminPortal.announcements.savedSuccess'),
      });
      await loadAnnouncements();
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.announcements.loadError'),
      });
    } finally {
      if (isMountedRef.current) setIsSaving(false);
    }
  };

  const handleDelete = async (id) => {
    setFeedback(null);
    try {
      await deleteAnnouncement(id);
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'info',
        message: t('adminPortal.announcements.deletedSuccess'),
      });
      await loadAnnouncements();
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.announcements.loadError'),
      });
    }
  };

  if (isLoading) {
    return (
      <StatusState
        variant="loading"
        lang={isGujarati ? 'gu' : 'en'}
        title={t('adminPortal.announcements.loadingTitle')}
      />
    );
  }

  if (loadError) {
    return (
      <StatusState
        variant="error"
        lang={isGujarati ? 'gu' : 'en'}
        title={loadError}
        actionLabel={t('adminPortal.announcements.retryLabel')}
        onAction={loadAnnouncements}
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
          {t('adminPortal.announcements.eyebrow')}
        </p>
        <h1
          className={cn(
            'mt-2 text-2xl font-semibold text-charcoal sm:text-3xl',
            isGujarati ? 'font-gujarati-heading' : 'font-heading'
          )}
        >
          {t('adminPortal.announcements.title')}
        </h1>
        <p className="mt-1 text-sm text-charcoal/80">
          {t('adminPortal.announcements.subtitle')}
        </p>
      </div>

      {feedback && (
        <StatusState variant={feedback.variant} title={feedback.message} />
      )}

      <Card padding="lg" className="space-y-4">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
            <div className="md:col-span-4">
              <label htmlFor="ann-slug" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.events.slugLabel')}
              </label>
              <input
                id="ann-slug"
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="ann-priority" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.announcements.priorityLabel')}
              </label>
              <input
                id="ann-priority"
                type="number"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-3">
              <label htmlFor="ann-status" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.presidents.statusLabel')}
              </label>
              <select
                id="ann-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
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
              <label htmlFor="ann-title-en" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.announcements.titleEnLabel')}
              </label>
              <input
                id="ann-title-en"
                type="text"
                lang="en"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="ann-title-gu" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.announcements.titleGuLabel')}
              </label>
              <input
                id="ann-title-gu"
                type="text"
                lang="gu"
                value={titleGu}
                onChange={(e) => setTitleGu(e.target.value)}
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
            </div>

            <div>
              <label htmlFor="ann-summary-en" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.events.summaryEnLabel')}
              </label>
              <textarea
                id="ann-summary-en"
                rows={2}
                lang="en"
                value={summaryEn}
                onChange={(e) => setSummaryEn(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="ann-summary-gu" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.events.summaryGuLabel')}
              </label>
              <textarea
                id="ann-summary-gu"
                rows={2}
                lang="gu"
                value={summaryGu}
                onChange={(e) => setSummaryGu(e.target.value)}
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
            </div>

            <div>
              <label htmlFor="ann-desc-en" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.events.descEnLabel')}
              </label>
              <textarea
                id="ann-desc-en"
                rows={3}
                lang="en"
                value={descEn}
                onChange={(e) => setDescEn(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="ann-desc-gu" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.events.descGuLabel')}
              </label>
              <textarea
                id="ann-desc-gu"
                rows={3}
                lang="gu"
                value={descGu}
                onChange={(e) => setDescGu(e.target.value)}
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button type="button" variant="outline" size="sm" onClick={() => setPickerOpen(true)}>
              {t('adminPortal.announcements.chooseImageButton')}
            </Button>

            <div className="flex gap-2">
              {editingId && (
                <Button type="button" variant="outline" size="sm" onClick={resetForm}>
                  {t('adminPortal.presidents.cancelButton')}
                </Button>
              )}
              <Button type="submit" size="sm" disabled={isSaving}>
                {editingId
                  ? t('adminPortal.announcements.updateButton')
                  : t('adminPortal.announcements.createButton')}
              </Button>
            </div>
          </div>
        </form>
      </Card>

      {items.length === 0 ? (
        <StatusState variant="empty" title={t('adminPortal.announcements.emptyTitle')} />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id} padding="md">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-charcoal">{item.title.en}</span>
                  <Badge variant={item.status === 'published' ? 'burgundy' : 'accent'}>
                    {t(`adminPortal.pages.statuses.${item.status}`)}
                  </Badge>
                  <span className="text-xs text-charcoal/70">{item.slug}</span>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingId(item.id);
                      setSlug(item.slug);
                      setTitleEn(item.title.en);
                      setTitleGu(item.title.gu || '');
                      setSummaryEn(item.summary?.en || '');
                      setSummaryGu(item.summary?.gu || '');
                      setDescEn(item.description?.en || '');
                      setDescGu(item.description?.gu || '');
                      setPriority(item.priority ?? 0);
                      setStatus(item.status);
                      setFeaturedImage({
                        url: item.featuredImage?.url || '',
                        publicId: item.featuredImage?.publicId || '',
                        alt: item.featuredImage?.alt || { en: '', gu: '' },
                      });
                    }}
                  >
                    {t('adminPortal.presidents.editButton')}
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => handleDelete(item.id)}>
                    {t('adminPortal.presidents.deleteButton')}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <MediaPickerModal
        isOpen={pickerOpen}
        defaultCategory="general"
        onSelectAsset={(asset) =>
          setFeaturedImage({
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
