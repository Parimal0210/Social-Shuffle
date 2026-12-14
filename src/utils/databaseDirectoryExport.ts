import * as XLSX from 'xlsx';

export interface DatabaseTableEntry {
  order: number;
  tableName: string;
  purpose: string;
  javaEntity: string;
  javaRepository: string;
  backendUsage: string;
  frontendUsage: string;
}

export const DATABASE_TABLE_DIRECTORY: DatabaseTableEntry[] = [
  {
    order: 1,
    tableName: 'admins',
    purpose: 'Stores organizer and co-founder admin accounts, roles, designations, and active status.',
    javaEntity: 'AdminAccount',
    javaRepository: 'AdminRepository',
    backendUsage: 'AdminController, AuthController, DatabaseInitializationService',
    frontendUsage: 'Admin verification (/admins, /admins/check), admin login routing, organizer profile resolution.'
  },
  {
    order: 2,
    tableName: 'users',
    purpose: 'Core authenticated user accounts (admin & participant roles, linked participant_id).',
    javaEntity: 'User',
    javaRepository: 'UserRepository',
    backendUsage: 'AuthController, ParticipantController, RegistrationController, CommunityController, AuditAndNotificationController',
    frontendUsage: 'Login, signup, session restore (/auth/me), RBAC ownership enforcement.'
  },
  {
    order: 3,
    tableName: 'user_credentials',
    purpose: 'Unified credential vault storing PBKDF2-SHA512 password hashes, auth provider (local/google/walk-in), failed login lockouts, and login timestamps.',
    javaEntity: 'UserCredential',
    javaRepository: 'UserCredentialRepository',
    backendUsage: 'AuthController, ParticipantController, RegistrationController, SystemHealthController, DatabaseInitializationService',
    frontendUsage: 'Email/phone password authentication (/auth/login, /auth/register, /auth/google/*) and lockout protection.'
  },
  {
    order: 4,
    tableName: 'participants',
    purpose: 'Full Shuffler community member profiles, area, bio, avatar, attended event totals, registrations count, games played, conquered games log, and venues visited.',
    javaEntity: 'Participant',
    javaRepository: 'ParticipantRepository',
    backendUsage: 'ParticipantController, AuthController, RegistrationController, NotificationController, SystemHealthController',
    frontendUsage: 'Registration signup, Participant Profile, Admin Participant CRUD, duplicate merge, Personal Board Gaming Passport.'
  },
  {
    order: 5,
    tableName: 'otp_verifications',
    purpose: 'Stores 6-digit registration OTP codes, expiration timestamps, verification attempts, and verified status.',
    javaEntity: 'OtpVerification',
    javaRepository: 'OtpVerificationRepository',
    backendUsage: 'AuthController',
    frontendUsage: 'Email verification flow before completing registration (/auth/otp/send, /auth/otp/verify, /auth/otp/status).'
  },
  {
    order: 6,
    tableName: 'google_users',
    purpose: 'Stores Google OAuth linked account profiles (google_id, participant_id, user_json).',
    javaEntity: 'GoogleUser',
    javaRepository: 'GoogleUserRepository',
    backendUsage: 'AuthController, ParticipantController',
    frontendUsage: 'Continue with Google login/signup and device account picker (/auth/google/*).'
  },
  {
    order: 7,
    tableName: 'events',
    purpose: 'Meetup events, schedule, venue, capacity, ticket price, planned games, status, cover image, and live registered_count / checked_in_count.',
    javaEntity: 'ShuffleEvent',
    javaRepository: 'ShuffleEventRepository',
    backendUsage: 'EventController, RegistrationController, PaymentController, CommunityController, NotificationController, SystemHealthController',
    frontendUsage: 'Public Events listing, Event Details & RSVP, Admin Event CRUD, event duplication, capacity tracking.'
  },
  {
    order: 8,
    tableName: 'venues',
    purpose: 'Pune board game cafes and meetup hubs (address, neighborhood area, capacity, Google Maps link, active status).',
    javaEntity: 'Venue',
    javaRepository: 'VenueRepository',
    backendUsage: 'VenueController, SystemHealthController, DatabaseInitializationService',
    frontendUsage: 'Venue selection in Admin Event Builder and cafe directory views (/venues).'
  },
  {
    order: 9,
    tableName: 'games',
    purpose: 'Board game catalog (category, difficulty, player count, duration, active/available flags, play counts, location).',
    javaEntity: 'Game',
    javaRepository: 'GameRepository',
    backendUsage: 'GameController, RegistrationController, ParticipantController, CommunityController, SystemHealthController',
    frontendUsage: 'Game Library explorer, Admin Game CRUD, event planned games, tracking games played per registration & passport.'
  },
  {
    order: 10,
    tableName: 'registrations',
    purpose: 'Event RSVPs & walk-in tickets, guest lists, PAX counts, payment/attendance status, Razorpay IDs, QR tokens, email tracking, and games played.',
    javaEntity: 'Registration',
    javaRepository: 'RegistrationRepository',
    backendUsage: 'RegistrationController, PaymentController, NotificationController, ParticipantController, CommunityController, SystemHealthController',
    frontendUsage: 'Event Checkout, My Passes / Digital QR Pass, Admin Check-In / QR Scanner, Walk-In Desk, Bulk Import, Revenue reports.'
  },
  {
    order: 11,
    tableName: 'participant_conquered_games',
    purpose: 'Normalized Personal Board Gaming Passport game log entries linked to participants and Social Shuffle library IDs.',
    javaEntity: 'ParticipantConqueredGame',
    javaRepository: 'ParticipantConqueredGameRepository',
    backendUsage: 'ParticipantController',
    frontendUsage: 'Personal Board Gaming Passport conquered games tracker (/participants/{id}/passport).'
  },
  {
    order: 12,
    tableName: 'board_game_catalog',
    purpose: 'Daily-synced ranked board game auto-suggestion catalog and cached game specifications.',
    javaEntity: 'BoardGameCatalogItem',
    javaRepository: 'BoardGameCatalogRepository',
    backendUsage: 'BoardGameCatalogService, CatalogController',
    frontendUsage: 'Instant game auto-suggestion and automatic genre/player/time lookup in Add Conquered Board Game modal (/catalog/boardgames).'
  },
  {
    order: 13,
    tableName: 'event_feedback',
    purpose: 'Post-event attendee ratings (overall, venue, game, host), suggestions, and anonymous flag.',
    javaEntity: 'EventFeedback',
    javaRepository: 'EventFeedbackRepository',
    backendUsage: 'CommunityController, SystemHealthController, EmailNotificationService',
    frontendUsage: 'Post-Meetup Feedback form (/community/feedback), Admin Feedback analytics, async admin email alerts.'
  },
  {
    order: 14,
    tableName: 'safety_reports',
    purpose: 'Confidential community safety and venue/conduct incident reports with resolution notes and status workflow.',
    javaEntity: 'SafetyReport',
    javaRepository: 'SafetyReportRepository',
    backendUsage: 'CommunityController, SystemHealthController, EmailNotificationService',
    frontendUsage: 'Safety Report submission (/community/reports), Admin Moderation Queue (/status), async safety email alerts.'
  },
  {
    order: 15,
    tableName: 'volunteer_applications',
    purpose: 'Volunteer / Table Host applications (experience, skills, availability, responsibilities, approval status).',
    javaEntity: 'VolunteerApplication',
    javaRepository: 'VolunteerApplicationRepository',
    backendUsage: 'CommunityController, SystemHealthController, EmailNotificationService',
    frontendUsage: 'Volunteer Sign-Up form (/community/volunteers), Admin Volunteer review panel, applicant/admin confirmation emails.'
  },
  {
    order: 16,
    tableName: 'audit_logs',
    purpose: 'Immutable log of administrative actions (broadcasts, security initialization, event/participant actions).',
    javaEntity: 'AuditLog',
    javaRepository: 'AuditLogRepository',
    backendUsage: 'AuditAndNotificationController, NotificationController',
    frontendUsage: 'Admin Audit Trail viewer (/audit-logs).'
  },
  {
    order: 17,
    tableName: 'notifications',
    purpose: 'In-app and outbound email/WhatsApp dispatch records (delivery_status, is_read, event_id, recipient_email).',
    javaEntity: 'NotificationItem',
    javaRepository: 'NotificationItemRepository',
    backendUsage: 'AuditAndNotificationController, NotificationController',
    frontendUsage: 'Navbar Notification Bell (/notifications, mark-read), Event Broadcast logs, Registration Pass confirmation history.'
  },
  {
    order: 18,
    tableName: 'community_stats',
    purpose: 'Homepage CMS headlines/metrics (payload_json, active_areas) paired with live database totals.',
    javaEntity: 'CommunityStats',
    javaRepository: 'CommunityStatsRepository',
    backendUsage: 'CommunityController',
    frontendUsage: 'Landing Page Hero/Community Stats display and Admin Community Stats CMS editor (/community/stats).'
  },
  {
    order: 19,
    tableName: 'app_configs',
    purpose: 'Persisted backend configuration JSON (communications_config for SMTP/Gmail OAuth/Resend, razorpay_config for payment keys).',
    javaEntity: 'AppConfig',
    javaRepository: 'AppConfigRepository',
    backendUsage: 'AppConfigService, CommunicationsController, PaymentController, EmailNotificationService',
    frontendUsage: 'Admin Communications/Email Settings (/communications/*), OTP/confirmation email transport, Admin Razorpay Settings.'
  }
];

