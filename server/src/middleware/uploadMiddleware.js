import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

export const ALLOWED_IMAGE_MIME_TYPES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MEDIA_MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
export const MEDIA_MAX_BULK_FILES = 10;

/**
 * Validates actual file header magic bytes rather than relying solely on Content-Type.
 */
export function detectImageMimeFromBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

const uploadInstance = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MEDIA_MAX_FILE_SIZE_BYTES,
    files: MEDIA_MAX_BULK_FILES,
  },
  fileFilter: (_req, file, callback) => {
    const normalizedMime = String(file?.mimetype || '').toLowerCase();
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(normalizedMime)) {
      callback(
        new ApiError(
          400,
          'Unsupported image file format. Only JPEG, PNG, and WebP images are permitted.'
        )
      );
      return;
    }
    callback(null, true);
  },
});

function wrapMulterMiddleware(multerMiddleware) {
  return (req, res, next) => {
    multerMiddleware(req, res, (err) => {
      if (!err) {
        next();
        return;
      }

      if (err instanceof ApiError) {
        next(err);
        return;
      }

      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          next(
            new ApiError(400, 'Image file size exceeds the 5 MB limit.')
          );
          return;
        }
        if (err.code === 'LIMIT_FILE_COUNT') {
          next(
            new ApiError(
              400,
              `Cannot upload more than ${MEDIA_MAX_BULK_FILES} images per request.`
            )
          );
          return;
        }
        next(new ApiError(400, err.message || 'Invalid multipart upload.'));
        return;
      }

      next(err);
    });
  };
}

export function createSingleImageUpload(fieldName = 'file') {
  return wrapMulterMiddleware(uploadInstance.single(fieldName));
}

export function createBulkImageUpload(fieldName = 'files') {
  return wrapMulterMiddleware(
    uploadInstance.array(fieldName, MEDIA_MAX_BULK_FILES)
  );
}
