import { pathToFileURL } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { ROLE_DEFINITIONS, SYSTEM_ROLES } from '../constants/rbac.js';
import { Admin } from '../models/Admin.js';
import { Role } from '../models/Role.js';
import { recordActivity } from '../services/activityLogService.js';
import { hashPassword } from '../utils/crypto.js';
import { passwordSchema } from '../validators/authValidators.js';

export async function seedRoles() {
  const roleMap = {};

  for (const roleDef of ROLE_DEFINITIONS) {
    const role = await Role.findOneAndUpdate(
      { name: roleDef.name },
      {
        $set: {
          displayName: roleDef.displayName,
          description: roleDef.description,
          permissions: roleDef.permissions,
        },
        $setOnInsert: {
          name: roleDef.name,
          isSystem: true,
        },
      },
      { upsert: true, new: true, runValidators: true }
    );
    roleMap[role.name] = role;
  }

  return roleMap;
}

export async function seedInitialSuperAdmin({ name, email, password }) {
  const roleMap = await seedRoles();
  const superAdminRole = roleMap[SYSTEM_ROLES.SUPER_ADMIN];

  const existingSuperAdmin = await Admin.findOne({ role: superAdminRole._id });
  if (existingSuperAdmin) {
    return { created: false, reason: 'super_admin_exists', admin: existingSuperAdmin };
  }

  if (!email || !password) {
    return { created: false, reason: 'credentials_not_provided', admin: null };
  }

  const parsedPassword = passwordSchema.safeParse(password);
  if (!parsedPassword.success) {
    throw new Error(
      `SEED_SUPER_ADMIN_PASSWORD failed policy: ${parsedPassword.error.issues[0]?.message}`
    );
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existingByEmail = await Admin.findOne({ email: normalizedEmail });
  if (existingByEmail) {
    return { created: false, reason: 'email_exists', admin: existingByEmail };
  }

  const passwordHash = await hashPassword(password);
  const admin = await Admin.create({
    fullName: (name || 'Mandal Super Admin').trim(),
    email: normalizedEmail,
    passwordHash,
    role: superAdminRole._id,
    isActive: true,
  });

  await recordActivity({
    actor: admin._id,
    actorEmail: admin.email,
    actorRole: SYSTEM_ROLES.SUPER_ADMIN,
    action: 'seed.super_admin.create',
    resourceType: 'admin',
    resourceId: admin._id.toString(),
    summary: `Bootstrapped initial Super Admin ${admin.email}`,
    metadata: { seededVia: 'cli' },
  });

  return { created: true, reason: 'created', admin };
}

async function runCliSeed() {
  const connection = await connectDatabase();
  if (!connection.connected) {
    console.error('[Seed] Cannot run seed script without MongoDB connection.');
    process.exit(1);
  }

  try {
    const roles = await seedRoles();
    console.info(
      `[Seed] Verified ${Object.keys(roles).length} fixed system roles.`
    );

    const seedEmail = (process.env.SEED_SUPER_ADMIN_EMAIL || '').trim();
    const seedPassword = process.env.SEED_SUPER_ADMIN_PASSWORD || '';
    const seedName = (process.env.SEED_SUPER_ADMIN_NAME || '').trim();

    const result = await seedInitialSuperAdmin({
      name: seedName,
      email: seedEmail,
      password: seedPassword,
    });

    if (result.created) {
      console.info(`[Seed] Initial Super Admin created (${result.admin.email}).`);
    } else {
      console.info(`[Seed] Super Admin skipped (${result.reason}).`);
    }
  } finally {
    await disconnectDatabase();
  }
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  runCliSeed().catch((err) => {
    console.error('[Seed] Failed:', err.message);
    process.exit(1);
  });
}