export function buildDatabaseDirectoryWorkbook(): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  const tableRows = DATABASE_TABLE_DIRECTORY.map(row => ({
    '#': row.order,
    'Table Name': row.tableName,
    'Purpose': row.purpose,
    'Java Entity': row.javaEntity,
    'Java Repository': row.javaRepository,
    'Backend Controllers & Services': row.backendUsage,
    'Frontend / App Usage': row.frontendUsage
  }));

  const directorySheet = XLSX.utils.json_to_sheet(tableRows);
  directorySheet['!cols'] = [
    { wch: 5 },
    { wch: 24 },
    { wch: 58 },
    { wch: 22 },
    { wch: 30 },
    { wch: 52 },
    { wch: 58 }
  ];
  XLSX.utils.book_append_sheet(wb, directorySheet, 'Database Tables (19)');

  const overviewRows = [
    { Property: 'Application', Value: 'Social Shuffle Pune' },
    { Property: 'Backend Runtime', Value: 'Java Spring Boot 3.x (STS)' },
    { Property: 'Database Engine', Value: 'Supabase PostgreSQL' },
    { Property: 'Total Tables', Value: DATABASE_TABLE_DIRECTORY.length },
    { Property: 'Schema Script', Value: 'Social-Shuffle-Backend/social_shuffle_supabase_postgres.sql' },
    { Property: 'Generated At (UTC)', Value: new Date().toISOString() }
  ];
  const overviewSheet = XLSX.utils.json_to_sheet(overviewRows);
  overviewSheet['!cols'] = [{ wch: 24 }, { wch: 64 }];
  XLSX.utils.book_append_sheet(wb, overviewSheet, 'Overview');

  return wb;
}

export function downloadDatabaseDirectoryExcel(): void {
  const wb = buildDatabaseDirectoryWorkbook();
  XLSX.writeFile(wb, 'social_shuffle_database_table_directory.xlsx');
}
