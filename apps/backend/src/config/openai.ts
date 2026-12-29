/*
 * Purpose: OpenAI client configuration with lazy initialization and availability guard.
 */

import OpenAI from 'openai';

let cachedClient: OpenAI | null = null;

export function isOpenAIConfigured(): boolean {
  const key = process.env.OPENAI_API_KEY?.trim() ?? '';
  return Boolean(key && !key.startsWith('replace-') && key.length > 10);
}

export function getOpenAIClient(): OpenAI | null {
  if (!isOpenAIConfigured()) {
    return null;
  }
  if (!cachedClient) {
    cachedClient = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY!.trim(),
      organization: process.env.OPENAI_ORG_ID?.trim() || undefined
    });
  }
  return cachedClient;
}

export const openai = {
  get chat() {
    const client = getOpenAIClient();
    if (!client) {
      throw new Error('OpenAI API key is not configured');
    }
    return client.chat;
  }
};
