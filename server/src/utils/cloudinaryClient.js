import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';

let testProviderOverride = null;

export function setCloudinaryProviderForTest(mockProvider) {
  testProviderOverride = mockProvider;
}

export function resetCloudinaryProvider() {
  testProviderOverride = null;
}

export function isCloudinaryConfigured() {
  if (testProviderOverride) return true;
  return Boolean(
    env.cloudinary?.cloudName &&
      env.cloudinary?.apiKey &&
      env.cloudinary?.apiSecret
  );
}

function ensureConfiguredSdk() {
  if (!isCloudinaryConfigured()) {
    throw new ApiError(
      503,
      'Cloudinary image storage is not configured on the server.'
    );
  }
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
  return cloudinary;
}

/**
 * Uploads a validated in-memory image buffer to Cloudinary inside a fixed safe folder.
 */
export async function uploadImageBuffer(buffer, { folder, publicId } = {}) {
  if (testProviderOverride) {
    return testProviderOverride.uploadImageBuffer(buffer, { folder, publicId });
  }

  const sdk = ensureConfiguredSdk();

  return new Promise((resolve, reject) => {
    const options = {
      resource_type: 'image',
      folder,
      overwrite: false,
      unique_filename: true,
    };
    if (publicId) {
      options.public_id = publicId;
    }

    const stream = sdk.uploader.upload_stream(options, (error, result) => {
      if (error || !result) {
        reject(
          new ApiError(
            502,
            error?.message || 'Cloudinary upload failed. Please try again.'
          )
        );
        return;
      }

      resolve({
        url: result.secure_url || result.url,
        publicId: result.public_id,
        width: typeof result.width === 'number' ? result.width : null,
        height: typeof result.height === 'number' ? result.height : null,
        format: result.format || '',
        bytes: typeof result.bytes === 'number' ? result.bytes : buffer.length,
      });
    });

    stream.end(buffer);
  });
}

/**
 * Removes an asset from Cloudinary by publicId.
 */
export async function destroyImageAsset(publicId) {
  if (!publicId) return { result: 'skipped' };

  if (testProviderOverride) {
    return testProviderOverride.destroyImageAsset(publicId);
  }

  const sdk = ensureConfiguredSdk();
  const result = await sdk.uploader.destroy(publicId, {
    resource_type: 'image',
    invalidate: true,
  });

  if (result?.result && !['ok', 'not found'].includes(result.result)) {
    throw new ApiError(502, 'Failed to delete asset from Cloudinary.');
  }
  return result;
}
