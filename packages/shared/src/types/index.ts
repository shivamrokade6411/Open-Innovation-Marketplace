/*
 * Purpose: Shared TypeScript contracts for the Open Innovation Marketplace monorepo.
 * Author: Copilot
 * Date: 2026-06-28
 */

export type UserRole = 'admin' | 'company' | 'innovator';
export type ChallengeDifficulty = 'easy' | 'medium' | 'hard' | 'expert';
export type ChallengeStatus = 'draft' | 'active' | 'review' | 'completed' | 'cancelled';
export type SubmissionStatus = 'submitted' | 'underReview' | 'shortlisted' | 'winner' | 'rejected';
export type NotificationType = 'challenge' | 'submission' | 'message' | 'payment' | 'system' | 'achievement';
export type Priority = 'low' | 'medium' | 'high';
export type MessageType = 'text' | 'file' | 'image' | 'system';
export type TeamStatus = 'draft' | 'active' | 'locked' | 'disbanded';
export type CertificateType = 'winner' | 'participant' | 'finalist';
export type PaymentType = 'subscription' | 'prize' | 'withdrawal';
export type PaymentStatus = 'pending' | 'success' | 'failed' | 'refunded' | 'funded' | 'held' | 'released';
export type PaymentGateway = 'razorpay' | 'stripe';
export type CompanyVerificationStatus = 'pending' | 'verified' | 'rejected';
export type CompanySize = 'startup' | 'small' | 'medium' | 'large' | 'enterprise';
export type ChallengeCategory = 'ai' | 'web' | 'mobile' | 'blockchain' | 'cloud' | 'iot' | 'design' | 'other';

export interface IAPIResponse<T> {
  success: boolean;
  data: T;
  message: string;
  meta?: Record<string, unknown>;
}

export interface IPaginatedResponse<T> {
  success: boolean;
  data: T[];
  message: string;
  meta: {
    page?: number;
    limit?: number;
    total?: number;
    hasMore?: boolean;
    nextCursor?: string | null;
  };
}

export interface IJWTPayload {
  userId: string;
  role: UserRole;
  email: string;
  sid?: string;
  tokenVersion?: number;
  type?: 'access' | 'refresh' | 'reset' | 'verify';
}

export type LoginEventType =
  | 'login_success'
  | 'login_failed'
  | 'logout'
  | 'session_expired'
  | 'session_revoked'
  | 'suspicious_login';

export type LoginResult = 'success' | 'failure' | 'revoked' | 'expired' | 'alert';
export type SecuritySeverity = 'info' | 'warning' | 'critical';
export type SessionStatus = 'active' | 'logged_out' | 'expired' | 'revoked';
export type DeviceType = 'desktop' | 'mobile' | 'tablet' | 'unknown';

export interface ILoginActivity {
  _id: string;
  userId?: string | null;
  sessionId?: string | null;
  name: string;
  email: string;
  role: UserRole | 'unknown';
  eventType: LoginEventType;
  result: LoginResult;
  failureReason?: string;
  browser: string;
  os: string;
  deviceType: DeviceType;
  ipMasked: string;
  severity: SecuritySeverity;
  suspiciousReasons: string[];
  occurredAt: Date | string;
  logoutAt?: Date | string | null;
  sessionStatus?: SessionStatus | null;
}

export interface IUserSession {
  _id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  role: UserRole;
  browser: string;
  os: string;
  deviceType: DeviceType;
  ipMasked: string;
  status: SessionStatus;
  startedAt: Date | string;
  lastActivityAt: Date | string;
  expiresAt: Date | string;
  endedAt?: Date | string | null;
  revokedBy?: string | null;
  revokeReason?: string;
}

export interface IAdminAuditLog {
  _id: string;
  adminId: string;
  adminEmail: string;
  action:
    | 'view_security_overview'
    | 'view_login_activity'
    | 'view_sessions'
    | 'revoke_session'
    | 'revoke_all_user_sessions';
  targetType: 'session' | 'user' | 'security_logs';
  targetId?: string | null;
  metadata: Record<string, unknown>;
  occurredAt: Date | string;
}

export interface ISecurityOverview {
  totalRegisteredAccounts: number;
  successfulLoginsToday: number;
  activeSessions: number;
  failedLoginAttemptsToday: number;
  failedLoginAttemptsTotal: number;
  suspiciousEventsToday: number;
  suspiciousEventsTotal: number;
  retentionDays: number;
}

