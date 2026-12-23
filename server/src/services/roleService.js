import { Role } from '../models/Role.js';

export async function listSystemRoles() {
  const roles = await Role.find({}).sort({ name: 1 });

  return roles.map((role) => ({
    id: role._id.toString(),
    name: role.name,
    displayName: role.displayName,
    description: role.description,
    permissions: Array.isArray(role.permissions) ? role.permissions : [],
    isSystem: Boolean(role.isSystem),
    createdAt: role.createdAt || null,
    updatedAt: role.updatedAt || null,
  }));
}
