import request from 'supertest';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import { SYSTEM_ROLES } from '../constants/rbac.js';
import {
  createIsolatedApp,
  createTestAdmin,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './testDb.js';

async function loginAs(app, email, password = 'StrongPassword!123') {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.data.accessToken;
}

describe('Workstream 5 Presidents & Committee CMS APIs', () => {
  let app;
  let roles;

  beforeAll(async () => {
    await startTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    roles = await resetTestDatabase();
    app = createIsolatedApp();
  });

  it('reuses Person profiles across tenures & committee, prevents overlapping tenures, and exposes only published records publicly', async () => {
    await createTestAdmin({
      email: 'content@mandal.test',
      password: 'StrongPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
    });
    const token = await loginAs(app, 'content@mandal.test');

    // 1. Create reusable Person profile
    const personRes = await request(app)
      .post('/api/presidents/persons')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: { en: 'Sample Leader A', gu: 'નમૂનો નેતા અ' },
        biography: { en: 'Community volunteer', gu: 'સામાજિક સ્વયંસેવક' },
        photo: {
          url: 'https://res.cloudinary.com/demo/image/upload/v1/leader.jpg',
          publicId: 'shree-umreth-mandal/presidents/secret-pid',
          alt: { en: 'Leader Portrait', gu: 'નેતા ફોટો' },
        },
      });
    expect(personRes.status).toBe(201);
    const personId = personRes.body.data.person.id;

    // 2. Draft tenure stays hidden from /api/presidents/public
    const draftTenure = await request(app)
      .post('/api/presidents/tenures')
      .set('Authorization', `Bearer ${token}`)
      .send({
        personId,
        fromYear: 2015,
        toYear: 2020,
        status: 'draft',
      });
    expect(draftTenure.status).toBe(201);
    expect((await request(app).get('/api/presidents/public')).body.data.tenures).toHaveLength(0);

    // 3. Publish tenure -> visible publicly without publicId
    const pubRes = await request(app)
      .patch(`/api/presidents/tenures/${draftTenure.body.data.tenure.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'published' });
    expect(pubRes.status).toBe(200);

    const publicPres = await request(app).get('/api/presidents/public');
    expect(publicPres.status).toBe(200);
    expect(publicPres.body.data.tenures).toHaveLength(1);
    expect(publicPres.body.data.tenures[0].person.photo.publicId).toBeUndefined();

    // 4. Overlapping tenure rejected with 409; boundary handoff (2020–Present) allowed!
    const overlapRes = await request(app)
      .post('/api/presidents/tenures')
      .set('Authorization', `Bearer ${token}`)
      .send({ personId, fromYear: 2018, toYear: 2022, status: 'draft' });
    expect(overlapRes.status).toBe(409);

    const handoffRes = await request(app)
      .post('/api/presidents/tenures')
      .set('Authorization', `Bearer ${token}`)
      .send({ personId, fromYear: 2020, toYear: null, status: 'published' });
    expect(handoffRes.status).toBe(201);

    // Cannot delete person while referenced by active tenures
    const blockedDelete = await request(app)
      .delete(`/api/presidents/persons/${personId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(blockedDelete.status).toBe(409);

    // 5. Committee Term + Membership reusing the same person
    const termRes = await request(app)
      .post('/api/committee/terms')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: { en: 'Sample Term 2024–2026', gu: 'નમૂનો કાર્યકાળ ૨૦૨૪–૨૦૨૬' },
        fromYear: 2024,
        toYear: 2026,
        isCurrent: true,
        status: 'published',
      });
    expect(termRes.status).toBe(201);

    const memRes = await request(app)
      .post('/api/committee/memberships')
      .set('Authorization', `Bearer ${token}`)
      .send({
        personId,
        committeeTermId: termRes.body.data.term.id,
        designation: { en: 'Secretary', gu: 'મંત્રી' },
        status: 'published',
      });
    expect(memRes.status).toBe(201);

    const publicCom = await request(app).get('/api/committee/public');
    expect(publicCom.status).toBe(200);
    expect(publicCom.body.data.term.title.en).toBe('Sample Term 2024–2026');
    expect(publicCom.body.data.members).toHaveLength(1);
    expect(publicCom.body.data.members[0].person.photo.publicId).toBeUndefined();
  });
});