export interface IAuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface IUser {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  avatar?: string;
  innovationScore: number;
  isVerified: boolean;
  isActive: boolean;
  verificationToken?: string;
  refreshTokens: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface IInnovatorProfile {
  _id: string;
  userId: string;
  bio?: string;
  location?: string;
  college?: string;
  degree?: string;
  branch?: string;
  graduationYear?: number;
  skills: string[];
  portfolioLinks: string[];
  totalWins: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICompany {
  _id: string;
  userId: string;
  companyName: string;
  slug?: string;
  logo?: string;
  description?: string;
  industry?: string;
  website?: string;
  size?: CompanySize;
  location?: string;
  verificationStatus: CompanyVerificationStatus;
  totalChallenges: number;
  totalHires: number;
  rating: number;
  subscriptionPlan?: string;
  subscriptionExpiry?: Date;
  socialLinks: Record<string, string>;
  createdAt: Date;
  updatedAt: Date;
}

export interface IChallengePrizes {
  first?: number;
  second?: number;
  third?: number;
  total?: number;
}

export interface IChallenge {
  _id: string;
  slug: string;
  companyId: string;
  company?: ICompany;
  submissionsCount?: number;
  title: string;
  description: string;
  problemStatement: string;
  techStack: string[];
  category: ChallengeCategory;
  difficulty: ChallengeDifficulty;
  prizes: IChallengePrizes;
  deadline: Date;
  startDate: Date;
  status: ChallengeStatus;
  tags: string[];
  requirements: string[];
  maxParticipants: number;
  currentParticipants: number;
  views: number;
  isRemote: boolean;
  attachments: string[];
  maxTeamSize?: number;
  industry?: string;
  expectedSolution?: string;
  expectedOutcome?: string;
  eligibility?: string;
  participationType?: 'individual' | 'team' | 'both';
  evaluationCriteria?: Array<{ name: string; weight: number; description?: string }>;
  assignedReviewers?: string[];
  aiSummary?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ISubmissionAIFeedback {
  summary: string;
  problemUnderstanding?: string;
  technicalImplementation?: string;
  codeQuality: number;
  innovation: number;
  plagiarismScore: number;
  strengths?: string[];
  weaknesses?: string[];
  suggestions?: string[];
  isAdvisory?: boolean;
}

export interface ISubmission {
  _id: string;
  challengeId: string;
  userId: string;
  title: string;
  description: string;
  problemUnderstanding?: string;
  proposedSolution?: string;
  solutionUrl?: string;
  githubUrl?: string;
  videoUrl?: string;
  pdfUrl?: string;
  sandboxUrl?: string;
  files: string[];
  techStack: string[];
  status: SubmissionStatus;
  score: number;
  aiScore: number;
  aiFeedback: ISubmissionAIFeedback;
  reviewNotes?: string;
  rank?: number;
  certificateId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IMessage {
  _id: string;
  conversationId: string;
  senderId: string;
  receiverId: string;
  content: string;
  type: MessageType;
  fileUrl?: string;
  fileName?: string;
  isRead: boolean;
  isDeleted: boolean;
  createdAt: Date;
}

export interface IConversation {
  _id: string;
  participants: string[];
  lastMessage?: string;
  lastActivity: Date;
  unreadCounts: Record<string, number>;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface INotification {
  _id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, unknown>;
  isRead: boolean;
  priority: Priority;
  createdAt: Date;
}

export interface ITeamMember {
  userId: string;
  role: string;
  joinedAt: Date;
}

export interface ITeam {
  _id: string;
  name: string;
  challengeId: string;
  leaderId: string;
  members: ITeamMember[];
  inviteCode: string;
  maxMembers: number;
  status: TeamStatus;
  logo?: string;
  submissionId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICertificate {
  _id: string;
  userId: string;
  challengeId: string;
  submissionId: string;
  certificateNumber: string;
  hash?: string;
  type: CertificateType;
  issueDate: Date;
  qrCode: string;
  verificationUrl: string;
  rewardAmount?: number;
  rewardCurrency?: string;
  payoutStatus?: 'pending' | 'processing' | 'completed' | 'failed';
  txRef?: string | null;
  metadata: Record<string, unknown>;
  isRevoked: boolean;
  createdAt: Date;
  updatedAt?: Date;
}

export interface IPayment {
  _id: string;
  userId: string;
  type: PaymentType;
  amount: number;
  currency: string;
  status: PaymentStatus;
  gateway: PaymentGateway;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  gatewaySignature?: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export interface IChallengeFilters {
  category?: ChallengeCategory;
  difficulty?: ChallengeDifficulty;
  status?: ChallengeStatus;
  prizeMin?: number;
  prizeMax?: number;
  deadlineBefore?: string;
  techStack?: string[];
  remoteOnly?: boolean;
  search?: string;
  sortBy?: 'newest' | 'prize' | 'deadline' | 'popularity';
}

export interface ILeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  avatar?: string;
  innovationScore: number;
  wins: number;
  submissions: number;
  category?: string;
}

export interface IAnalyticsDashboard {
  totalUsers: number;
  totalCompanies: number;
  totalChallenges: number;
  totalSubmissions: number;
  revenue: number;
  growthRate: number;
}

export interface IChallengeAnalytics {
  challengeId: string;
  submissionTrend: Array<{ date: string; count: number }>;
  scoreDistribution: Array<{ bucket: string; count: number }>;
  participantDemographics: Record<string, number>;
}

export interface ISubmissionJobResult {
  jobId: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  result?: Record<string, unknown>;
}
