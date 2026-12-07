import bcrypt from 'bcryptjs';
import '../src/config/env.js';
import { disconnectDatabase, getPrismaClient } from '../src/config/database.js';
import { seedRolesAndPermissions } from './seed.js';

const BCRYPT_ROUNDS = 12;

async function setupInitialAdmin() {
  const fullName = process.env.INITIAL_ADMIN_NAME?.trim();
  const username = process.env.INITIAL_ADMIN_USERNAME?.trim().toLowerCase();
  const password = process.env.INITIAL_ADMIN_PASSWORD;

  if (!fullName || !username || !password) {
    throw new Error(
      'Missing required environment variables: INITIAL_ADMIN_NAME, INITIAL_ADMIN_USERNAME, INITIAL_ADMIN_PASSWORD.'
    );
  }

  if (username.length < 3 || !/^[a-z0-9._-]+$/.test(username)) {
    throw new Error(
      'INITIAL_ADMIN_USERNAME must be at least 3 characters and contain only letters, numbers, dots, underscores, or hyphens.'
    );
  }

  if (password.length < 8) {
    throw new Error('INITIAL_ADMIN_PASSWORD must be at least 8 characters long.');
  }

  const prisma = getPrismaClient();

  // Ensure system roles & permissions exist first
  await seedRolesAndPermissions(prisma);

  const adminRole = await prisma.role.findUnique({ where: { name: 'ADMIN' } });
  if (!adminRole) {
    throw new Error('ADMIN system role was not found after seeding.');
  }

  // Prevent duplicate or accidental overwrite of existing Admin account
  const existingAdmin = await prisma.user.findFirst({
    where: {
      roleId: adminRole.id,
      deletedAt: null,
    },
  });

  if (existingAdmin) {
    console.log(
      `Initial Admin setup skipped: an Admin account already exists (username: "${existingAdmin.username}").`
    );
    return;
  }

  const existingUsername = await prisma.user.findUnique({ where: { username } });
  if (existingUsername) {
    console.log(
      `Initial Admin setup skipped: username "${username}" is already registered.`
    );
    return;
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  const createdUser = await prisma.user.create({
    data: {
      fullName,
      username,
      passwordHash,
      roleId: adminRole.id,
      isActive: true,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: createdUser.id,
      action: 'INITIAL_ADMIN_CREATED',
      entityType: 'User',
      entityId: createdUser.id,
      metadata: {
        username: createdUser.username,
        role: 'ADMIN',
      },
    },
  });

  console.log(`Initial Admin account created successfully (username: "${createdUser.username}").`);
}

setupInitialAdmin()
  .catch((err) => {
    console.error('Initial Admin setup failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
