export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { initializeAdmin } = await import('@/lib/admin-init');
    await initializeAdmin();
  }
}
