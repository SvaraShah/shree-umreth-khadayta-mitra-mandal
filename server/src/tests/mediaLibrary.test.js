import request from 'supertest';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { SYSTEM_ROLES } from '../constants/rbac.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { seedDefaultSiteSettings } from '../scripts/seed.js';
import {
  resetCloudinaryProvider,
  setCloudinaryProviderForTest,
} from '../utils/cloudinaryClient.js';
import {
  createIsolatedApp,
  createTestAdmin,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './testDb.js';

const GENUINE_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52,
]);

const GENUINE_JPEG_BUFFER = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01,
  0x00,
]);

const SPOOFED_EXECUTABLE_BUFFER = Buffer.from('<script>alert(1)</script>');

async function loginAs(app, email, password = 'StrongPassword!123') {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.data.accessToken;
}

describe('Workstream 3 Cloudinary + Multer Media Library API', () => {
  let app;
  let roles;
  let mockCounter;
  let destroyedIds;
  let uploadMock;
  let destroyMock;

  beforeAll(async () => {
    await startTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    roles = await resetTestDatabase();
    app = createIsolatedApp();
    mockCounter = 0;
    destroyedIds = [];

    uploadMock = vi.fn(async (buffer, { folder }) => {
      mockCounter += 1;
      const publicId = `${folder}/sample_${mockCounter}`;
      return {
        url: `https://res.cloudinary.com/mandal-test/image/upload/v1/${publicId}.png`,
        publicId,
        width: 800,
        height: 600,
        format: 'png',
        bytes: buffer.length,
      };
    });

    destroyMock = vi.fn(async (publicId) => {
      destroyedIds.push(publicId);
      return { result: 'ok' };
    });

    setCloudinaryProviderForTest({
      uploadImageBuffer: uploadMock,
      destroyImageAsset: destroyMock,
    });
  });

  afterEach(() => {
    resetCloudinaryProvider();
    vi.restoreAllMocks();
  });

  it('uploads genuine images, rejects spoofed MIME magic bytes, enforces RBAC, and cleans up orphaned assets on DB failure', async () => {
    await createTestAdmin({
      email: 'events@mandal.test',
      password: 'StrongPassword!123',
      roleId: roles[SYSTEM_ROLES.EVENTS_GALLERY_ADMIN]._id,
    });
    const token = await loginAs(app, 'events@mandal.test');

    // Unauthenticated rejected
    const unauthRes = await request(app).get('/api/media');
    expect(unauthRes.status).toBe(401);

    // Spoofed Content-Type: image/png with non-PNG magic bytes rejected before Cloudinary
    const spoofRes = await request(app)
      .post('/api/media/upload')
      .set('Authorization', `Bearer ${token}`)
      .field('category', 'gallery')
      .attach('file', SPOOFED_EXECUTABLE_BUFFER, {
        filename: 'fake.png',
        contentType: 'image/png',
      });
    expect(spoofRes.status).toBe(400);
    expect(uploadMock).not.toHaveBeenCalled();

    // Valid PNG upload succeeds
    const uploadRes = await request(app)
      .post('/api/media/upload')
      .set('Authorization', `Bearer ${token}`)
      .field('category', 'gallery')
      .field('altEn', 'Festival celebration photo')
      .field('altGu', 'ઉત્સવની તસવીર')
      .attach('file', GENUINE_PNG_BUFFER, {
        filename: 'diwali.png',
        contentType: 'image/png',
      });

    expect(uploadRes.status).toBe(201);
    const asset = uploadRes.body.data.asset;
    expect(asset.folder).toBe('shree-umreth-mandal/gallery');
    expect(asset.alt).toEqual({
      en: 'Festival celebration photo',
      gu: 'ઉત્સવની તસવીર',
    });
    expect(uploadMock).toHaveBeenCalledTimes(1);

    const logCount = await ActivityLog.countDocuments({
      action: 'media.upload',
      resourceId: asset.id,
    });
    expect(logCount).toBe(1);

    // Compensating cleanup when DB write fails after Cloudinary upload
    vi.spyOn(MediaAsset, 'create').mockRejectedValueOnce(new Error('DB write failure'));
    const failRes = await request(app)
      .post('/api/media/upload')
      .set('Authorization', `Bearer ${token}`)
      .field('category', 'events')
      .attach('file', GENUINE_JPEG_BUFFER, {
        filename: 'event.jpg',
        contentType: 'image/jpeg',
      });
    expect(failRes.status).toBe(500);
    expect(destroyedIds).toContain('shree-umreth-mandal/events/sample_2');
  });

  it('supports bulk upload, metadata update, file replacement, and reference-protected deletion', async () => {
    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'StrongPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });
    const token = await loginAs(app, 'super@mandal.test');

    // Bulk upload rejecting entire batch if any file has invalid magic bytes
    const badBulkRes = await request(app)
      .post('/api/media/upload-bulk')
      .set('Authorization', `Bearer ${token}`)
      .field('category', 'gallery')
      .attach('files', GENUINE_PNG_BUFFER, {
        filename: 'ok.png',
        contentType: 'image/png',
      })
      .attach('files', SPOOFED_EXECUTABLE_BUFFER, {
        filename: 'bad.png',
        contentType: 'image/png',
      });
    expect(badBulkRes.status).toBe(400);
    expect(uploadMock).not.toHaveBeenCalled();

    // Valid bulk upload
    const bulkRes = await request(app)
      .post('/api/media/upload-bulk')
      .set('Authorization', `Bearer ${token}`)
      .field('category', 'banners')
      .attach('files', GENUINE_PNG_BUFFER, {
        filename: 'b1.png',
        contentType: 'image/png',
      })
      .attach('files', GENUINE_JPEG_BUFFER, {
        filename: 'b2.jpg',
        contentType: 'image/jpeg',
      });

    expect(bulkRes.status).toBe(201);
    expect(bulkRes.body.data.assets).toHaveLength(2);

    const firstAsset = bulkRes.body.data.assets[0];
    const oldPublicId = firstAsset.publicId;

    // Metadata patch
    const patchRes = await request(app)
      .patch(`/api/media/${firstAsset.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        alt: { en: 'Updated Banner Alt', gu: 'અપડેટ કરેલ બેનર' },
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.asset.alt.en).toBe('Updated Banner Alt');

    // Replace file deletes previous Cloudinary publicId
    const replaceRes = await request(app)
      .post(`/api/media/${firstAsset.id}/replace`)
      .set('Authorization', `Bearer ${token}`)
      .attach('file', GENUINE_JPEG_BUFFER, {
        filename: 'replacement.jpg',
        contentType: 'image/jpeg',
      });
    expect(replaceRes.status).toBe(200);
    expect(replaceRes.body.data.asset.publicId).not.toBe(oldPublicId);
    expect(destroyedIds).toContain(oldPublicId);

    const activePublicId = replaceRes.body.data.asset.publicId;

    // Reference protection blocks deletion when used in Setting.heroBanner
    await seedDefaultSiteSettings();
    const setRes = await request(app)
      .patch('/api/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        heroBanner: {
          url: replaceRes.body.data.asset.url,
          publicId: activePublicId,
          alt: { en: 'Hero', gu: 'હીરો' },
        },
      });
    expect(setRes.status).toBe(200);

    const blockedDelete = await request(app)
      .delete(`/api/media/${firstAsset.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(blockedDelete.status).toBe(409);
    expect(destroyedIds).not.toContain(activePublicId);

    // Clear reference -> deletion succeeds
    await request(app)
      .patch('/api/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        heroBanner: {
          url: null,
          publicId: null,
        },
      });

    const deleteRes = await request(app)
      .delete(`/api/media/${firstAsset.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleteRes.status).toBe(200);
    expect(destroyedIds).toContain(activePublicId);
    expect(await MediaAsset.findById(firstAsset.id)).toBeNull();
  });
});
