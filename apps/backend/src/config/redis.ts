/*
 * Purpose: Redis client setup for caching with safe error handling and graceful fallback.
 */

import { createClient, type RedisClientType } from 'redis';

let clientInstance: RedisClientType | null = null;
let redisHealthy = false;

export function getRedisClient(): RedisClientType {
  if (!clientInstance) {
    clientInstance = createClient({
      url: process.env.REDIS_URL ?? 'redis://127.0.0.1:6379',
      socket: {
        reconnectStrategy: (retries) => {
          if (retries > 5) {
            return new Error('Redis max reconnection attempts reached');
          }
          return Math.min(retries * 200, 2000);
        }
      }
    });

    clientInstance.on('error', (err) => {
      redisHealthy = false;
      if (process.env.NODE_ENV !== 'test') {
        console.warn('[Redis] Connection error:', err.message);
      }
    });

    clientInstance.on('ready', () => {
      redisHealthy = true;
    });

    clientInstance.on('end', () => {
      redisHealthy = false;
    });
  }
  return clientInstance;
}

export const redisClient: RedisClientType = new Proxy({} as RedisClientType, {
  get(_target, prop) {
    const client = getRedisClient();
    const value = Reflect.get(client, prop);
    return typeof value === 'function' ? value.bind(client) : value;
  }
});

export function isRedisAvailable(): boolean {
  return Boolean(clientInstance?.isOpen && redisHealthy);
}

export async function connectRedis(): Promise<boolean> {
  try {
    const client = getRedisClient();
    if (!client.isOpen) {
      await client.connect();
    }
    redisHealthy = true;
    return true;
  } catch (err) {
    redisHealthy = false;
    console.warn('[Redis] Failed to connect, continuing without cache:', err instanceof Error ? err.message : String(err));
    return false;
  }
}

export async function safeCacheGet(key: string): Promise<string | null> {
  if (!isRedisAvailable()) return null;
  try {
    return await getRedisClient().get(key);
  } catch {
    return null;
  }
}

export async function safeCacheSet(key: string, value: string, ttlSeconds: number): Promise<void> {
  if (!isRedisAvailable()) return;
  try {
    await getRedisClient().setEx(key, ttlSeconds, value);
  } catch {
    // Graceful degradation
  }
}

export async function safeCacheDelPattern(pattern: string): Promise<void> {
  if (!isRedisAvailable()) return;
  try {
    const client = getRedisClient();
    const keys: string[] = [];
    for await (const key of client.scanIterator({ MATCH: pattern, COUNT: 100 })) {
      keys.push(String(key));
    }
    if (keys.length > 0) {
      await client.del(keys);
    }
  } catch {
    // Graceful degradation
  }
}
