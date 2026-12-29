/*
 * Purpose: Shared constants for the Open Innovation Marketplace monorepo.
 */

export const ROLES = ['admin', 'company', 'innovator'] as const;
export const CHALLENGE_STATUSES = ['draft', 'active', 'review', 'completed', 'cancelled'] as const;
export const SUBMISSION_STATUSES = ['submitted', 'underReview', 'shortlisted', 'winner', 'rejected'] as const;
export const NOTIFICATION_PRIORITIES = ['low', 'medium', 'high'] as const;
export const PARTICIPATION_TYPES = ['individual', 'team', 'both'] as const;

export const TECHNICAL_CATEGORIES = [
  { value: 'fullstack', label: 'Full-Stack Development' },
  { value: 'ai-ml', label: 'Artificial Intelligence / Machine Learning' },
  { value: 'cybersecurity', label: 'Cybersecurity' },
  { value: 'data-science', label: 'Data Science' },
  { value: 'cloud-devops', label: 'Cloud / DevOps' },
  { value: 'mobile', label: 'Mobile Development' },
  { value: 'iot-embedded', label: 'IoT / Embedded Systems' },
  { value: 'other', label: 'Other' }
] as const;

export const DEFAULT_EVALUATION_RUBRIC = [
  { key: 'problemUnderstanding', name: 'Problem Understanding', weight: 20 },
  { key: 'technicalImplementation', name: 'Technical Implementation', weight: 25 },
  { key: 'innovation', name: 'Innovation', weight: 20 },
  { key: 'usabilityAndTesting', name: 'Usability and Testing', weight: 15 },
  { key: 'documentationAndDemo', name: 'Documentation and Demo', weight: 20 }
] as const;

export const DEFAULT_PAGE_SIZE = 12;
export const CHALLENGE_CACHE_TTL_SECONDS = 300;
export const LEADERBOARD_CACHE_TTL_SECONDS = 60;
export const PROFILE_CACHE_TTL_SECONDS = 600;
