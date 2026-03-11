import { prisma } from '@/lib/prisma';
import { env } from '@/lib/env';
import { hash } from 'bcryptjs';

export async function initializeAdmin() {
  try {
    const adminEmail = env.ADMIN_EMAIL;
    const adminName = env.ADMIN_USERNAME;
    
    // Check if admin exists by email
    const existingAdmin = await prisma.user.findUnique({
      where: { email: adminEmail },
    });

    if (!existingAdmin) {
      console.log('Creating default admin account...');
      const hashedPassword = await hash(env.ADMIN_PASSWORD, 12);
      
      await prisma.user.create({
        data: {
          email: adminEmail,
          name: adminName,
          password: hashedPassword,
          role: 'ADMIN',
          points: 999999, // Grant infinite points or high amount
          emailVerified: new Date(),
        },
      });
      console.log('Default admin account created successfully.');
    } else {
      // Optional: Ensure role is ADMIN
      if (existingAdmin.role !== 'ADMIN') {
        await prisma.user.update({
          where: { id: existingAdmin.id },
          data: { role: 'ADMIN' },
        });
        console.log('Updated existing user to ADMIN role.');
      }
    }
  } catch (error) {
    console.error('Failed to initialize admin account:', error);
  }
}
