"use strict";
/*
 * Purpose: OpenAI client configuration with lazy initialization and availability guard.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.openai = void 0;
exports.isOpenAIConfigured = isOpenAIConfigured;
exports.getOpenAIClient = getOpenAIClient;
const openai_1 = __importDefault(require("openai"));
let cachedClient = null;
function isOpenAIConfigured() {
    const key = process.env.OPENAI_API_KEY?.trim() ?? '';
    return Boolean(key && !key.startsWith('replace-') && key.length > 10);
}
function getOpenAIClient() {
    if (!isOpenAIConfigured()) {
        return null;
    }
    if (!cachedClient) {
        cachedClient = new openai_1.default({
            apiKey: process.env.OPENAI_API_KEY.trim(),
            organization: process.env.OPENAI_ORG_ID?.trim() || undefined
        });
    }
    return cachedClient;
}
exports.openai = {
    get chat() {
        const client = getOpenAIClient();
        if (!client) {
            throw new Error('OpenAI API key is not configured');
        }
        return client.chat;
    }
};
