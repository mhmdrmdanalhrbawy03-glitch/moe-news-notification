import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { isSafeHttpOrAssetUrl, makeSafeId, timestampToIso } from '../lib/newsUtils';
import {
  AdminMember,
  BookmarkItem,
  CommentItem,
  ContactMessage,
  ContactMessageStatus,
  NEWS_CATEGORIES,
  NewsArticle,
  NotificationItem,
  NotificationType,
  PortalSettings,
  SCHEMA_LIMITS,
  StaffRole,
} from '../types';

export const DEFAULT_PORTAL_SETTINGS: PortalSettings = {
  breaking: [],
  pinnedIds: [],
  hiddenIds: [],
  portalTitle: 'أخبار التعليم',
  credit: 'محمد رمضان الحرباوي',
  contactPhone: '',
  contactEmail: '',
  developerName: 'محمد رمضان الحرباوي',
  developerBio: '',
};

// ---------- Portal Settings ----------
export async function fetchPortalSettings(): Promise<PortalSettings> {
  const path = 'settings/portal';
  try {
    const snap = await getDoc(doc(db, 'settings', 'portal'));
    if (!snap.exists()) return DEFAULT_PORTAL_SETTINGS;
    const data = snap.data();
    return {
      breaking: Array.isArray(data.breaking) ? data.breaking.slice(0, SCHEMA_LIMITS.breakingMaxItems) : [],
      pinnedIds: Array.isArray(data.pinnedIds) ? data.pinnedIds.slice(0, SCHEMA_LIMITS.pinnedMaxItems) : [],
      hiddenIds: Array.isArray(data.hiddenIds) ? data.hiddenIds.slice(0, SCHEMA_LIMITS.hiddenMaxItems) : [],
      portalTitle: typeof data.portalTitle === 'string' && data.portalTitle.trim()
        ? data.portalTitle.trim()
        : DEFAULT_PORTAL_SETTINGS.portalTitle,
      credit: typeof data.credit === 'string' && data.credit.trim()
        ? data.credit.trim()
        : DEFAULT_PORTAL_SETTINGS.credit,
      contactPhone: typeof data.contactPhone === 'string' ? data.contactPhone.trim().slice(0, SCHEMA_LIMITS.phoneMax) : '',
      contactEmail: typeof data.contactEmail === 'string' ? data.contactEmail.trim().slice(0, SCHEMA_LIMITS.emailMax) : '',
      developerName: typeof data.developerName === 'string' && data.developerName.trim()
        ? data.developerName.trim().slice(0, SCHEMA_LIMITS.developerNameMax)
        : DEFAULT_PORTAL_SETTINGS.developerName,
      developerBio: typeof data.developerBio === 'string' ? data.developerBio.trim().slice(0, SCHEMA_LIMITS.developerBioMax) : '',
      updatedAt: data.updatedAt,
      updatedBy: data.updatedBy,
    };
  } catch (err) {
    console.warn('Could not fetch portal settings, using defaults:', err);
    return DEFAULT_PORTAL_SETTINGS;
  }
}

export async function savePortalSettings(settings: Omit<PortalSettings, 'updatedAt' | 'updatedBy'>): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('يجب تسجيل الدخول أولاً.');
  const path = 'settings/portal';
  const payload = {
    breaking: settings.breaking
      .map((s) => s.trim().slice(0, 220))
      .filter(Boolean)
      .slice(0, SCHEMA_LIMITS.breakingMaxItems),
    pinnedIds: Array.from(new Set(settings.pinnedIds.filter((id) => SCHEMA_LIMITS.idPattern.test(id)))).slice(
      0,
      SCHEMA_LIMITS.pinnedMaxItems,
    ),
    hiddenIds: Array.from(new Set(settings.hiddenIds.filter((id) => SCHEMA_LIMITS.idPattern.test(id)))).slice(
      0,
      SCHEMA_LIMITS.hiddenMaxItems,
    ),
    portalTitle: settings.portalTitle.trim().slice(0, SCHEMA_LIMITS.portalTitleMax) || DEFAULT_PORTAL_SETTINGS.portalTitle,
    credit: settings.credit.trim().slice(0, SCHEMA_LIMITS.creditMax) || DEFAULT_PORTAL_SETTINGS.credit,
    contactPhone: (settings.contactPhone || '').trim().slice(0, SCHEMA_LIMITS.phoneMax),
    contactEmail: (settings.contactEmail || '').trim().slice(0, SCHEMA_LIMITS.emailMax),
    developerName: (settings.developerName || '').trim().slice(0, SCHEMA_LIMITS.developerNameMax) || DEFAULT_PORTAL_SETTINGS.developerName,
    developerBio: (settings.developerBio || '').trim().slice(0, SCHEMA_LIMITS.developerBioMax),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  };
  try {
    await setDoc(doc(db, 'settings', 'portal'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ---------- Custom Articles ----------
function mapDocToArticle(id: string, data: Record<string, unknown>): NewsArticle {
  return {
    id,
    title: String(data.title || ''),
    excerpt: String(data.excerpt || ''),
    body: String(data.body || ''),
    source: String(data.source || 'أخبار التعليم'),
    category: String(data.category || 'أخبار الوزارة'),
    link: String(data.link || ''),
    image: String(data.image || ''),
    pubDate: timestampToIso(data.createdAt),
    status: data.status === 'draft' ? 'draft' : 'published',
    isBreaking: Boolean(data.isBreaking),
    isPinned: Boolean(data.isPinned),
    authorId: String(data.authorId || ''),
    isCustom: true,
  };
}

export async function fetchPublishedCustomArticles(): Promise<NewsArticle[]> {
  const path = 'articles';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'published'),
      limit(60),
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => mapDocToArticle(d.id, d.data() as Record<string, unknown>));
    list.sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime());
    return list;
  } catch (err) {
    console.warn('Could not load published custom articles:', err);
    return [];
  }
}

