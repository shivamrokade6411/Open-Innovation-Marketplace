"use strict";
/*
 * Purpose: Shared constants for the Open Innovation Marketplace monorepo.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.PROFILE_CACHE_TTL_SECONDS = exports.LEADERBOARD_CACHE_TTL_SECONDS = exports.CHALLENGE_CACHE_TTL_SECONDS = exports.DEFAULT_PAGE_SIZE = exports.DEFAULT_EVALUATION_RUBRIC = exports.TECHNICAL_CATEGORIES = exports.PARTICIPATION_TYPES = exports.NOTIFICATION_PRIORITIES = exports.SUBMISSION_STATUSES = exports.CHALLENGE_STATUSES = exports.ROLES = void 0;
exports.ROLES = ['admin', 'company', 'innovator'];
exports.CHALLENGE_STATUSES = ['draft', 'active', 'review', 'completed', 'cancelled'];
exports.SUBMISSION_STATUSES = ['submitted', 'underReview', 'shortlisted', 'winner', 'rejected'];
exports.NOTIFICATION_PRIORITIES = ['low', 'medium', 'high'];
exports.PARTICIPATION_TYPES = ['individual', 'team', 'both'];
exports.TECHNICAL_CATEGORIES = [
    { value: 'fullstack', label: 'Full-Stack Development' },
    { value: 'ai-ml', label: 'Artificial Intelligence / Machine Learning' },
    { value: 'cybersecurity', label: 'Cybersecurity' },
    { value: 'data-science', label: 'Data Science' },
    { value: 'cloud-devops', label: 'Cloud / DevOps' },
    { value: 'mobile', label: 'Mobile Development' },
    { value: 'iot-embedded', label: 'IoT / Embedded Systems' },
    { value: 'other', label: 'Other' }
];
exports.DEFAULT_EVALUATION_RUBRIC = [
    { key: 'problemUnderstanding', name: 'Problem Understanding', weight: 20 },
    { key: 'technicalImplementation', name: 'Technical Implementation', weight: 25 },
    { key: 'innovation', name: 'Innovation', weight: 20 },
    { key: 'usabilityAndTesting', name: 'Usability and Testing', weight: 15 },
    { key: 'documentationAndDemo', name: 'Documentation and Demo', weight: 20 }
];
exports.DEFAULT_PAGE_SIZE = 12;
exports.CHALLENGE_CACHE_TTL_SECONDS = 300;
exports.LEADERBOARD_CACHE_TTL_SECONDS = 60;
exports.PROFILE_CACHE_TTL_SECONDS = 600;
