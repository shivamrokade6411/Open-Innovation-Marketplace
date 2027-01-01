/*
 * Purpose: Social links component displaying user's public social profiles.
 * Author: GitHub Copilot
 * Date: 2026-08-17
 */

import type { User } from '@prisma/client';
import { Globe, ExternalLink } from 'lucide-react';

const GithubIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
  </svg>
);

const LinkedinIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9v8.37H9.2V10.9H6.46M7.83 6.25a1.62 1.62 0 0 0-1.63 1.63c0 .9.73 1.63 1.63 1.63.9 0 1.63-.73 1.63-1.63 0-.9-.73-1.63-1.63-1.63z" />
  </svg>
);

const TwitterIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    {...props}
  >
    <path d="M23 3a10.9 10.9 0 01-3.14 1.53 4.48 4.48 0 00-7.86 3v1A10.66 10.66 0 013 4s-4 9 5 13a11.64 11.64 0 01-7 2s9 5 20 5a9.5 9.5 0 00-9-5.5c4.75 2.25 7-7 7-7z" />
  </svg>
);

interface SocialLinksProps {
  user: Pick<User, 'githubUrl' | 'linkedinUrl' | 'twitterUrl' | 'portfolioUrl'>;
}

const socialLinks = [
  {
    key: 'github',
    label: 'GitHub',
    getUrl: (user: SocialLinksProps['user']) => user.githubUrl,
    icon: GithubIcon,
  },
  {
    key: 'linkedin',
    label: 'LinkedIn',
    getUrl: (user: SocialLinksProps['user']) => user.linkedinUrl,
    icon: LinkedinIcon,
  },
  {
    key: 'twitter',
    label: 'Twitter/X',
    getUrl: (user: SocialLinksProps['user']) => user.twitterUrl,
    icon: TwitterIcon,
  },
  {
    key: 'portfolio',
    label: 'Portfolio',
    getUrl: (user: SocialLinksProps['user']) => user.portfolioUrl,
    icon: Globe,
  },
];

export function SocialLinks({ user }: SocialLinksProps) {
  const availableLinks = socialLinks.filter((link) => link.getUrl(user));

  if (availableLinks.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-slate-900/50 p-8 backdrop-blur-sm">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Social Links</h3>
        <p className="text-sm text-slate-400 italic">No social links added yet.</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-slate-900/50 p-8 backdrop-blur-sm">
      <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Social Links</h3>
      <div className="space-y-3">
        {availableLinks.map((link) => {
          const url = link.getUrl(user);
          if (!url) return null;

          const Icon = link.icon;

          return (
            <a
              key={link.key}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between p-3 rounded-lg bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-white/10 hover:border-purple-500/50 hover:bg-slate-800/80 transition-all group"
            >
              <div className="flex items-center gap-3">
                <Icon className="h-5 w-5 text-purple-400 group-hover:text-purple-300 transition-colors" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-300 group-hover:text-white transition-colors">
                  {link.label}
                </span>
              </div>
              <ExternalLink className="h-4 w-4 text-slate-500 group-hover:text-purple-400 transition-colors" />
            </a>
          );
        })}
      </div>
    </div>
  );
}
