'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Calendar, Clock, Loader2 } from 'lucide-react';
import { api } from '../../../../services/api';

interface PostDetails {
  title: string;
  publishedAt?: string;
  readTime?: string;
  category: string;
  content: string;
  tags?: string[];
}

export default function BlogPostPage(): JSX.Element {
  const params = useParams() as { slug: string };

  const { data: post, isLoading, isError } = useQuery<PostDetails>({
    queryKey: ['blog-post', params.slug],
    queryFn: async () => {
      const res = await api.get(`/api/blog/${encodeURIComponent(params.slug)}`);
      return res.data.data;
    },
    retry: false
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
        <p className="mt-4 text-sm text-slate-500">Loading article...</p>
      </div>
    );
  }

  if (isError || !post) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center space-y-4 px-4 py-24 text-center">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Article Not Found</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          The blog post you requested does not exist or has not been published yet.
        </p>
        <Link href="/blog" className="font-semibold text-indigo-500 hover:underline">
          Back to Blog
        </Link>
      </div>
    );
  }

  const paragraphs = typeof post.content === 'string' ? post.content.split('\n\n') : [];

  return (
    <main className="mx-auto max-w-4xl px-6 py-16 md:px-8">
      <Link
        href="/blog"
        className="mb-10 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-indigo-500"
      >
        <ArrowLeft className="h-4 w-4" /> Back to blog
      </Link>

      <article className="space-y-6">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="rounded-md border border-indigo-500/20 bg-indigo-500/10 px-2.5 py-1 font-semibold uppercase tracking-wider text-indigo-500">
            {post.category || 'Article'}
          </span>
          {post.readTime && (
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Clock className="h-3.5 w-3.5" /> {post.readTime}
            </span>
          )}
          {post.publishedAt && (
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Calendar className="h-3.5 w-3.5" /> {new Date(post.publishedAt).toLocaleDateString()}
            </span>
          )}
        </div>

        <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl">
          {post.title}
        </h1>

        <div className="space-y-5 text-base leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
          {paragraphs.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>

        {Array.isArray(post.tags) && post.tags.length > 0 && (
          <div className="mt-10 flex flex-wrap gap-2 border-t border-slate-200 dark:border-white/10 pt-6">
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/5 px-3 py-1 text-xs text-slate-600 dark:text-slate-300"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </article>
    </main>
  );
}
