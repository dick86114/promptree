import Redis from 'ioredis';
import { env } from './env';

const globalForRedis = global as unknown as { redis: Redis | undefined };

export const redis =
  globalForRedis.redis ||
  new Redis(env.CACHE_URL, {
    maxRetriesPerRequest: 3,
    retryStrategy(times) {
      const delay = Math.min(times * 50, 2000);
      return delay;
    },
  });

if (process.env.NODE_ENV !== 'production') globalForRedis.redis = redis;

/**
 * Set a value in Redis with an optional TTL (in seconds)
 */
export async function setCache(key: string, value: string | number | Buffer, ttl?: number) {
  if (ttl) {
    await redis.set(key, value, 'EX', ttl);
  } else {
    await redis.set(key, value);
  }
}

/**
 * Get a value from Redis
 */
export async function getCache(key: string): Promise<string | null> {
  return redis.get(key);
}

/**
 * Delete a value from Redis
 */
export async function delCache(key: string) {
  await redis.del(key);
}
