import { useCallback, useEffect, useRef, useState } from 'react';
import { ADMIN_PERMISSIONS } from '../../constants/rbac.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { isRequestCanceled } from '../../services/dashboardService.js';
import {
  listMediaAssets,
  MEDIA_CATEGORIES,
  uploadSingleMedia,
  validateClientImageFile,
} from '../../services/mediaService.js';
import { cn } from '../../utils/cn.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { StatusState } from '../ui/StatusState.jsx';

/**
 * Reusable modal enabling administrators to pick an existing image from the
 * Cloudinary Media Library or upload a fresh image directly from their device.
 */
export function MediaPickerModal({
  isOpen,
  defaultCategory = 'general',
  onSelectAsset,
  onClose,
}) {
  const { isGujarati, t } = useLanguage();
  const { hasPermission } = useAuth();
  const canManageMedia = hasPermission(ADMIN_PERMISSIONS.MEDIA_MANAGE);

  const [assets, setAssets] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [uploadCategory, setUploadCategory] = useState(defaultCategory);
  const [altEn, setAltEn] = useState('');
  const [altGu, setAltGu] = useState('');
  const [uploadError, setUploadError] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);

  const abortRef = useRef(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return undefined;
    }
    let objectUrl = null;
    try {
      objectUrl = URL.createObjectURL(selectedFile);
      setPreviewUrl(objectUrl);
    } catch {
      setPreviewUrl(null);
    }
    return () => {
      if (objectUrl) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // Ignore cleanup errors.
        }
      }
    };
  }, [selectedFile]);

  useEffect(() => {
    setUploadCategory(defaultCategory || 'general');
  }, [defaultCategory]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const loadAssets = useCallback(async () => {
    if (!isOpen) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setLoadError(null);

    try {
      const response = await listMediaAssets(
        {
          page,
          limit: 12,
          category: categoryFilter || undefined,
          search: appliedSearch || undefined,
        },
        { signal: controller.signal }
      );
      if (!isMountedRef.current) return;
      setAssets(
        Array.isArray(response?.data?.assets) ? response.data.assets : []
      );
      setTotalPages(Math.max(1, response?.meta?.pagination?.totalPages || 1));
    } catch (error) {
      if (!isMountedRef.current || isRequestCanceled(error)) return;
      setLoadError(error?.message || t('adminPortal.media.loadError'));
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [appliedSearch, categoryFilter, isOpen, page, t]);

  useEffect(() => {
    loadAssets();
  }, [loadAssets]);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0] || null;
    setUploadError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const invalidReason = validateClientImageFile(file);
    if (invalidReason) {
      setSelectedFile(null);
      setUploadError(t(`adminPortal.media.validation.${invalidReason}`));
      return;
    }
    setSelectedFile(file);
  };

  const handleDirectUploadAndSelect = async (event) => {
    event.preventDefault();
    if (!canManageMedia || !selectedFile || isUploading) return;

    setIsUploading(true);
    setUploadError(null);
    setUploadProgress(0);

    try {
      const response = await uploadSingleMedia(selectedFile, {
        category: uploadCategory,
        altEn: altEn.trim(),
        altGu: altGu.trim(),
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            setUploadProgress(
              Math.round((progressEvent.loaded * 100) / progressEvent.total)
            );
          }
        },
      });
      if (!isMountedRef.current) return;

      const asset = response?.data?.asset;
      setSelectedFile(null);
      setAltEn('');
      setAltGu('');
      if (asset) {
        onSelectAsset?.(asset);
        onClose?.();
      }
    } catch (error) {
      if (!isMountedRef.current) return;
      setUploadError(error?.message || t('adminPortal.media.uploadError'));
    } finally {
      if (isMountedRef.current) {
        setIsUploading(false);
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('adminPortal.media.pickerTitle')}
        lang={isGujarati ? 'gu' : 'en'}
        className={cn(
          'max-h-[90vh] w-full max-w-4xl overflow-y-auto border border-bronze/40 bg-ivory p-6 heritage-card-shadow space-y-6',
          isGujarati && 'font-gujarati-body'
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-bronze/20 pb-3">
          <div>
            <h2
              className={cn(
                'text-xl font-semibold text-charcoal',
                isGujarati ? 'font-gujarati-heading' : 'font-heading'
              )}
            >
              {t('adminPortal.media.pickerTitle')}
            </h2>
            <p className="mt-1 text-xs text-charcoal/75">
              {t('adminPortal.media.pickerSubtitle')}
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            {t('adminPortal.media.closeButton')}
          </Button>
        </div>

        {/* Upload directly from device */}
        {canManageMedia && (
          <form
            onSubmit={handleDirectUploadAndSelect}
            className="border border-bronze/25 bg-sandstone/20 p-4 space-y-3"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-burgundy">
              {t('adminPortal.media.uploadFromDeviceHeading')}
            </p>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label
                  htmlFor="picker-file-input"
                  className="block text-xs font-medium text-charcoal"
                >
                  {t('adminPortal.media.selectFileLabel')}
                </label>
                <input
                  id="picker-file-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={isUploading}
                  onChange={handleFileChange}
                  className="mt-1 block w-full text-xs text-charcoal"
                />
              </div>

              <div>
                <label
                  htmlFor="picker-category-select"
                  className="block text-xs font-medium text-charcoal"
                >
                  {t('adminPortal.media.categoryLabel')}
                </label>
                <select
                  id="picker-category-select"
                  disabled={isUploading}
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value)}
                  className="mt-1 block w-full border border-bronze/40 bg-ivory px-3 py-2 text-xs text-charcoal"
                >
                  {MEDIA_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {t(`adminPortal.media.categories.${cat}`)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end">
                <Button
                  type="submit"
                  size="sm"
                  disabled={!selectedFile || isUploading}
                  className="w-full"
                >
                  {isUploading
                    ? `${t('adminPortal.media.uploadingLabel')} (${uploadProgress}%)`
                    : t('adminPortal.media.uploadAndSelectButton')}
                </Button>
              </div>
            </div>

            {previewUrl && (
              <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3 sm:items-center">
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="h-24 w-full border border-bronze/30 object-contain bg-ivory"
                />
                <input
                  type="text"
                  lang="en"
                  value={altEn}
                  onChange={(e) => setAltEn(e.target.value)}
                  placeholder={t('adminPortal.media.altEnPlaceholder')}
                  className="border border-bronze/40 bg-ivory px-3 py-2 text-xs text-charcoal"
                />
                <input
                  type="text"
                  lang="gu"
                  value={altGu}
                  onChange={(e) => setAltGu(e.target.value)}
                  placeholder={t('adminPortal.media.altGuPlaceholder')}
                  className="border border-bronze/40 bg-ivory px-3 py-2 text-xs text-charcoal font-gujarati-body"
                />
              </div>
            )}

            {uploadError && (
              <p role="alert" className="text-xs text-burgundy">
                {uploadError}
              </p>
            )}
          </form>
        )}

        {/* Library Browser */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              aria-label={t('adminPortal.media.searchLabel')}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t('adminPortal.media.searchPlaceholder')}
              className="flex-1 min-w-[200px] border border-bronze/40 bg-ivory px-3 py-2 text-xs text-charcoal"
            />
            <select
              aria-label={t('adminPortal.media.categoryFilterLabel')}
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="border border-bronze/40 bg-ivory px-3 py-2 text-xs text-charcoal"
            >
              <option value="">{t('adminPortal.media.allCategories')}</option>
              {MEDIA_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {t(`adminPortal.media.categories.${cat}`)}
                </option>
              ))}
            </select>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setAppliedSearch(searchInput.trim());
                setPage(1);
              }}
            >
              {t('adminPortal.media.searchButton')}
            </Button>
          </div>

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
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {assets.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => {
                    onSelectAsset?.(asset);
                    onClose?.();
                  }}
                  className="group border border-bronze/25 bg-ivory-surface p-2 text-left transition-colors hover:border-burgundy focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy"
                >
                  <img
                    src={asset.url}
                    alt={asset.alt?.en || asset.originalFilename || 'Media'}
                    className="h-28 w-full object-cover bg-sandstone/30"
                  />
                  <p className="mt-2 truncate text-xs font-medium text-charcoal">
                    {asset.alt?.en || asset.originalFilename || asset.publicId}
                  </p>
                  <Badge variant="outline" className="mt-1">
                    {t(`adminPortal.media.categories.${asset.category}`)}
                  </Badge>
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between pt-2 text-xs text-charcoal/75">
            <span>
              {page} / {totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {t('adminPortal.media.previousPage')}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                {t('adminPortal.media.nextPage')}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
