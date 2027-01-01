import { useCallback, useEffect, useRef, useState } from 'react';
import { MediaPickerModal } from '../../components/admin/MediaPickerModal.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  addImagesToAlbum,
  createAlbum,
  deleteAlbum,
  deleteGalleryImage,
  listAdminAlbums,
  listAlbumImages,
  updateAlbum,
  updateGalleryImage,
} from '../../services/communityContentService.js';
import { isRequestCanceled } from '../../services/dashboardService.js';
import {
  uploadBulkMedia,
  validateClientImageFile,
} from '../../services/mediaService.js';
import { cn } from '../../utils/cn.js';

const INPUT_CLASS =
  'mt-1 block w-full border border-bronze/40 bg-ivory px-3 py-2 text-sm text-charcoal focus:border-burgundy focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/30';

const STATUS_OPTIONS = ['draft', 'published', 'unpublished', 'archived'];

/**
 * Photo Gallery Albums & Bulk Image Organization (/admin/gallery).
 */
export default function AdminGalleryPage() {
  const { isGujarati, t } = useLanguage();

  const [albums, setAlbums] = useState([]);
  const [selectedAlbumId, setSelectedAlbumId] = useState('');
  const [images, setImages] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  // Album Form
  const [editingAlbumId, setEditingAlbumId] = useState(null);
  const [titleEn, setTitleEn] = useState('');
  const [titleGu, setTitleGu] = useState('');
  const [descEn, setDescEn] = useState('');
  const [descGu, setDescGu] = useState('');
  const [albumOrder, setAlbumOrder] = useState(0);
  const [albumStatus, setAlbumStatus] = useState('draft');
  const [coverImage, setCoverImage] = useState({ url: '', publicId: '', alt: { en: '', gu: '' } });
  const [isSavingAlbum, setIsSavingAlbum] = useState(false);

  const [pickerMode, setPickerMode] = useState(null); // 'cover' | 'albumPhoto'
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);

  const isMountedRef = useRef(true);
  const abortRef = useRef(null);
  const selectedAlbumIdRef = useRef('');

  useEffect(() => {
    selectedAlbumIdRef.current = selectedAlbumId;
  }, [selectedAlbumId]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const loadAlbumImages = useCallback(async (albumId) => {
    if (!albumId) {
      setImages([]);
      return;
    }
    try {
      const res = await listAlbumImages(albumId);
      if (!isMountedRef.current) return;
      setImages(Array.isArray(res?.data?.images) ? res.data.images : []);
    } catch {
      // Handled silently unless explicit
    }
  }, []);

  const loadAlbums = useCallback(async (preferredAlbumId) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setLoadError(null);

    try {
      const res = await listAdminAlbums({ signal: controller.signal });
      if (!isMountedRef.current) return;
      const fetched = Array.isArray(res?.data?.albums) ? res.data.albums : [];
      setAlbums(fetched);

      const candidateId = preferredAlbumId || selectedAlbumIdRef.current;
      const targetAlbumId =
        candidateId && fetched.some((a) => a.id === candidateId)
          ? candidateId
          : fetched[0]?.id || '';
      setSelectedAlbumId(targetAlbumId);
      if (targetAlbumId) {
        await loadAlbumImages(targetAlbumId);
      } else {
        setImages([]);
      }
    } catch (error) {
      if (!isMountedRef.current || isRequestCanceled(error)) return;
      setLoadError(error?.message || t('adminPortal.gallery.loadError'));
    } finally {
      if (isMountedRef.current) setIsLoading(false);
    }
  }, [loadAlbumImages, t]);

  useEffect(() => {
    loadAlbums();
  }, [loadAlbums]);

  const resetAlbumForm = () => {
    setEditingAlbumId(null);
    setTitleEn('');
    setTitleGu('');
    setDescEn('');
    setDescGu('');
    setAlbumOrder(0);
    setAlbumStatus('draft');
    setCoverImage({ url: '', publicId: '', alt: { en: '', gu: '' } });
  };

  const handleSaveAlbum = async (event) => {
    event.preventDefault();
    if (isSavingAlbum) return;

    if (!titleEn.trim()) {
      setFeedback({
        variant: 'error',
        message: t('adminPortal.gallery.titleRequired'),
      });
      return;
    }

    setIsSavingAlbum(true);
    setFeedback(null);

    const payload = {
      title: { en: titleEn.trim(), gu: titleGu.trim() },
      description: { en: descEn.trim(), gu: descGu.trim() },
      coverImage: {
        url: coverImage.url || null,
        publicId: coverImage.publicId || null,
        alt: coverImage.alt || { en: '', gu: '' },
      },
      displayOrder: Number(albumOrder) || 0,
      status: albumStatus,
    };

    try {
      let saved;
      if (editingAlbumId) {
        const res = await updateAlbum(editingAlbumId, payload);
        saved = res?.data?.album;
      } else {
        const res = await createAlbum(payload);
        saved = res?.data?.album;
      }
      if (!isMountedRef.current) return;
      resetAlbumForm();
      if (saved?.id) setSelectedAlbumId(saved.id);
      setFeedback({
        variant: 'info',
        message: t('adminPortal.gallery.albumSaved'),
      });
      await loadAlbums(saved?.id);
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.gallery.loadError'),
      });
    } finally {
      if (isMountedRef.current) setIsSavingAlbum(false);
    }
  };

  const handleDeleteAlbum = async (albumId) => {
    setFeedback(null);
    try {
      await deleteAlbum(albumId);
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'info',
        message: t('adminPortal.gallery.albumDeleted'),
      });
      await loadAlbums();
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.gallery.loadError'),
      });
    }
  };

  const handleBulkDeviceUploadToAlbum = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!selectedAlbumId || files.length === 0 || isUploadingPhotos) return;

    for (const file of files) {
      const invalid = validateClientImageFile(file);
      if (invalid) {
        setFeedback({
          variant: 'error',
          message: `${file.name}: ${t(`adminPortal.media.validation.${invalid}`)}`,
        });
        return;
      }
    }

    setIsUploadingPhotos(true);
    setFeedback(null);

    try {
      const uploadRes = await uploadBulkMedia(files, { category: 'gallery' });
      const uploadedAssets = Array.isArray(uploadRes?.data?.assets)
        ? uploadRes.data.assets
        : [];
      if (uploadedAssets.length > 0) {
        await addImagesToAlbum(
          selectedAlbumId,
          uploadedAssets.map((a, idx) => ({
            url: a.url,
            publicId: a.publicId,
            mediaAssetId: a.id,
            caption: a.caption || { en: '', gu: '' },
            displayOrder: images.length + idx,
          }))
        );
      }
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'info',
        message: t('adminPortal.gallery.photosAdded'),
      });
      await loadAlbumImages(selectedAlbumId);
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.gallery.loadError'),
      });
    } finally {
      if (isMountedRef.current) setIsUploadingPhotos(false);
    }
  };

  const handleUpdateCaption = async (imageId, captionEn, captionGu) => {
    setFeedback(null);
    try {
      await updateGalleryImage(imageId, {
        caption: { en: captionEn, gu: captionGu },
      });
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'info',
        message: t('adminPortal.gallery.captionUpdated'),
      });
      await loadAlbumImages(selectedAlbumId);
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.gallery.loadError'),
      });
    }
  };

  const handleRemoveImage = async (imageId) => {
    setFeedback(null);
    try {
      await deleteGalleryImage(imageId);
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'info',
        message: t('adminPortal.gallery.photoRemoved'),
      });
      await loadAlbumImages(selectedAlbumId);
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.gallery.loadError'),
      });
    }
  };

  if (isLoading) {
    return (
      <StatusState
        variant="loading"
        lang={isGujarati ? 'gu' : 'en'}
        title={t('adminPortal.gallery.loadingTitle')}
      />
    );
  }

  if (loadError) {
    return (
      <StatusState
        variant="error"
        lang={isGujarati ? 'gu' : 'en'}
        title={loadError}
        actionLabel={t('adminPortal.gallery.retryLabel')}
        onAction={loadAlbums}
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
          {t('adminPortal.gallery.eyebrow')}
        </p>
        <h1
          className={cn(
            'mt-2 text-2xl font-semibold text-charcoal sm:text-3xl',
            isGujarati ? 'font-gujarati-heading' : 'font-heading'
          )}
        >
          {t('adminPortal.gallery.title')}
        </h1>
        <p className="mt-1 text-sm text-charcoal/80">
          {t('adminPortal.gallery.subtitle')}
        </p>
      </div>

      {feedback && (
        <StatusState variant={feedback.variant} title={feedback.message} />
      )}

      {/* Albums Management */}
      <Card padding="lg" className="space-y-4">
        <h2
          className={cn(
            'border-b border-bronze/20 pb-3 text-lg font-semibold text-charcoal',
            isGujarati ? 'font-gujarati-heading' : 'font-heading'
          )}
        >
          {t('adminPortal.gallery.albumsHeading')}
        </h2>

        <form onSubmit={handleSaveAlbum} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
            <div className="md:col-span-4">
              <label htmlFor="album-title-en" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.gallery.titleEnLabel')}
              </label>
              <input
                id="album-title-en"
                type="text"
                lang="en"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-4">
              <label htmlFor="album-title-gu" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.gallery.titleGuLabel')}
              </label>
              <input
                id="album-title-gu"
                type="text"
                lang="gu"
                value={titleGu}
                onChange={(e) => setTitleGu(e.target.value)}
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="album-order" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.gallery.orderLabel')}
              </label>
              <input
                id="album-order"
                type="number"
                value={albumOrder}
                onChange={(e) => setAlbumOrder(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="album-status" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.presidents.statusLabel')}
              </label>
              <select
                id="album-status"
                value={albumStatus}
                onChange={(e) => setAlbumStatus(e.target.value)}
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
              <label htmlFor="album-desc-en" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.gallery.descEnLabel')}
              </label>
              <textarea
                id="album-desc-en"
                rows={2}
                lang="en"
                value={descEn}
                onChange={(e) => setDescEn(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="album-desc-gu" className="block text-xs font-medium text-charcoal">
                {t('adminPortal.gallery.descGuLabel')}
              </label>
              <textarea
                id="album-desc-gu"
                rows={2}
                lang="gu"
                value={descGu}
                onChange={(e) => setDescGu(e.target.value)}
                className={cn(INPUT_CLASS, 'font-gujarati-body')}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPickerMode('cover')}
            >
              {t('adminPortal.gallery.chooseCoverButton')}
            </Button>

            <div className="flex gap-2">
              {editingAlbumId && (
                <Button type="button" variant="outline" size="sm" onClick={resetAlbumForm}>
                  {t('adminPortal.presidents.cancelButton')}
                </Button>
              )}
              <Button type="submit" size="sm" disabled={isSavingAlbum}>
                {editingAlbumId
                  ? t('adminPortal.gallery.updateAlbumButton')
                  : t('adminPortal.gallery.createAlbumButton')}
              </Button>
            </div>
          </div>
        </form>

        {albums.length === 0 ? (
          <StatusState variant="empty" title={t('adminPortal.gallery.emptyAlbumsTitle')} />
        ) : (
          <div className="space-y-2 pt-2">
            {albums.map((album) => (
              <div
                key={album.id}
                className={cn(
                  'flex flex-wrap items-center justify-between gap-3 border p-3',
                  selectedAlbumId === album.id
                    ? 'border-burgundy bg-sandstone/30'
                    : 'border-bronze/25 bg-sandstone/10'
                )}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAlbumId(album.id);
                      loadAlbumImages(album.id);
                    }}
                    className="text-sm font-semibold text-burgundy underline-offset-4 hover:underline"
                  >
                    {album.title.en}
                  </button>
                  <Badge variant={album.status === 'published' ? 'burgundy' : 'accent'}>
                    {t(`adminPortal.pages.statuses.${album.status}`)}
                  </Badge>
                </div>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingAlbumId(album.id);
                      setTitleEn(album.title.en);
                      setTitleGu(album.title.gu || '');
                      setDescEn(album.description?.en || '');
                      setDescGu(album.description?.gu || '');
                      setAlbumOrder(album.displayOrder ?? 0);
                      setAlbumStatus(album.status);
                      setCoverImage({
                        url: album.coverImage?.url || '',
                        publicId: album.coverImage?.publicId || '',
                        alt: album.coverImage?.alt || { en: '', gu: '' },
                      });
                    }}
                  >
                    {t('adminPortal.presidents.editButton')}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteAlbum(album.id)}
                  >
                    {t('adminPortal.presidents.deleteButton')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Album Photos Section */}
      {selectedAlbumId && (
        <Card padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-bronze/20 pb-3">
            <h2
              className={cn(
                'text-lg font-semibold text-charcoal',
                isGujarati ? 'font-gujarati-heading' : 'font-heading'
              )}
            >
              {t('adminPortal.gallery.photosHeading')}
            </h2>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPickerMode('albumPhoto')}
              >
                {t('adminPortal.gallery.pickFromLibraryButton')}
              </Button>
              <label
                htmlFor="gallery-bulk-upload-input"
                className="cursor-pointer border border-burgundy bg-burgundy px-3 py-1.5 text-xs font-medium text-ivory hover:bg-burgundy-dark"
              >
                {isUploadingPhotos
                  ? t('adminPortal.media.uploadingLabel')
                  : t('adminPortal.gallery.bulkUploadPhotosButton')}
              </label>
              <input
                id="gallery-bulk-upload-input"
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                disabled={isUploadingPhotos}
                onChange={handleBulkDeviceUploadToAlbum}
                className="sr-only"
              />
            </div>
          </div>

          {images.length === 0 ? (
            <StatusState
              variant="empty"
              title={t('adminPortal.gallery.emptyPhotosTitle')}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {images.map((img) => (
                <GalleryPhotoCard
                  key={img.id}
                  img={img}
                  t={t}
                  onSaveCaption={handleUpdateCaption}
                  onRemove={handleRemoveImage}
                />
              ))}
            </div>
          )}
        </Card>
      )}

      <MediaPickerModal
        isOpen={Boolean(pickerMode)}
        defaultCategory="gallery"
        onSelectAsset={async (asset) => {
          if (pickerMode === 'cover') {
            setCoverImage({
              url: asset.url,
              publicId: asset.publicId,
              alt: asset.alt || { en: '', gu: '' },
            });
          } else if (pickerMode === 'albumPhoto' && selectedAlbumId) {
            await addImagesToAlbum(selectedAlbumId, [
              {
                url: asset.url,
                publicId: asset.publicId,
                mediaAssetId: asset.id,
                caption: asset.caption || { en: '', gu: '' },
                displayOrder: images.length,
              },
            ]);
            await loadAlbumImages(selectedAlbumId);
          }
        }}
        onClose={() => setPickerMode(null)}
      />
    </div>
  );
}

function GalleryPhotoCard({ img, t, onSaveCaption, onRemove }) {
  const [captionEn, setCaptionEn] = useState(img.caption?.en || '');
  const [captionGu, setCaptionGu] = useState(img.caption?.gu || '');

  return (
    <div className="border border-bronze/25 bg-sandstone/10 p-3 space-y-2">
      <img
        src={img.url}
        alt={img.caption?.en || 'Gallery'}
        className="h-36 w-full object-cover bg-sandstone/20"
      />
      <input
        type="text"
        lang="en"
        value={captionEn}
        onChange={(e) => setCaptionEn(e.target.value)}
        placeholder={t('adminPortal.media.captionEnPlaceholder')}
        className={INPUT_CLASS}
      />
      <input
        type="text"
        lang="gu"
        value={captionGu}
        onChange={(e) => setCaptionGu(e.target.value)}
        placeholder={t('adminPortal.media.captionGuPlaceholder')}
        className={cn(INPUT_CLASS, 'font-gujarati-body')}
      />
      <div className="flex justify-between gap-2 pt-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onSaveCaption(img.id, captionEn.trim(), captionGu.trim())}
        >
          {t('adminPortal.gallery.saveCaptionButton')}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => onRemove(img.id)}>
          {t('adminPortal.presidents.deleteButton')}
        </Button>
      </div>
    </div>
  );
}
