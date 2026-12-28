export const BOOTSTRAP_ADMIN_EMAILS = [
  'moajjj34@gmail.com',
  'mhmdrmdanalhrbawy03@gmail.com',
] as const;

export const BOOTSTRAP_ADMIN_EMAIL = BOOTSTRAP_ADMIN_EMAILS[0];

export function isBootstrapAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const lower = email.toLowerCase();
  return BOOTSTRAP_ADMIN_EMAILS.some((e) => e.toLowerCase() === lower);
}

export const NEWS_CATEGORIES = [
  'أخبار مصر',
  'عالمي ودولي',
  'اقتصاد وأعمال',
  'رياضة',
  'تكنولوجيا',
  'فن وثقافة',
  'صحة وعلوم',
  'منوعات وطقس',
  'حوادث وقضاء',
  'أخبار الوزارة',
  'امتحانات',
  'البكالوريا والثانوية',
  'المعلمون والوظائف',
  'مدارس ومصروفات',
  'قرارات وبيانات',
  'أنشطة وفعاليات',
] as const;

export type NewsCategory = (typeof NEWS_CATEGORIES)[number];

export const SCHEMA_LIMITS = {
  breakingMaxItems: 5,
  pinnedMaxItems: 20,
  hiddenMaxItems: 100,
  portalTitleMin: 2,
  portalTitleMax: 80,
  creditMin: 2,
  creditMax: 100,
  articleTitleMin: 4,
  articleTitleMax: 240,
  articleExcerptMax: 500,
  articleBodyMax: 12000,
  articleSourceMin: 1,
  articleSourceMax: 100,
  urlMax: 1000,
  photoUrlMax: 600,
  displayNameMax: 120,
  emailMax: 180,
  phoneMax: 24,
  developerNameMax: 120,
  developerBioMax: 1000,
  contactSubjectMax: 140,
  contactMessageMin: 5,
  contactMessageMax: 2000,
  commentMin: 2,
  commentMax: 600,
  notifTitleMin: 2,
  notifTitleMax: 160,
  notifBodyMax: 500,
  idPattern: /^[a-zA-Z0-9_-]+$/,
} as const;

export interface NewsArticle {
  id: string;
  title: string;
  source: string;
  category: string;
  link: string;
  excerpt: string;
  body?: string;
  image: string;
  pubDate: string;
  isCustom: boolean;
  status?: 'published' | 'draft';
  isBreaking?: boolean;
  isPinned?: boolean;
  authorId?: string;
  fullTextReady?: boolean;
}

export interface ExtractedArticle {
  url: string;
  body: string;
  paragraphs: string[];
  images?: string[];
  highlights: string[];
  author: string;
  leadImage: string;
  wordCount: number;
  readingMinutes: number;
  fullAvailable: boolean;
  fetchedAt: string;
}

export interface PortalSettings {
  breaking: string[];
  pinnedIds: string[];
  hiddenIds: string[];
  portalTitle: string;
  credit: string;
  contactPhone?: string;
  contactEmail?: string;
  developerName?: string;
  developerBio?: string;
  updatedAt?: unknown;
  updatedBy?: string;
}

export type ContactMessageStatus = 'new' | 'read' | 'replied';

export interface ContactMessage {
  id: string;
  name: string;
  phone: string;
  email: string;
  subject: string;
  message: string;
  status: ContactMessageStatus;
  userId: string;
  createdAt?: unknown;
}

export interface BookmarkItem {
  articleId: string;
  userId: string;
  title: string;
  source: string;
  category: string;
  link: string;
  image: string;
  excerpt: string;
  pubDate: string;
  createdAt?: unknown;
}

export interface CommentItem {
  id: string;
  articleId: string;
  authorId: string;
  authorName: string;
  authorPhoto: string;
  text: string;
  status: 'visible' | 'hidden';
  createdAt?: unknown;
}

export type StaffRole = 'admin' | 'editor' | 'moderator';
export type UserRole = 'owner' | StaffRole | 'reader';

export const STAFF_ROLES: StaffRole[] = ['admin', 'editor', 'moderator'];

export const ROLE_META: Record<UserRole, { label: string; shortLabel: string; description: string }> = {
  owner: {
    label: 'مالك رئيسي',
    shortLabel: 'مالك',
    description: 'صلاحيات كاملة محمية لإدارة الموقع والمشرفين والإعدادات',
  },
  admin: {
    label: 'مشرف عام',
    shortLabel: 'مشرف عام',
    description: 'إدارة الأخبار والإشعارات والمستخدمين والأدوار والإعدادات',
  },
  editor: {
    label: 'محرر أخبار',
    shortLabel: 'محرر',
    description: 'نشر وتعديل الأخبار الخاصة وإرسال الإشعارات',
  },
  moderator: {
    label: 'مراقب تعليقات',
    shortLabel: 'مراقب',
    description: 'مراجعة وحذف التعليقات والرد على رسائل تواصل معنا',
  },
  reader: {
    label: 'قارئ عادي',
    shortLabel: 'قارئ',
    description: 'قراءة وحفظ الأخبار والتعليق والمشاركة',
  },
};

export interface AdminMember {
  uid: string;
  email: string;
  displayName: string;
  role?: StaffRole;
  addedBy: string;
  createdAt?: unknown;
}

export type NotificationType = 'breaking' | 'article' | 'announcement';

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: NotificationType;
  articleId: string;
  link: string;
  authorId: string;
  createdAt?: unknown;
}
