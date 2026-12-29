/*
 * Purpose: Routing definitions for Blog and CMS actions.
 */

import { Router } from 'express';
import { authenticateJWT } from '../middleware/auth.middleware';
import { adminOnly } from '../middleware/role.middleware';
import { getBlogPosts, getBlogPostBySlug, createBlogPost } from '../controllers/blog.controller';

const router = Router();

router.get('/', getBlogPosts);
router.get('/:slug', getBlogPostBySlug);
router.post('/', authenticateJWT, adminOnly, createBlogPost);

export default router;
