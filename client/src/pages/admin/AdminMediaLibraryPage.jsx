import { useCallback, useEffect, useRef, useState } from 'react';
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
  deleteMediaAsset,
  listMediaAssets,
  MAX_BULK_IMAGE_COUNT,
  MEDIA_CATEGORIES,
  updateMediaMetadata,
  uploadBulkMedia,
  uploadSingleMedia,
  validateClientImageFile,
} from '../../services/mediaService.js';
import { cn } from '../../utils/cn.js';

const INPUT_CLASS =
  'mt-1 block w-full border border-bronze/40 bg-ivory px-3 py-2 text-sm text-charcoal focus:border-burgundy focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/30';

function formatBytes(bytes = 0) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Central Cloudinary Media Library workspace (/admin/media).
 * Supports single and bulk desktop/mobile uploads, drag-and-drop previews,
 * bilingual alt/caption editing, category filtering, and reference-safe deletion.
 */
export default function AdminMediaLibraryPage() {
  const { language, isGujarati, t } = useLanguage();
  const { hasPermission } = useAuth();
  const canManageMedia = hasPermission(ADMIN_PERMISSIONS.MEDIA_MANAGE);

  const [assets, setAssets] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 24,
    total: 0,
    totalPages: 1,
  });

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  // Upload Queue state
  const [queuedFiles, setQueuedFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [uploadCategory, setUploadCategory] = useState('general');
  const [singleAltEn, setSingleAltEn] = useState('');
  const [singleAltGu, setSingleAltGu] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);

  // Metadata editing & deletion
  const [editingId, setEditingId] = useState(null);
  const [editAltEn, setEditAltEn] = useState('');
  const [editAltGu, setEditAltGu] = useState('');
  const [editCaptionEn, setEditCaptionEn] = useState('');
  const [editCaptionGu, setEditCaptionGu] = useState('');
  const [isSavingMeta, setIsSavingMeta] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [feedback, setFeedback] = useState(null);
  const isMountedRef = useRef(true);
  const abortRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (queuedFiles.length === 0) {
      setPreviews([]);
      return undefined;
    }
    const createdUrls = queuedFiles.map((file) => {
      try {
        return { name: file.name, url: URL.createObjectURL(file) };
      } catch {
        return { name: file.name, url: '' };
      }
    });
    setPreviews(createdUrls);
    return () => {
      createdUrls.forEach((item) => {
        if (item.url) {
          try {
            URL.revokeObjectURL(item.url);
          } catch {
            // Ignore cleanup errors.
          }
        }
      });
    };
  }, [queuedFiles]);

  const loadAssets = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setLoadError(null);

    try {
      const response = await listMediaAssets(
        {
          page: currentPage,
          limit: 24,
          category: categoryFilter || undefined,
          search: appliedSearch || undefined,
        },
        { signal: controller.signal }
      );
      if (!isMountedRef.current) return;

      setAssets(
        Array.isArray(response?.data?.assets) ? response.data.assets : []
      );
      setPagination(
        response?.meta?.pagination || {
          page: currentPage,
          limit: 24,
          total: 0,
          totalPages: 1,
        }
      );
    } catch (error) {
      if (!isMountedRef.current || isRequestCanceled(error)) return;
      setLoadError(error?.message || t('adminPortal.media.loadError'));
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [appliedSearch, categoryFilter, currentPage, t]);

  useEffect(() => {
    loadAssets();
  }, [loadAssets]);

  const acceptFiles = (fileList) => {
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    if (incoming.length > MAX_BULK_IMAGE_COUNT) {
      setFeedback({
        variant: 'error',
        message: t('adminPortal.media.validation.tooMany'),
      });
      return;
    }

    for (const file of incoming) {
      const reason = validateClientImageFile(file);
      if (reason) {
        setFeedback({
          variant: 'error',
          message: `${file.name}: ${t(`adminPortal.media.validation.${reason}`)}`,
        });
        return;
      }
    }

    setFeedback(null);
    setQueuedFiles(incoming);
  };

  const handleUploadSubmit = async (event) => {
    event.preventDefault();
    if (!canManageMedia || queuedFiles.length === 0 || isUploading) return;

    setIsUploading(true);
    setUploadProgress(0);
    setFeedback(null);

    try {
      if (queuedFiles.length === 1) {
        await uploadSingleMedia(queuedFiles[0], {
          category: uploadCategory,
          altEn: singleAltEn.trim(),
          altGu: singleAltGu.trim(),
          onUploadProgress: (progressEvent) => {
            if (progressEvent.total) {
              setUploadProgress(
                Math.round((progressEvent.loaded * 100) / progressEvent.total)
              );
            }
          },
        });
      } else {
        await uploadBulkMedia(queuedFiles, {
          category: uploadCategory,
          onUploadProgress: (progressEvent) => {
            if (progressEvent.total) {
              setUploadProgress(
                Math.round((progressEvent.loaded * 100) / progressEvent.total)
              );
            }
          },
        });
      }

      if (!isMountedRef.current) return;
      setQueuedFiles([]);
      setSingleAltEn('');
      setSingleAltGu('');
      setFeedback({
        variant: 'info',
        message: t('adminPortal.media.uploadSuccess'),
      });
      setCurrentPage(1);
      await loadAssets();
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.media.uploadError'),
      });
    } finally {
      if (isMountedRef.current) {
        setIsUploading(false);
      }
    }
  };

  const beginEditMetadata = (asset) => {
    setEditingId(asset.id);
    setEditAltEn(asset.alt?.en || '');
    setEditAltGu(asset.alt?.gu || '');
    setEditCaptionEn(asset.caption?.en || '');
    setEditCaptionGu(asset.caption?.gu || '');
    setFeedback(null);
  };

  const handleSaveMetadata = async (assetId) => {
    if (isSavingMeta) return;
    setIsSavingMeta(true);
    setFeedback(null);

    try {
      await updateMediaMetadata(assetId, {
        alt: { en: editAltEn.trim(), gu: editAltGu.trim() },
        caption: { en: editCaptionEn.trim(), gu: editCaptionGu.trim() },
      });
      if (!isMountedRef.current) return;
      setEditingId(null);
      setFeedback({
        variant: 'info',
        message: t('adminPortal.media.updatedSuccess'),
      });
      await loadAssets();
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.media.loadError'),
      });
    } finally {
      if (isMountedRef.current) {
        setIsSavingMeta(false);
      }
    }
  };

  const handleDeleteAsset = async (assetId) => {
    if (deletingId) return;
    setDeletingId(assetId);
    setFeedback(null);

    try {
      await deleteMediaAsset(assetId);
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'info',
        message: t('adminPortal.media.deletedSuccess'),
      });
      await loadAssets();
    } catch (error) {
      if (!isMountedRef.current) return;
      setFeedback({
        variant: 'error',
        message: error?.message || t('adminPortal.media.deleteError'),
      });
    } finally {
      if (isMountedRef.current) {
        setDeletingId(null);
      }
    }
  };

  const totalPages = Math.max(1, pagination.totalPages || 1);

  return (
    <div
      lang={isGujarati ? 'gu' : 'en'}
      className={cn('space-y-6', isGujarati && 'font-gujarati-body')}
    >
      <div className="border-b border-bronze/25 pb-5">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-bronze">
          {t('adminPortal.media.eyebrow')}
        </p>
        <h1
          className={cn(
            'mt-2 text-2xl font-semibold text-charcoal sm:text-3xl',
            isGujarati ? 'font-gujarati-heading' : 'font-heading'
          )}
        >
          {t('adminPortal.media.title')}
        </h1>
        <p className="mt-1 text-sm text-charcoal/80">
          {t('adminPortal.media.subtitle')}
        </p>
      </div>

      {feedback && (
        <StatusState variant={feedback.variant} title={feedback.message} />
      )}

      {/* Upload Dropzone */}
      {canManageMedia && (
        <Card padding="lg" className="space-y-4">
          <div className="border-b border-bronze/20 pb-3">
            <h2
              className={cn(
                'text-lg font-semibold text-charcoal',
                isGujarati ? 'font-gujarati-heading' : 'font-heading'
              )}
            >
              {t('adminPortal.media.uploadHeading')}
            </h2>
            <p className="mt-1 text-xs text-charcoal/75">
              {t('adminPortal.media.uploadHint')}
            </p>
          </div>

          <form onSubmit={handleUploadSubmit} className="space-y-4">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                acceptFiles(e.dataTransfer.files);
              }}
              className="border-2 border-dashed border-bronze/45 bg-sandstone/20 p-6 text-center space-y-2"
            >
              <p className="text-sm font-medium text-charcoal">
                {t('adminPortal.media.dropzonePrompt')}
              </p>
              <label
                htmlFor="media-library-upload-input"
                className="inline-block cursor-pointer border border-burgundy bg-burgundy px-4 py-2 text-xs font-medium text-ivory hover:bg-burgundy-dark"
              >
                {t('adminPortal.media.chooseFilesButton')}
              </label>
              <input
                id="media-library-upload-input"
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                disabled={isUploading}
                onChange={(e) => acceptFiles(e.target.files)}
                className="sr-only"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label
                  htmlFor="media-upload-category"
                  className="block text-xs font-medium text-charcoal"
                >
                  {t('adminPortal.media.categoryLabel')}
                </label>
                <select
                  id="media-upload-category"
                  disabled={isUploading}
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {MEDIA_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {t(`adminPortal.media.categories.${cat}`)}
                    </option>
                  ))}
                </select>
              </div>

              {queuedFiles.length === 1 && (
                <>
                  <div>
                    <label
                      htmlFor="media-alt-en"
                      className="block text-xs font-medium text-charcoal"
                    >
                      {t('adminPortal.media.altEnPlaceholder')}
                    </label>
                    <input
                      id="media-alt-en"
                      type="text"
                      lang="en"
                      disabled={isUploading}
                      value={singleAltEn}
                      onChange={(e) => setSingleAltEn(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="media-alt-gu"
                      className="block text-xs font-medium text-charcoal"
                    >
                      {t('adminPortal.media.altGuPlaceholder')}
                    </label>
                    <input
                      id="media-alt-gu"
                      type="text"
                      lang="gu"
                      disabled={isUploading}
                      value={singleAltGu}
                      onChange={(e) => setSingleAltGu(e.target.value)}
                      className={cn(INPUT_CLASS, 'font-gujarati-body')}
                    />
                  </div>
                </>
              )}
            </div>

            {previews.length > 0 && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
                  {previews.map((item) => (
                    <div
                      key={item.name}
                      className="border border-bronze/25 bg-ivory p-2"
                    >
                      <img
                        src={item.url}
                        alt={item.name}
                        className="h-20 w-full object-cover"
                      />
                      <p className="mt-1 truncate text-[11px] text-charcoal/80">
                        {item.name}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isUploading}
                    onClick={() => setQueuedFiles([])}
                  >
                    {t('adminPortal.media.clearSelectionButton')}
                  </Button>
                  <Button type="submit" size="sm" disabled={isUploading}>
                    {isUploading
                      ? `${t('adminPortal.media.uploadingLabel')} (${uploadProgress}%)`
                      : t('adminPortal.media.uploadSubmitButton')}
                  </Button>
                </div>
              </div>
            )}
          </form>
        </Card>
      )}

      {/* Search & Category Filter */}
      <Card padding="md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedSearch(searchInput.trim());
            setCurrentPage(1);
          }}
          className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end"
        >
          <div className="md:col-span-6">
            <label
              htmlFor="media-search-input"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.media.searchLabel')}
            </label>
            <input
              id="media-search-input"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t('adminPortal.media.searchPlaceholder')}
              className={INPUT_CLASS}
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="media-category-filter"
              className="block text-xs font-medium text-charcoal"
            >
              {t('adminPortal.media.categoryFilterLabel')}
            </label>
            <select
              id="media-category-filter"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setCurrentPage(1);
              }}
              className={INPUT_CLASS}
            >
              <option value="">{t('adminPortal.media.allCategories')}</option>
              {MEDIA_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {t(`adminPortal.media.categories.${cat}`)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2 md:col-span-3 md:justify-end">
            <Button type="submit" size="sm">
              {t('adminPortal.media.searchButton')}
            </Button>
          </div>
        </form>
      </Card>

      {/* Gallery Grid */}
      {isLoading ? (
        <StatusState
          variant="loading"
          title={t('adminPortal.media.loadingTitle')}
        />
      ) : loadError ? (
        <StatusState
          variant="error"
          title={loadError}
          actionLabel={t('adminPortal.media.retryLabel')}
          onAction={loadAssets}
        />
      ) : assets.length === 0 ? (
        <StatusState
          variant="empty"
          title={t('adminPortal.media.emptyTitle')}
          message={t('adminPortal.media.emptyMessage')}
        />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {assets.map((asset) => {
              const isEditing = editingId === asset.id;
              return (
                <Card key={asset.id} padding="md" className="space-y-3">
                  <img
                    src={asset.url}
                    alt={asset.alt?.en || asset.originalFilename || 'Media'}
                    className="h-44 w-full border border-bronze/20 object-cover bg-sandstone/20"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="accent">
                      {t(`adminPortal.media.categories.${asset.category}`)}
                    </Badge>
                    <span className="text-[11px] text-charcoal/70">
                      {formatBytes(asset.bytes)}
                    </span>
                  </div>

                  <p className="truncate text-xs font-semibold text-charcoal">
                    {asset.originalFilename || asset.publicId}
                  </p>
                  <p className="text-xs text-charcoal/70">
                    {formatDashboardTimestamp(asset.createdAt, language)}
                  </p>

                  {isEditing ? (
                    <div className="space-y-2 border-t border-bronze/20 pt-2">
                      <input
                        type="text"
                        lang="en"
                        value={editAltEn}
                        onChange={(e) => setEditAltEn(e.target.value)}
                        placeholder={t('adminPortal.media.altEnPlaceholder')}
                        className={INPUT_CLASS}
                      />
                      <input
                        type="text"
                        lang="gu"
                        value={editAltGu}
                        onChange={(e) => setEditAltGu(e.target.value)}
                        placeholder={t('adminPortal.media.altGuPlaceholder')}
                        className={cn(INPUT_CLASS, 'font-gujarati-body')}
                      />
                      <input
                        type="text"
                        lang="en"
                        value={editCaptionEn}
                        onChange={(e) => setEditCaptionEn(e.target.value)}
                        placeholder={t('adminPortal.media.captionEnPlaceholder')}
                        className={INPUT_CLASS}
                      />
                      <input
                        type="text"
                        lang="gu"
                        value={editCaptionGu}
                        onChange={(e) => setEditCaptionGu(e.target.value)}
                        placeholder={t('adminPortal.media.captionGuPlaceholder')}
                        className={cn(INPUT_CLASS, 'font-gujarati-body')}
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={isSavingMeta}
                          onClick={() => handleSaveMetadata(asset.id)}
                        >
                          {t('adminPortal.media.saveMetadataButton')}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingId(null)}
                        >
                          {t('adminPortal.media.cancelButton')}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    canManageMedia && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => beginEditMetadata(asset)}
                        >
                          {t('adminPortal.media.editMetadataButton')}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={deletingId === asset.id}
                          onClick={() => handleDeleteAsset(asset.id)}
                        >
                          {t('adminPortal.media.deleteButton')}
                        </Button>
                      </div>
                    )
                  )}
                </Card>
              );
            })}
          </div>

          <nav
            aria-label={t('adminPortal.media.paginationLabel')}
            className="flex flex-wrap items-center justify-between gap-3 border-t border-bronze/20 pt-4 text-xs text-charcoal"
          >
            <span>
              {t('adminPortal.media.pageOf')} {pagination.page} / {totalPages}{' '}
              · {t('adminPortal.media.totalLabel')}: {pagination.total}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                {t('adminPortal.media.previousPage')}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage >= totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
              >
                {t('adminPortal.media.nextPage')}
              </Button>
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}
