import request from 'supertest';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import { SYSTEM_ROLES } from '../constants/rbac.js';
import { MediaAsset } from '../models/MediaAsset.js';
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

async function loginAs(app, email, password = 'StrongPassword!123') {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.data.accessToken;
}

describe('Workstreams 6, 7 & 8 Gallery, Events, Announcements & RBAC Matrix', () => {
  let app;
  let roles;
  let mockCounter;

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

    setCloudinaryProviderForTest({
      uploadImageBuffer: async (buffer, { folder }) => {
        mockCounter += 1;
        const publicId = `${folder}/img-${mockCounter}`;
        return {
          url: `https://res.cloudinary.com/demo/image/upload/v1/${publicId}.png`,
          publicId,
          width: 1200,
          height: 800,
          bytes: buffer.length,
          format: 'png',
        };
      },
      destroyImageAsset: async () => ({ result: 'ok' }),
    });
  });

  afterEach(() => {
    resetCloudinaryProvider();
  });

  it('enforces strict RBAC module boundaries between Events & Gallery Admin, Content Admin, and Super Admin', async () => {
    await createTestAdmin({
      email: 'events@mandal.test',
      password: 'StrongPassword!123',
      roleId: roles[SYSTEM_ROLES.EVENTS_GALLERY_ADMIN]._id,
    });
    await createTestAdmin({
      email: 'content@mandal.test',
      password: 'StrongPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
    });
    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'StrongPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });

    const eventsToken = await loginAs(app, 'events@mandal.test');
    const contentToken = await loginAs(app, 'content@mandal.test');
    const superToken = await loginAs(app, 'super@mandal.test');

    // Events & Gallery Admin allowed on gallery, events, media
    expect(
      (await request(app).get('/api/gallery/albums').set('Authorization', `Bearer ${eventsToken}`)).status
    ).toBe(200);
    expect(
      (await request(app).get('/api/events').set('Authorization', `Bearer ${eventsToken}`)).status
    ).toBe(200);
    expect(
      (await request(app).get('/api/media').set('Authorization', `Bearer ${eventsToken}`)).status
    ).toBe(200);

    // Events & Gallery Admin blocked (403) on restricted modules
    expect(
      (await request(app).get('/api/announcements').set('Authorization', `Bearer ${eventsToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get('/api/presidents/tenures').set('Authorization', `Bearer ${eventsToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get('/api/committee/terms').set('Authorization', `Bearer ${eventsToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get('/api/pages').set('Authorization', `Bearer ${eventsToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get('/api/settings').set('Authorization', `Bearer ${eventsToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get('/api/admins').set('Authorization', `Bearer ${eventsToken}`)).status
    ).toBe(403);

    // Content Admin allowed on announcements, presidents, committee, gallery & events (per AGENTS.md §9),
    // and strictly blocked on admins/settings/activity-logs
    expect(
      (await request(app).get('/api/announcements').set('Authorization', `Bearer ${contentToken}`)).status
    ).toBe(200);
    expect(
      (await request(app).get('/api/gallery/albums').set('Authorization', `Bearer ${contentToken}`)).status
    ).toBe(200);
    expect(
      (await request(app).get('/api/events').set('Authorization', `Bearer ${contentToken}`)).status
    ).toBe(200);
    expect(
      (await request(app).get('/api/admins').set('Authorization', `Bearer ${contentToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get('/api/settings').set('Authorization', `Bearer ${contentToken}`)).status
    ).toBe(403);

    // Super Admin can access all CMS modules
    expect(
      (await request(app).get('/api/gallery/albums').set('Authorization', `Bearer ${superToken}`)).status
    ).toBe(200);
    expect(
      (await request(app).get('/api/events').set('Authorization', `Bearer ${superToken}`)).status
    ).toBe(200);
    expect(
      (await request(app).get('/api/announcements').set('Authorization', `Bearer ${superToken}`)).status
    ).toBe(200);
  });

  it('publishes Gallery, Events & Announcements cleanly, enforces bilingual publish validation, strips publicIds, and blocks deleting referenced MediaAssets', async () => {
    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'StrongPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });
    const token = await loginAs(app, 'super@mandal.test');

    // Upload media assets
    const uploadRes = await request(app)
      .post('/api/media/upload-bulk')
      .set('Authorization', `Bearer ${token}`)
      .field('category', 'gallery')
      .attach('files', GENUINE_PNG_BUFFER, {
        filename: 'sneh-milan.png',
        contentType: 'image/png',
      });
    expect(uploadRes.status).toBe(201);
    const asset = uploadRes.body.data.assets[0];

    // Publishing event without Gujarati title or body fails with 400
    const badPublishEvent = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        slug: 'annual-gather',
        title: { en: 'Annual Gathering', gu: '' },
        description: { en: 'English only', gu: '' },
        eventDate: '2027-01-15',
        status: 'published',
      });
    expect(badPublishEvent.status).toBe(400);

    // Create draft event then publish cleanly
    const createEventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        slug: 'annual-gather',
        title: { en: 'Annual Gathering', gu: 'વાર્ષિક સ્નેહમિલન' },
        description: { en: 'Details in EN', gu: 'ગુજરાતીમાં વિગત' },
        eventDate: '2027-01-15',
        coverImage: {
          url: asset.url,
          publicId: asset.publicId,
          alt: { en: 'Event banner', gu: 'કાર્યક્રમ' },
        },
        status: 'draft',
      });
    expect(createEventRes.status).toBe(201);
    const eventId = createEventRes.body.data.event.id;

    // Duplicate slug rejected with 409
    const dupSlugRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        slug: 'annual-gather',
        title: { en: 'Duplicate Slug Event', gu: '' },
        eventDate: '2027-01-15',
        status: 'draft',
      });
    expect(dupSlugRes.status).toBe(409);

    // Draft event not visible publicly
    expect((await request(app).get('/api/events/public')).body.data.events).toHaveLength(0);
    expect((await request(app).get('/api/events/public/annual-gather')).status).toBe(404);

    // Publish event -> public endpoint returns it without publicId
    await request(app)
      .patch(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'published' });

    const pubEvents = await request(app).get('/api/events/public');
    expect(pubEvents.status).toBe(200);
    expect(pubEvents.body.data.events).toHaveLength(1);
    expect(pubEvents.body.data.events[0].coverImage.publicId).toBeUndefined();

    // Create & publish album + add image -> public gallery returns album & photos without publicId
    const albumRes = await request(app)
      .post('/api/gallery/albums')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: { en: 'Utsav Photos', gu: 'ઉત્સવ ફોટા' },
        status: 'published',
      });
    expect(albumRes.status).toBe(201);
    const albumId = albumRes.body.data.album.id;

    const addImgsRes = await request(app)
      .post(`/api/gallery/albums/${albumId}/images`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        images: [
          {
            url: asset.url,
            publicId: asset.publicId,
            mediaAssetId: asset.id,
            caption: { en: 'Hall Stage', gu: 'સભા મંચ' },
          },
        ],
      });
    expect(addImgsRes.status).toBe(201);
    const galleryImageId = addImgsRes.body.data.images[0].id;

    const pubGallery = await request(app).get('/api/gallery/public');
    expect(pubGallery.status).toBe(200);
    expect(pubGallery.body.data.albums).toHaveLength(1);
    expect(pubGallery.body.data.images).toHaveLength(1);
    expect(pubGallery.body.data.images[0].publicId).toBeUndefined();

    // Create & publish announcement
    const annRes = await request(app)
      .post('/api/announcements')
      .set('Authorization', `Bearer ${token}`)
      .send({
        slug: 'scholarships-open',
        title: { en: 'Scholarships Open', gu: 'શિષ્યવૃત્તિ ખુલ્લી છે' },
        description: { en: 'Apply before March', gu: 'માર્ચ પહેલા અરજી કરો' },
        status: 'published',
      });
    expect(annRes.status).toBe(201);
    const pubAnn = await request(app).get('/api/announcements/public');
    expect(pubAnn.status).toBe(200);
    expect(pubAnn.body.data.announcements).toHaveLength(1);

    // MediaAsset referenced by Event & GalleryImage cannot be deleted (409)
    const delAssetBlocked = await request(app)
      .delete(`/api/media/${asset.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delAssetBlocked.status).toBe(409);

    // Unlink / delete Event & GalleryImage -> MediaAsset deletion now succeeds
    await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${token}`);
    await request(app)
      .delete(`/api/gallery/images/${galleryImageId}`)
      .set('Authorization', `Bearer ${token}`);

    const delAssetOk = await request(app)
      .delete(`/api/media/${asset.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delAssetOk.status).toBe(200);
    expect(await MediaAsset.countDocuments()).toBe(0);
  });
});
