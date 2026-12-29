/*
 * Purpose: Blog and CMS article content controller.
 */

import type { Request, Response } from 'express';
import { BlogPost } from '../models/BlogPost.model';
import { AppError, forbidden, notFound, validationError } from '../middleware/errorHandler.middleware';
import { isHttpUrl, parsePagination } from '../utils/security.utils';

export async function getBlogPosts(req: Request, res: Response): Promise<void> {
  const { category, tag } = req.query;
  const { page, limit, skip } = parsePagination(req.query.page, req.query.limit, 10, 50);

  const filter: Record<string, unknown> = {};
  if (category) filter.category = String(category).trim().slice(0, 60);
  if (tag) filter.tags = String(tag).trim().slice(0, 40);

  const [posts, total] = await Promise.all([
    BlogPost.find(filter).sort({ publishedAt: -1 }).skip(skip).limit(limit).lean(),
    BlogPost.countDocuments(filter)
  ]);

  res.status(200).json({
    success: true,
    data: posts,
    meta: { total, page, limit, pages: Math.ceil(total / limit), hasMore: skip + posts.length < total }
  });
}

export async function getBlogPostBySlug(req: Request, res: Response): Promise<void> {
  const { slug } = req.params;
  const post = await BlogPost.findOne({ slug }).lean();
  if (!post) throw notFound('Blog article not found');
  res.status(200).json({ success: true, data: post });
}

export async function createBlogPost(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'admin') {
    throw forbidden('Only platform administrators can publish blog posts');
  }

  const { title, slug, excerpt, content, coverImage, author, category, tags } = req.body ?? {};
  if (!title || !slug || !excerpt || !content || !author || !category) {
    throw validationError('Missing required article fields: title, slug, excerpt, content, author, category');
  }
  const normalizedSlug = String(slug).toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
  if (!normalizedSlug) {
    throw validationError('Invalid slug');
  }
  if (coverImage && !isHttpUrl(String(coverImage))) {
    throw validationError('Cover image must be a valid http(s) URL');
  }

  const existing = await BlogPost.findOne({ slug: normalizedSlug }).lean();
  if (existing) {
    throw new AppError('Slug has already been claimed by another post', 409, 'DUPLICATE_SLUG');
  }

  const post = await BlogPost.create({
    title: String(title).trim().slice(0, 200),
    slug: normalizedSlug,
    excerpt: String(excerpt).trim().slice(0, 600),
    content: String(content),
    coverImage: coverImage ? String(coverImage).trim() : '',
    author: String(author).trim().slice(0, 120),
    category: String(category).trim().slice(0, 60),
    tags: Array.isArray(tags) ? tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 15) : [],
    publishedAt: new Date()
  });

  res.status(201).json({ success: true, data: post });
}
