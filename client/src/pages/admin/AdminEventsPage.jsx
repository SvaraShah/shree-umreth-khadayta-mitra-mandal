import { useCallback, useEffect, useRef, useState } from 'react';
import { MediaPickerModal } from '../../components/admin/MediaPickerModal.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  createEvent,
  deleteEvent,
  listAdminEvents,
  updateEvent,
} from '../../services/communityContentService.js';
import { isRequestCanceled } from '../../services/dashboardService.js';
import { cn } from '../../utils/cn.js';

const INPUT_CLASS =
  'mt-1 block w-full border border-bronze/40 bg-ivory px-3 py-2 text-sm text-charcoal focus:border-burgundy focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/30';

const STATUS_OPTIONS = ['draft', 'published', 'unpublished', 'archived'];

/**
 * Events Management page (/admin/events).
 */
export default function AdminEventsPage() {
  const { isGujarati, t } = useLanguage();

  const [events, setEvents] = useState([]);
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
  const [eventDate, setEventDate] = useState('');
  const [timeEn, setTimeEn] = useState('');
  const [timeGu, setTimeGu] = useState('');
  const [venueEn, setVenueEn] = useState('');
  const [venueGu, setVenueGu] = useState('');
  const [status, setStatus] = useState('draft');
  const [coverImage, setCoverImage] = useState({ url: '', publicId: '', alt: { en: '', gu: '' } });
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

  const loadEvents = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setLoadError(null);

    try {
      const res = await listAdminEvents({ signal: controller.signal });
      if (!isMountedRef.current) return;
      setEvents(Array.isArray(res?.data?.events) ? res.data.events : []);
    } catch (error) {
      if (!isMountedRef.current || isRequestCanceled(error)) return;
      setLoadError(error?.message || t('adminPortal.events.loadError'));
    } finally {
      if (isMountedRef.current) setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const resetForm = () => {
    setEditingId(null);
    setSlug('');
    setTitleEn('');
    setTitleGu('');
    setSummaryEn('');
    setSummaryGu('');
    setDescEn('');
    setDescGu('');
    setEventDate('');
    setTimeEn('');
    setTimeGu('');
    setVenueEn('');
    setVenueGu('');
    setStatus('draft');
    setCoverImage({ url: '', publicId: '', alt: { en: '', gu: '' } });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving) return;

    if (!slug.trim() || !titleEn.trim() || !eventDate) {
      setFeedback({
        variant: 'error',
        message: t('adminPortal.events.validationRequired'),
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
      eventDate,
      timeText: { en: timeEn.trim(), gu: timeGu.trim() },
      venue: { en: venueEn.trim(), gu: venueGu.trim() },
      coverImage: {
        url: coverImage.url || null,
        publicId: coverImage.publicId || null,
        alt: coverImage.alt || { en: '', gu: '' },
      },
      status,
    };

    try {
      if (editingId) {
        await updateEvent(editingId, payload);
      } else {
        await createEvent(payload);
      }
      if (!isMountedRef.current) return;
      resetForm();
      setFeedback({
        variant: 'info',
        message: t('adminPortal.events.savedSuccess'),
      });
      await loadEvents();
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.events.loadError'),
      });
    } finally {
      if (isMountedRef.current) setIsSaving(false);
    }
  };

  const handleDelete = async (id) => {
    setFeedback(null);
    try {
      await deleteEvent(id);
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'info',
        message: t('adminPortal.events.deletedSuccess'),
      });
      await loadEvents();
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.events.loadError'),
      });
    }
  };

  if (isLoading) {
    return (
      <StatusState
        variant="loading"
        lang={isGujarati ? 'gu' : 'en'}
        title={t('adminPortal.events.loadingTitle')}
      />
    );
  }

  if (loadError) {
    return (
      <StatusState
        variant="error"
        lang={isGujarati ? 'gu' : 'en'}
        title={loadError}
        actionLabel={t('adminPortal.events.retryLabel')}
        onAction={loadEvents}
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
          {t('adminPortal.events.eyebrow')}
        </p>
        <h1
          className={cn(
            'mt-2 text-2xl font-semibold text-charcoal sm:text-3xl',
            isGujarati ? 'font-gujarati-heading' : 'font-heading'
          )}
        >
          {t('adminPortal.events.title')}
        </h1>
        <p className="mt-1 text-sm text-charcoal/80">
          {t('adminPortal.events.subtitle')}
        </p>
      </div>

      {feedback && (
        <StatusState variant={feedback.variant} title={feedback.message} />
      )}

      <Card padding="lg" className="space-y-4">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
            <div className="md:col-span-3">
              <label htmlFor="event-slug" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.events.slugLabel')}
              </label>
              <input
                id="event-slug"
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-3">
              <label htmlFor="event-date" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.events.dateLabel')}
              </label>
              <input
                id="event-date"
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-3">
              <label htmlFor="event-status" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.presidents.statusLabel')}
              </label>
              <select
                id="event-status"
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
              <label htmlFor="event-title-en" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.events.titleEnLabel')}
              </label>
              <input
                id="event-title-en"
                type="text"
                lang="en"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="event-title-gu" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.events.titleGuLabel')}
              </label>
              <input
                id="event-title-gu"
                type="text"
                lang="gu"
                value={titleGu}
                onChange={(e) => setTitleGu(e.target.value)}
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
            </div>

            <div>
              <label htmlFor="event-venue-en" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.events.venueEnLabel')}
              </label>
              <input
                id="event-venue-en"
                type="text"
                lang="en"
                value={venueEn}
                onChange={(e) => setVenueEn(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="event-venue-gu" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.events.venueGuLabel')}
              </label>
              <input
                id="event-venue-gu"
                type="text"
                lang="gu"
                value={venueGu}
                onChange={(e) => setVenueGu(e.target.value)}
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
            </div>

            <div>
              <label htmlFor="event-time-en" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.events.timeEnLabel')}
              </label>
              <input
                id="event-time-en"
                type="text"
                lang="en"
                value={timeEn}
                onChange={(e) => setTimeEn(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="event-time-gu" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.events.timeGuLabel')}
              </label>
              <input
                id="event-time-gu"
                type="text"
                lang="gu"
                value={timeGu}
                onChange={(e) => setTimeGu(e.target.value)}
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
            </div>

            <div>
              <label htmlFor="event-summary-en" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.events.summaryEnLabel')}
              </label>
              <textarea
                id="event-summary-en"
                rows={2}
                lang="en"
                value={summaryEn}
                onChange={(e) => setSummaryEn(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="event-summary-gu" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.events.summaryGuLabel')}
              </label>
              <textarea
                id="event-summary-gu"
                rows={2}
                lang="gu"
                value={summaryGu}
                onChange={(e) => setSummaryGu(e.target.value)}
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
            </div>

            <div>
              <label htmlFor="event-desc-en" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.events.descEnLabel')}
              </label>
              <textarea
                id="event-desc-en"
                rows={3}
                lang="en"
                value={descEn}
                onChange={(e) => setDescEn(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="event-desc-gu" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.events.descGuLabel')}
              </label>
              <textarea
                id="event-desc-gu"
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
              {t('adminPortal.events.chooseCoverButton')}
            </Button>

            <div className="flex gap-2">
              {editingId && (
                <Button type="button" variant="outline" size="sm" onClick={resetForm}>
                  {t('adminPortal.presidents.cancelButton')}
                </Button>
              )}
              <Button type="submit" size="sm" disabled={isSaving}>
                {editingId
                  ? t('adminPortal.events.updateButton')
                  : t('adminPortal.events.createButton')}
              </Button>
            </div>
          </div>
        </form>
      </Card>

      {events.length === 0 ? (
        <StatusState variant="empty" title={t('adminPortal.events.emptyTitle')} />
      ) : (
        <div className="space-y-3">
          {events.map((ev) => (
            <Card key={ev.id} padding="md">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-charcoal">{ev.title.en}</span>
                  <Badge variant={ev.status === 'published' ? 'burgundy' : 'accent'}>
                    {t(`adminPortal.pages.statuses.${ev.status}`)}
                  </Badge>
                  <span className="text-xs text-charcoal/70">{ev.slug}</span>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingId(ev.id);
                      setSlug(ev.slug);
                      setTitleEn(ev.title.en);
                      setTitleGu(ev.title.gu || '');
                      setSummaryEn(ev.summary?.en || '');
                      setSummaryGu(ev.summary?.gu || '');
                      setDescEn(ev.description?.en || '');
                      setDescGu(ev.description?.gu || '');
                      setEventDate(ev.eventDate ? String(ev.eventDate).slice(0, 10) : '');
                      setTimeEn(ev.timeText?.en || '');
                      setTimeGu(ev.timeText?.gu || '');
                      setVenueEn(ev.venue?.en || '');
                      setVenueGu(ev.venue?.gu || '');
                      setStatus(ev.status);
                      setCoverImage({
                        url: ev.coverImage?.url || '',
                        publicId: ev.coverImage?.publicId || '',
                        alt: ev.coverImage?.alt || { en: '', gu: '' },
                      });
                    }}
                  >
                    {t('adminPortal.presidents.editButton')}
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => handleDelete(ev.id)}>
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
        defaultCategory="events"
        onSelectAsset={(asset) =>
          setCoverImage({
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