export async function fetchAllCustomArticlesForAdmin(): Promise<NewsArticle[]> {
  const path = 'articles';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => mapDocToArticle(d.id, d.data() as Record<string, unknown>));
    list.sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime());
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export interface ArticleInput {
  id?: string;
  title: string;
  excerpt: string;
  body: string;
  source: string;
  category: string;
  link: string;
  image: string;
  status: 'published' | 'draft';
  isBreaking: boolean;
  isPinned: boolean;
}

export async function saveCustomArticle(input: ArticleInput): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('يجب تسجيل الدخول أولاً.');

  const title = input.title.trim().slice(0, SCHEMA_LIMITS.articleTitleMax);
  if (title.length < SCHEMA_LIMITS.articleTitleMin) {
    throw new Error('عنوان الخبر قصير جداً (4 أحرف على الأقل).');
  }
  const source = input.source.trim().slice(0, SCHEMA_LIMITS.articleSourceMax) || 'أخبار التعليم';
  const category = (NEWS_CATEGORIES as readonly string[]).includes(input.category)
    ? input.category
    : 'أخبار الوزارة';
  const link = input.link.trim().slice(0, SCHEMA_LIMITS.urlMax);
  const image = input.image.trim().slice(0, SCHEMA_LIMITS.urlMax);
  if (!isSafeHttpOrAssetUrl(link)) {
    throw new Error('رابط المصدر غير صالح (يجب أن يبدأ بـ https:// أو http://).');
  }
  if (!isSafeHttpOrAssetUrl(image)) {
    throw new Error('رابط الصورة غير صالح (يجب أن يبدأ بـ https:// أو http://).');
  }

  const cleanData = {
    title,
    excerpt: input.excerpt.trim().slice(0, SCHEMA_LIMITS.articleExcerptMax),
    body: input.body.trim().slice(0, SCHEMA_LIMITS.articleBodyMax),
    source,
    category,
    link,
    image,
    status: input.status,
    isBreaking: Boolean(input.isBreaking),
    isPinned: Boolean(input.isPinned),
    updatedAt: serverTimestamp(),
  };

  if (input.id && SCHEMA_LIMITS.idPattern.test(input.id)) {
    const path = `articles/${input.id}`;
    try {
      await updateDoc(doc(db, 'articles', input.id), cleanData);
      return input.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  const newId = makeSafeId('art');
  const path = `articles/${newId}`;
  try {
    await setDoc(doc(db, 'articles', newId), {
      ...cleanData,
      authorId: uid,
      createdAt: serverTimestamp(),
    });
    return newId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteCustomArticle(articleId: string): Promise<void> {
  const path = `articles/${articleId}`;
  try {
    await deleteDoc(doc(db, 'articles', articleId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- Bookmarks ----------
export async function fetchUserBookmarks(userId: string): Promise<BookmarkItem[]> {
  const path = `users/${userId}/bookmarks`;
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as BookmarkItem);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addUserBookmark(userId: string, article: NewsArticle): Promise<void> {
  const path = `users/${userId}/bookmarks/${article.id}`;
  const cleanLink = isSafeHttpOrAssetUrl(article.link) ? article.link.slice(0, SCHEMA_LIMITS.urlMax) : '';
  const cleanImage = isSafeHttpOrAssetUrl(article.image) ? article.image.slice(0, SCHEMA_LIMITS.urlMax) : '';
  try {
    await setDoc(doc(db, 'users', userId, 'bookmarks', article.id), {
      articleId: article.id,
      userId,
      title: article.title.slice(0, SCHEMA_LIMITS.articleTitleMax),
      source: article.source.slice(0, SCHEMA_LIMITS.articleSourceMax),
      category: article.category.slice(0, 60),
      link: cleanLink,
      image: cleanImage,
      excerpt: (article.excerpt || '').slice(0, 400),
      pubDate: (article.pubDate || '').slice(0, 80),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeUserBookmark(userId: string, articleId: string): Promise<void> {
  const path = `users/${userId}/bookmarks/${articleId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'bookmarks', articleId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- Comments ----------
export async function fetchArticleComments(articleId: string, includeHidden = false): Promise<CommentItem[]> {
  const path = 'comments';
  try {
    const constraints = includeHidden
      ? [where('articleId', '==', articleId), limit(60)]
      : [where('articleId', '==', articleId), where('status', '==', 'visible'), limit(60)];
    const q = query(collection(db, path), ...constraints);
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CommentItem, 'id'>),
    }));
    items.sort(
      (a, b) => new Date(timestampToIso(b.createdAt)).getTime() - new Date(timestampToIso(a.createdAt)).getTime(),
    );
    return items;
  } catch (err) {
    console.warn('Could not fetch comments:', err);
    return [];
  }
}

export async function fetchAllCommentsForAdmin(): Promise<CommentItem[]> {
  const path = 'comments';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CommentItem, 'id'>),
    }));
    items.sort(
      (a, b) => new Date(timestampToIso(b.createdAt)).getTime() - new Date(timestampToIso(a.createdAt)).getTime(),
    );
    return items;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addArticleComment(
  articleId: string,
  text: string,
  authorNameOverride?: string,
): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('يجب تسجيل الدخول أولاً.');

  const cleanText = text.trim().slice(0, SCHEMA_LIMITS.commentMax);
  if (cleanText.length < SCHEMA_LIMITS.commentMin) {
    throw new Error('التعليق قصير جداً.');
  }
  const displayName = (authorNameOverride || currentUser.displayName || 'قارئ')
    .trim()
    .slice(0, SCHEMA_LIMITS.displayNameMax);

  const commentId = makeSafeId('cmt');
  const path = `comments/${commentId}`;
  try {
    await setDoc(doc(db, 'comments', commentId), {
      articleId,
      authorId: currentUser.uid,
      authorName: displayName || 'قارئ',
      authorPhoto: isSafeHttpOrAssetUrl(currentUser.photoURL || '')
        ? (currentUser.photoURL || '').slice(0, SCHEMA_LIMITS.photoUrlMax)
        : '',
      text: cleanText,
      status: 'visible',
      createdAt: serverTimestamp(),
    });
    return commentId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function setCommentStatus(commentId: string, status: 'visible' | 'hidden'): Promise<void> {
  const path = `comments/${commentId}`;
  try {
    await updateDoc(doc(db, 'comments', commentId), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteComment(commentId: string): Promise<void> {
  const path = `comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'comments', commentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- Admin Directory & Staff Roles ----------
export async function fetchAdmins(): Promise<AdminMember[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as AdminMember;
      const role: StaffRole =
        data.role === 'editor' || data.role === 'moderator' || data.role === 'admin'
          ? data.role
          : 'admin';
      return { ...data, uid: data.uid || d.id, role };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addAdminMember(input: {
  uid: string;
  email: string;
  displayName: string;
  role?: StaffRole;
}): Promise<void> {
  const currentUid = auth.currentUser?.uid;
  if (!currentUid) throw new Error('يجب تسجيل الدخول أولاً.');
  const targetUid = input.uid.trim();
  if (!SCHEMA_LIMITS.idPattern.test(targetUid)) {
    throw new Error('معرف المستخدم (UID) غير صالح.');
  }
  const role: StaffRole =
    input.role === 'editor' || input.role === 'moderator' ? input.role : 'admin';
  const path = `admins/${targetUid}`;
  try {
    await setDoc(doc(db, 'admins', targetUid), {
      uid: targetUid,
      email: input.email.trim().slice(0, SCHEMA_LIMITS.emailMax),
      displayName: input.displayName.trim().slice(0, SCHEMA_LIMITS.displayNameMax) || 'محرر',
      role,
      addedBy: currentUid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateAdminMemberRole(
  uid: string,
  role: StaffRole,
  displayName?: string,
): Promise<void> {
  const path = `admins/${uid}`;
  try {
    const payload: Record<string, string> = { role };
    if (displayName && displayName.trim()) {
      payload.displayName = displayName.trim().slice(0, SCHEMA_LIMITS.displayNameMax);
    }
    await updateDoc(doc(db, 'admins', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeAdminMember(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- Notifications ----------
export function subscribeNotifications(
  onUpdate: (items: NotificationItem[]) => void,
): () => void {
  const path = 'notifications';
  const q = query(
    collection(db, path),
    where('type', 'in', ['breaking', 'article', 'announcement']),
    limit(25),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<NotificationItem, 'id'>),
      }));
      list.sort(
        (a, b) =>
          new Date(timestampToIso(b.createdAt)).getTime() -
          new Date(timestampToIso(a.createdAt)).getTime(),
      );
      onUpdate(list);
    },
    (error) => {
      console.warn('Notifications listener error:', error.message);
    },
  );
}

export async function pushNotification(input: {
  title: string;
  body: string;
  type: NotificationType;
  articleId?: string;
  link?: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('يجب تسجيل الدخول أولاً.');

  const title = input.title.trim().slice(0, SCHEMA_LIMITS.notifTitleMax);
  if (title.length < SCHEMA_LIMITS.notifTitleMin) {
    throw new Error('عنوان الإشعار قصير جداً.');
  }

  const cleanArticleId =
    input.articleId && SCHEMA_LIMITS.idPattern.test(input.articleId)
      ? input.articleId
      : '';
  const cleanLink =
    input.link && isSafeHttpOrAssetUrl(input.link)
      ? input.link.trim().slice(0, SCHEMA_LIMITS.urlMax)
      : '';

  const newId = makeSafeId('ntf');
  const path = `notifications/${newId}`;
  try {
    await setDoc(doc(db, 'notifications', newId), {
      title,
      body: input.body.trim().slice(0, SCHEMA_LIMITS.notifBodyMax),
      type: input.type,
      articleId: cleanArticleId,
      link: cleanLink,
      authorId: uid,
      createdAt: serverTimestamp(),
    });
    return newId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteNotification(id: string): Promise<void> {
  const path = `notifications/${id}`;
  try {
    await deleteDoc(doc(db, 'notifications', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- Contact Messages ----------
export interface ContactMessageInput {
  name: string;
  phone: string;
  email: string;
  subject: string;
  message: string;
}

export async function submitContactMessage(input: ContactMessageInput): Promise<string> {
  const name = input.name.trim().slice(0, SCHEMA_LIMITS.displayNameMax);
  const phone = input.phone.trim().slice(0, SCHEMA_LIMITS.phoneMax);
  const email = input.email.trim().slice(0, SCHEMA_LIMITS.emailMax);
  const subject = input.subject.trim().slice(0, SCHEMA_LIMITS.contactSubjectMax);
  const message = input.message.trim().slice(0, SCHEMA_LIMITS.contactMessageMax);

  if (name.length < 2) {
    throw new Error('يرجى كتابة الاسم بشكل صحيح (حرفين على الأقل).');
  }
  if (message.length < SCHEMA_LIMITS.contactMessageMin) {
    throw new Error('يرجى كتابة رسالتك (5 أحرف على الأقل).');
  }

  const userId = auth.currentUser?.uid || 'guest';
  const msgId = makeSafeId('msg');
  const path = `contactMessages/${msgId}`;
  try {
    await setDoc(doc(db, 'contactMessages', msgId), {
      name,
      phone,
      email,
      subject: subject || 'رسالة من صفحة تواصل معنا',
      message,
      status: 'new' as ContactMessageStatus,
      userId,
      createdAt: serverTimestamp(),
    });
    return msgId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchContactMessagesForAdmin(): Promise<ContactMessage[]> {
  const path = 'contactMessages';
  try {
    const q = query(collection(db, path), limit(150));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ContactMessage, 'id'>),
    }));
    list.sort(
      (a, b) =>
        new Date(timestampToIso(b.createdAt)).getTime() -
        new Date(timestampToIso(a.createdAt)).getTime(),
    );
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateContactMessageStatus(
  id: string,
  status: ContactMessageStatus,
): Promise<void> {
  const path = `contactMessages/${id}`;
  try {
    await updateDoc(doc(db, 'contactMessages', id), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteContactMessage(id: string): Promise<void> {
  const path = `contactMessages/${id}`;
  try {
    await deleteDoc(doc(db, 'contactMessages', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}


