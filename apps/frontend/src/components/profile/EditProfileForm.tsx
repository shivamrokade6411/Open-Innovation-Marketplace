'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Loader2, Plus, X } from 'lucide-react';
import { api } from '../../services/api';
import { updateUser } from '../../store/authSlice';
import { useAppDispatch } from '../../lib/useAppDispatch';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

const optionalUrl = z.string().trim().url('Please enter a valid URL').optional().or(z.literal(''));

const editProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  bio: z.string().trim().max(2000, 'Bio must be at most 2000 characters').optional().default(''),
  location: z.string().trim().max(120).optional().default(''),
  college: z.string().trim().max(200).optional().default(''),
  degree: z.string().trim().max(120).optional().default(''),
  branch: z.string().trim().max(120).optional().default(''),
  graduationYear: z
    .union([z.coerce.number().int().min(1990).max(2035), z.literal('')])
    .optional()
    .default(''),
  avatar: optionalUrl.default(''),
  skills: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  githubUrl: optionalUrl,
  linkedinUrl: optionalUrl,
  portfolioUrl: optionalUrl,
  companyName: z.string().trim().max(160).optional(),
  industry: z.string().trim().max(80).optional()
});

export type EditProfileFormData = z.infer<typeof editProfileSchema>;

interface EditProfileFormProps {
  user: {
    id: string;
    name: string;
    email: string;
    role?: string;
    avatar?: string | null;
    bio?: string | null;
    location?: string | null;
    college?: string | null;
    degree?: string | null;
    branch?: string | null;
    graduationYear?: number | null;
    skills?: string[];
    githubUrl?: string | null;
    linkedinUrl?: string | null;
    portfolioUrl?: string | null;
    companyName?: string | null;
    industry?: string | null;
  };
}

export function EditProfileForm({ user }: EditProfileFormProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [isLoading, setIsLoading] = useState(false);
  const [newSkill, setNewSkill] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors }
  } = useForm<EditProfileFormData>({
    resolver: zodResolver(editProfileSchema) as any,
    defaultValues: {
      name: user.name ?? '',
      bio: user.bio ?? '',
      location: user.location ?? '',
      college: user.college ?? '',
      degree: user.degree ?? '',
      branch: user.branch ?? '',
      graduationYear: user.graduationYear ?? '',
      avatar: user.avatar ?? '',
      skills: user.skills ?? [],
      githubUrl: user.githubUrl ?? '',
      linkedinUrl: user.linkedinUrl ?? '',
      portfolioUrl: user.portfolioUrl ?? '',
      companyName: user.companyName ?? '',
      industry: user.industry ?? ''
    }
  });

  const skills = watch('skills') ?? [];

  const handleAddSkill = () => {
    const trimmed = newSkill.trim();
    if (!trimmed || skills.length >= 30) return;
    if (skills.includes(trimmed)) {
      toast.error('This skill is already added');
      return;
    }
    setValue('skills', [...skills, trimmed]);
    setNewSkill('');
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setValue('skills', skills.filter((s) => s !== skillToRemove));
  };

  const onSubmit = async (data: EditProfileFormData) => {
    setIsLoading(true);
    try {
      const res = await api.put('/api/auth/profile', {
        name: data.name,
        bio: data.bio,
        location: data.location,
        avatar: data.avatar,
        skills: data.skills,
        github: data.githubUrl,
        linkedin: data.linkedinUrl,
        portfolioUrl: data.portfolioUrl,
        ...(user.role === 'company'
          ? { companyName: data.companyName, industry: data.industry }
          : {
              college: data.college,
              degree: data.degree,
              branch: data.branch,
              graduationYear: data.graduationYear === '' ? undefined : Number(data.graduationYear)
            })
      });
      if (res.data?.data) {
        dispatch(updateUser(res.data.data));
      }
      toast.success('Profile updated successfully!');
      router.push(`/profile/${user.id}`);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to update profile');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="space-y-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 p-6 backdrop-blur-sm">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Basic Information</h2>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Full Name</label>
          <Input {...register('name')} placeholder="Your full name" />
          {errors.name && <p className="text-xs text-red-500">{errors.name.message}</p>}
        </div>

        {user.role === 'company' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Company Name</label>
              <Input {...register('companyName')} placeholder="Organization name" />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Industry</label>
              <Input {...register('industry')} placeholder="FinTech, AI, CleanTech..." />
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Bio / Description</label>
          <textarea
            {...register('bio')}
            rows={4}
            placeholder="Tell the community about your experience..."
            className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800/60 px-4 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500"
          />
          {errors.bio && <p className="text-xs text-red-500">{errors.bio.message}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Location</label>
            <Input {...register('location')} placeholder="City, Country" />
          </div>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Avatar URL</label>
            <Input {...register('avatar')} placeholder="https://example.com/avatar.png" />
            {errors.avatar && <p className="text-xs text-red-500">{errors.avatar.message}</p>}
          </div>
        </div>
      </div>

      {user.role !== 'company' && (
        <div className="space-y-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 p-6 backdrop-blur-sm">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Academic Details</h2>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">College / University</label>
            <Input {...register('college')} placeholder="Your college or university (any college in India welcome)" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Degree</label>
              <Input {...register('degree')} placeholder="B.Tech, BCA, M.Tech..." />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Branch</label>
              <Input {...register('branch')} placeholder="CSE, IT, ECE..." />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Graduation Year</label>
              <Input {...register('graduationYear')} type="number" min={1990} max={2035} placeholder="2027" />
              {errors.graduationYear && <p className="text-xs text-red-500">{errors.graduationYear.message}</p>}
            </div>
          </div>
        </div>
      )}

      {user.role !== 'company' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 p-6 backdrop-blur-sm">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Skills</h2>
          <div className="flex gap-2">
            <Input
              value={newSkill}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewSkill(e.target.value)}
              onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSkill();
                }
              }}
              placeholder="Add a skill (e.g. TypeScript, Next.js, Python)..."
              className="flex-1"
            />
            <Button type="button" onClick={handleAddSkill} disabled={!newSkill.trim()}>
              <Plus className="h-4 w-4" /> Add
            </Button>
          </div>
          {skills.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300"
                >
                  {skill}
                  <button type="button" onClick={() => handleRemoveSkill(skill)} className="hover:text-red-400">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="space-y-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 p-6 backdrop-blur-sm">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Links</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">GitHub URL</label>
            <Input {...register('githubUrl')} placeholder="https://github.com/username" type="url" />
            {errors.githubUrl && <p className="text-xs text-red-500">{errors.githubUrl.message}</p>}
          </div>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">LinkedIn URL</label>
            <Input {...register('linkedinUrl')} placeholder="https://linkedin.com/in/username" type="url" />
            {errors.linkedinUrl && <p className="text-xs text-red-500">{errors.linkedinUrl.message}</p>}
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            {user.role === 'company' ? 'Company Website' : 'Portfolio URL'}
          </label>
          <Input {...register('portfolioUrl')} placeholder="https://example.com" type="url" />
          {errors.portfolioUrl && <p className="text-xs text-red-500">{errors.portfolioUrl.message}</p>}
        </div>
      </div>

      <div className="flex justify-end gap-3">
        <Button type="button" variant="secondary" onClick={() => router.back()} disabled={isLoading}>
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading} loading={isLoading}>
          {isLoading ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </form>
  );
}
