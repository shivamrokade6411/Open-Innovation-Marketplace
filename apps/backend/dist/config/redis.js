"use strict";
/*
 * Purpose: Redis client setup for caching with safe error handling and graceful fallback.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.redisClient = void 0;
exports.getRedisClient = getRedisClient;
exports.isRedisAvailable = isRedisAvailable;
exports.connectRedis = connectRedis;
exports.safeCacheGet = safeCacheGet;
exports.safeCacheSet = safeCacheSet;
exports.safeCacheDelPattern = safeCacheDelPattern;
const redis_1 = require("redis");
let clientInstance = null;
let redisHealthy = false;
function getRedisClient() {
    if (!clientInstance) {
        clientInstance = (0, redis_1.createClient)({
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
exports.redisClient = new Proxy({}, {
    get(_target, prop) {
        const client = getRedisClient();
        const value = Reflect.get(client, prop);
        return typeof value === 'function' ? value.bind(client) : value;
    }
});
function isRedisAvailable() {
    return Boolean(clientInstance?.isOpen && redisHealthy);
}
async function connectRedis() {
    try {
        const client = getRedisClient();
        if (!client.isOpen) {
            await client.connect();
        }
        redisHealthy = true;
        return true;
    }
    catch (err) {
        redisHealthy = false;
        console.warn('[Redis] Failed to connect, continuing without cache:', err instanceof Error ? err.message : String(err));
        return false;
    }
}
async function safeCacheGet(key) {
    if (!isRedisAvailable())
        return null;
    try {
        return await getRedisClient().get(key);
    }
    catch {
        return null;
    }
}
async function safeCacheSet(key, value, ttlSeconds) {
    if (!isRedisAvailable())
        return;
    try {
        await getRedisClient().setEx(key, ttlSeconds, value);
    }
    catch {
        // Graceful degradation
    }
}
async function safeCacheDelPattern(pattern) {
    if (!isRedisAvailable())
        return;
    try {
        const client = getRedisClient();
        const keys = [];
        for await (const key of client.scanIterator({ MATCH: pattern, COUNT: 100 })) {
            keys.push(String(key));
        }
        if (keys.length > 0) {
            await client.del(keys);
        }
    }
    catch {
        // Graceful degradation
    }
}
