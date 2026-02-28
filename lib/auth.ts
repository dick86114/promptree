import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';

const DEFAULT_PASSWORD = 'admin123';
const ADMIN_PASSWORD_KEY = 'admin_password';

export async function hashPassword(password: string): Promise<string> {
  return await bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return await bcrypt.compare(password, hash);
}

export async function getAdminPasswordHash(): Promise<string> {
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: ADMIN_PASSWORD_KEY },
    });

    if (setting) {
      return setting.value;
    }

    console.log('Initializing default password');
    // Initialize default password if not exists
    const hash = await hashPassword(DEFAULT_PASSWORD);
    await prisma.systemSetting.create({
      data: {
        key: ADMIN_PASSWORD_KEY,
        value: hash,
      },
    });

    return hash;
  } catch (error) {
    console.error('Error in getAdminPasswordHash:', error);
    // Fallback to default password hash in memory if DB fails, to prevent total lockout
    return await hashPassword(DEFAULT_PASSWORD);
  }
}

export async function setAdminPassword(newPassword: string) {
  try {
    const hash = await hashPassword(newPassword);
    console.log('Setting new admin password hash...');
    await prisma.systemSetting.upsert({
      where: { key: ADMIN_PASSWORD_KEY },
      update: { value: hash },
      create: {
        key: ADMIN_PASSWORD_KEY,
        value: hash,
      },
    });
    console.log('Admin password updated successfully.');
  } catch (error) {
    console.error('Error in setAdminPassword:', error);
    throw new Error('Database error while setting password');
  }
}
