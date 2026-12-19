import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(import.meta.dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'bloxforge-db.json');

const ALLOWED_GENRES = new Set([
  'arcade', 'obby', 'racing', 'strategy', 'puzzle', 'action', 'adventure',
  'shooter', 'rpg', 'simulation', 'sports', 'horror', 'music', 'education',
  'sandbox', 'survival', 'website', 'tool', 'other',
]);

const ALLOWED_CATEGORIES = new Set([
  'hat', 'hair', 'face', 'shirt', 'pants', 'shoes', 'accessory', 'aura', 'studio',
]);

const DEFAULT_AVATAR = {
  bodyType: 'blocky',
  skinColor: '#F6C9A5',
  hairColor: '#1E293B',
  hairStyle: 'short',
  shirtColor: '#2563EB',
  pantsColor: '#1E3A8A',
  shoesColor: '#0F172A',
  hat: 'none',
  accessory: 'none',
  aura: 'none',
  face: 'smile',
};

interface StoredUser {
  uid: string;
  username: string;
  usernameLower: string;
  email: string;
  emailLower: string;
  passwordHash: string; // "" for quick passwordless accounts
  isQuick: boolean;
  displayName: string;
  bio: string;
  statusMessage: string;
  country: string;
  avatarConfig: Record<string, string>;
  level: number;
  xp: number;
  gamesCount: number;
  friendsCount: number;
  badges: string[];
  equippedItems: string[];
  forgeCoins: number;
  lastDailyClaim: string;
  privacyProfile: 'public' | 'friends' | 'private';
  privacyMessages: 'everyone' | 'friends' | 'nobody';
  privacyInventory: 'public' | 'friends' | 'private';
  parentalMode: boolean;
  soundEnabled: boolean;
  themeMode: 'light' | 'dark';
  preferredLang: 'uz' | 'en' | 'ru';
  createdAt: number;
  updatedAt: number;
}

interface StoredSession {
  token: string;
  uid: string;
  createdAt: number;
  expiresAt: number;
}

interface StoredGame {
  id: string;
  title: string;
  description: string;
  genre: string;
  itemType: 'game' | 'website';
  sourceMode: 'code' | 'link';
  externalUrl: string;
  coverKey: string;
  coverDataUrl?: string;
  accentColor: string;
  code: string;
  controlsHint: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  visibility: 'public' | 'private';
  mobileReady: boolean;
  price: number;
  qualityScore: number;
  playsCount: number;
  likesCount: number;
  favoritesCount: number;
  downloadsCount: number;
  version: number;
  createdAt: number;
  updatedAt: number;
}

interface StoredComment {
  id: string;
  gameId: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  text: string;
  rating: number;
  createdAt: number;
}

interface StoredScore {
  id: string;
  gameId: string;
  userId: string;
  displayName: string;
  handle: string;
  score: number;
  updatedAt: number;
}

interface StoredNotification {
  id: string;
  uid: string;
  title: string;
  body: string;
  category: 'social' | 'game' | 'reward' | 'system';
  read: boolean;
  createdAt: number;
}

interface StoredFriendRequest {
  id: string;
  fromUid: string;
  fromName: string;
  fromHandle: string;
  toUid: string;
  toName: string;
  toHandle: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: number;
  updatedAt: number;
}

interface StoredChatThread {
  id: string;
  participants: [string, string];
  participantNames: Record<string, string>;
  participantHandles: Record<string, string>;
  lastMessage: string;
  lastSenderId: string;
  updatedAt: number;
}

interface StoredChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  senderHandle: string;
  text: string;
  createdAt: number;
}

interface StoredGroup {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  ownerName: string;
  accentColor: string;
  membersCount: number;
  memberIds: string[];
  createdAt: number;
}

interface DbSchema {
  users: Record<string, StoredUser>;
  sessions: Record<string, StoredSession>;
  games: Record<string, StoredGame>;
  likes: Record<string, string[]>; // gameId -> uid[]
  favorites: Record<string, { gameId: string; title: string; genre: string; coverKey: string; authorName: string; createdAt: number }[]>;
  purchasedGames: Record<string, { gameId: string; title: string; price: number; authorName: string; purchasedAt: number }[]>;
  inventory: Record<string, { itemId: string; name: string; category: string; price: number; purchasedAt: number }[]>;
  transactions: Record<string, { id: string; amount: number; type: string; description: string; createdAt: number }[]>;
  notifications: Record<string, StoredNotification[]>;
  comments: Record<string, StoredComment[]>;
  scores: Record<string, StoredScore[]>;
  friendRequests: Record<string, StoredFriendRequest>;
  chats: Record<string, StoredChatThread>;
  chatMessages: Record<string, StoredChatMessage[]>;
  groups: Record<string, StoredGroup>;
}

function emptyDb(): DbSchema {
  return {
    users: {},
    sessions: {},
    games: {},
    likes: {},
    favorites: {},
    purchasedGames: {},
    inventory: {},
    transactions: {},
    notifications: {},
    comments: {},
    scores: {},
    friendRequests: {},
    chats: {},
    chatMessages: {},
    groups: {},
  };
}

function loadDb(): DbSchema {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DbSchema>;
      return { ...emptyDb(), ...parsed };
    }
  } catch (err) {
    console.error('Database load error, starting empty:', err);
  }
  return emptyDb();
}

const db: DbSchema = loadDb();
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function flushDbNow() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db), 'utf8');
    fs.renameSync(tmp, DB_FILE);
  } catch (err) {
    console.error('Database save error:', err);
  }
}

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    flushDbNow();
  }, 150);
}

process.on('SIGINT', () => {
  flushDbNow();
  process.exit(0);
});
process.on('SIGTERM', () => {
  flushDbNow();
  process.exit(0);
});

// ---- Password hashing & helpers ----
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  if (!stored || !stored.includes(':')) return false;
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(5).toString('hex')}`;
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function sanitizeUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.toString();
  } catch {
    return '';
  }
  return '';
}

function cleanStr(val: unknown, max: number): string {
  return typeof val === 'string' ? val.trim().slice(0, max) : '';
}

function makeChatId(a: string, b: string): string {
  return [a, b].sort().join('__');
}

function makeSafeUsername(base: string, uid: string): string {
  const cleaned = base.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 16);
  const suffix = uid.slice(-4).replace(/[^a-zA-Z0-9]/g, 'x');
  let candidate = `${cleaned || 'player'}_${suffix}`.slice(0, 24);
  if (candidate.length < 3) candidate = `player_${suffix}`;
  let attempt = 0;
  while (Object.values(db.users).some((u) => u.usernameLower === candidate.toLowerCase())) {
    attempt += 1;
    candidate = `${cleaned || 'player'}_${attempt}_${suffix}`.slice(0, 24);
  }
  return candidate;
}

function toPublicProfile(u: StoredUser) {
  return {
    uid: u.uid,
    username: u.username,
    displayName: u.displayName,
    bio: u.bio,
    statusMessage: u.statusMessage,
    country: u.country,
    avatarConfig: u.avatarConfig,
    level: u.level,
    xp: u.xp,
    gamesCount: u.gamesCount,
    friendsCount: u.friendsCount,
    badges: u.badges,
    equippedItems: u.equippedItems,
  };
}

function toPrivateAccount(u: StoredUser) {
  return {
    uid: u.uid,
    email: u.email,
    forgeCoins: u.forgeCoins,
    lastDailyClaim: u.lastDailyClaim,
    privacyProfile: u.privacyProfile,
    privacyMessages: u.privacyMessages,
    privacyInventory: u.privacyInventory,
    parentalMode: u.parentalMode,
    soundEnabled: u.soundEnabled,
    themeMode: u.themeMode,
    preferredLang: u.preferredLang,
  };
}

function buildWorkspace(u: StoredUser) {
  const myGames = Object.values(db.games)
    .filter((g) => g.authorId === u.uid)
    .sort((a, b) => b.createdAt - a.createdAt);
  return {
    profile: toPublicProfile(u),
    account: toPrivateAccount(u),
    myGames,
    favorites: db.favorites[u.uid] || [],
    purchasedGames: db.purchasedGames[u.uid] || [],
    inventory: db.inventory[u.uid] || [],
    transactions: (db.transactions[u.uid] || []).slice(0, 50),
    notifications: (db.notifications[u.uid] || []).slice(0, 50),
  };
}

function createSession(uid: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  db.sessions[token] = {
    token,
    uid,
    createdAt: now,
    expiresAt: now + 30 * 24 * 60 * 60 * 1000,
  };
  scheduleSave();
  return token;
}

function getAuthUser(req: Request): StoredUser | null {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  const session = db.sessions[token];
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    delete db.sessions[token];
    scheduleSave();
    return null;
  }
  return db.users[session.uid] || null;
}

function addNotification(
  uid: string,
  title: string,
  body: string,
  category: 'social' | 'game' | 'reward' | 'system'
) {
  if (!db.users[uid]) return;
  const note: StoredNotification = {
    id: makeId('nt'),
    uid,
    title: title.slice(0, 80),
    body: body.slice(0, 200),
    category,
    read: false,
    createdAt: Date.now(),
  };
  if (!db.notifications[uid]) db.notifications[uid] = [];
  db.notifications[uid].unshift(note);
  if (db.notifications[uid].length > 100) {
    db.notifications[uid].length = 100;
  }
  scheduleSave();
  pushToUser(uid, 'notification', note);
}

function addBadge(u: StoredUser, badgeId: string) {
  if (!u.badges.includes(badgeId) && u.badges.length < 40) {
    u.badges.push(badgeId);
  }
}

function addTransaction(uid: string, amount: number, type: string, description: string) {
  if (!db.transactions[uid]) db.transactions[uid] = [];
  const tx = {
    id: makeId('tx'),
    amount,
    type,
    description: description.slice(0, 120),
    createdAt: Date.now(),
  };
  db.transactions[uid].unshift(tx);
  if (db.transactions[uid].length > 100) {
    db.transactions[uid].length = 100;
  }
  return tx;
}

// ---- Real-time SSE hub (global push without Firebase) ----
interface SseClient {
  id: string;
  uid: string | null;
  res: Response;
}

const sseClients = new Map<string, SseClient>();
const streamTickets = new Map<string, { uid: string; expiresAt: number }>();

function sendSse(res: Response, event: string, data: unknown) {
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    // ignore broken pipe
  }
}

function broadcastPublic(event: string, data: unknown) {
  for (const client of sseClients.values()) {
    sendSse(client.res, event, data);
  }
}

function pushToUser(uid: string, event: string, data: unknown) {
  for (const client of sseClients.values()) {
    if (client.uid === uid) {
      sendSse(client.res, event, data);
    }
  }
}

function listPublicGames(): StoredGame[] {
  return Object.values(db.games)
    .filter((g) => g.visibility === 'public')
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 100);
}

// ---- Express App ----
interface AuthRequest extends Request {
  authUser?: StoredUser;
}

function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Avval akkountga kiring.' });
    return;
  }
  req.authUser = user;
  next();
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// One-time SSE ticket (keeps Bearer tokens out of URLs)
app.post('/api/stream-ticket', requireAuth, (req: AuthRequest, res) => {
  const now = Date.now();
  for (const [k, v] of streamTickets.entries()) {
    if (v.expiresAt < now) streamTickets.delete(k);
  }
  const ticket = crypto.randomBytes(16).toString('hex');
  streamTickets.set(ticket, { uid: req.authUser!.uid, expiresAt: now + 30_000 });
  res.json({ ticket });
});

app.get('/api/stream', (req, res) => {
  const ticket = typeof req.query.ticket === 'string' ? req.query.ticket : '';
  let uid: string | null = null;
  if (ticket) {
    const info = streamTickets.get(ticket);
    streamTickets.delete(ticket);
    if (info && info.expiresAt >= Date.now()) {
      uid = info.uid;
    }
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const id = makeId('sse');
  sseClients.set(id, { id, uid, res });
  sendSse(res, 'connected', { ok: true, uid: Boolean(uid) });

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
    }
  }, 20_000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(id);
  });
});

// ---- AUTH ROUTES ----
app.post('/api/auth/register', (req, res) => {
  const displayName = cleanStr(req.body?.displayName, 40);
  const rawUsername = cleanStr(req.body?.username, 24);
  const email = cleanStr(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (displayName.length < 2) {
    res.status(400).json({ error: 'Ism kamida 2 ta belgi bo‘lsin.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Parol kamida 6 ta belgi bo‘lsin.' });
    return;
  }
  if (email && !email.includes('@')) {
    res.status(400).json({ error: 'Email manzil noto‘g‘ri.' });
    return;
  }
  const uid = makeId('usr');
  let username = rawUsername.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 24);
  if (rawUsername && (username.length < 3 || username.length > 24)) {
    res.status(400).json({ error: 'Login 3–24 ta lotin harfi, raqam yoki _ dan iborat bo‘lsin.' });
    return;
  }
  if (!username) {
    username = makeSafeUsername(email.split('@')[0] || displayName, uid);
  }
  if (Object.values(db.users).some((u) => u.usernameLower === username.toLowerCase())) {
    res.status(409).json({ error: `Bu login (@${username}) band. Boshqasini tanlang.` });
    return;
  }
  if (email && Object.values(db.users).some((u) => u.emailLower && u.emailLower === email)) {
    res.status(409).json({ error: 'Bu email allaqachon ro‘yxatdan o‘tgan.' });
    return;
  }

  const now = Date.now();
  const user: StoredUser = {
    uid,
    username,
    usernameLower: username.toLowerCase(),
    email,
    emailLower: email,
    passwordHash: hashPassword(password),
    isQuick: false,
    displayName,
    bio: '',
    statusMessage: '',
    country: 'O‘zbekiston',
    avatarConfig: { ...DEFAULT_AVATAR },
    level: 1,
    xp: 0,
    gamesCount: 0,
    friendsCount: 0,
    badges: [],
    equippedItems: [],
    forgeCoins: 0,
    lastDailyClaim: '',
    privacyProfile: 'public',
    privacyMessages: 'everyone',
    privacyInventory: 'public',
    parentalMode: false,
    soundEnabled: true,
    themeMode: 'light',
    preferredLang: 'uz',
    createdAt: now,
    updatedAt: now,
  };
  db.users[uid] = user;
  const token = createSession(uid);
  scheduleSave();
  broadcastPublic('profiles_updated', { uid });
  res.status(201).json({ token, ...buildWorkspace(user) });
});

app.post('/api/auth/login', (req, res) => {
  const identifier = cleanStr(req.body?.identifier, 160).replace(/^@/, '').toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!identifier || !password) {
    res.status(400).json({ error: 'Login (yoki email) va parolni kiriting.' });
    return;
  }
  const user = Object.values(db.users).find(
    (u) => u.usernameLower === identifier || (u.emailLower && u.emailLower === identifier)
  );
  if (!user || user.isQuick || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Login yoki parol noto‘g‘ri.' });
    return;
  }
  const token = createSession(user.uid);
  res.json({ token, ...buildWorkspace(user) });
});

app.post('/api/auth/quick', (req, res) => {
  const displayName = cleanStr(req.body?.displayName, 40);
  if (displayName.length < 2) {
    res.status(400).json({ error: 'Ism yoki nik kamida 2 ta belgi bo‘lsin.' });
    return;
  }
  const uid = makeId('usr');
  const username = makeSafeUsername(displayName, uid);
  const now = Date.now();
  const user: StoredUser = {
    uid,
    username,
    usernameLower: username.toLowerCase(),
    email: '',
    emailLower: '',
    passwordHash: '',
    isQuick: true,
    displayName,
    bio: '',
    statusMessage: '',
    country: 'O‘zbekiston',
    avatarConfig: { ...DEFAULT_AVATAR },
    level: 1,
    xp: 0,
    gamesCount: 0,
    friendsCount: 0,
    badges: [],
    equippedItems: [],
    forgeCoins: 0,
    lastDailyClaim: '',
    privacyProfile: 'public',
    privacyMessages: 'everyone',
    privacyInventory: 'public',
    parentalMode: false,
    soundEnabled: true,
    themeMode: 'light',
    preferredLang: 'uz',
    createdAt: now,
    updatedAt: now,
  };
  db.users[uid] = user;
  const token = createSession(uid);
  scheduleSave();
  broadcastPublic('profiles_updated', { uid });
  res.status(201).json({ token, ...buildWorkspace(user) });
});

app.post('/api/auth/logout', (req, res) => {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    delete db.sessions[token];
    scheduleSave();
  }
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
  res.json(buildWorkspace(req.authUser!));
});

// ---- PROFILE / ACCOUNT / ECONOMY ----
app.get('/api/profiles', (_req, res) => {
  const list = Object.values(db.users)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 100)
    .map(toPublicProfile);
  res.json({ profiles: list });
});

app.patch('/api/me/profile', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  if (typeof req.body?.displayName === 'string') {
    const v = cleanStr(req.body.displayName, 40);
    if (v.length >= 1) u.displayName = v;
  }
  if (typeof req.body?.username === 'string') {
    const next = cleanStr(req.body.username, 24).replace(/[^a-zA-Z0-9_]/g, '');
    if (next.length >= 3) {
      const taken = Object.values(db.users).some(
        (other) => other.uid !== u.uid && other.usernameLower === next.toLowerCase()
      );
      if (taken) {
        res.status(409).json({ error: `Bu login (@${next}) band.` });
        return;
      }
      u.username = next;
      u.usernameLower = next.toLowerCase();
    }
  }
  if (typeof req.body?.bio === 'string') u.bio = cleanStr(req.body.bio, 240);
  if (typeof req.body?.statusMessage === 'string') u.statusMessage = cleanStr(req.body.statusMessage, 100);
  if (typeof req.body?.country === 'string') u.country = cleanStr(req.body.country, 40);
  if (req.body?.avatarConfig && typeof req.body.avatarConfig === 'object') {
    const allowedKeys = [
      'bodyType', 'skinColor', 'hairColor', 'hairStyle',
      'shirtColor', 'pantsColor', 'shoesColor', 'hat', 'accessory', 'aura', 'face',
    ];
    const nextAvatar = { ...u.avatarConfig };
    for (const k of allowedKeys) {
      if (typeof req.body.avatarConfig[k] === 'string') {
        nextAvatar[k] = req.body.avatarConfig[k].slice(0, 40);
      }
    }
    u.avatarConfig = nextAvatar;
  }
  u.updatedAt = Date.now();
  scheduleSave();
  broadcastPublic('profiles_updated', { uid: u.uid });
  res.json({ profile: toPublicProfile(u) });
});

app.patch('/api/me/account', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  if (['public', 'friends', 'private'].includes(req.body?.privacyProfile)) {
    u.privacyProfile = req.body.privacyProfile;
  }
  if (['everyone', 'friends', 'nobody'].includes(req.body?.privacyMessages)) {
    u.privacyMessages = req.body.privacyMessages;
  }
  if (['public', 'friends', 'private'].includes(req.body?.privacyInventory)) {
    u.privacyInventory = req.body.privacyInventory;
  }
  if (typeof req.body?.parentalMode === 'boolean') u.parentalMode = req.body.parentalMode;
  if (typeof req.body?.soundEnabled === 'boolean') u.soundEnabled = req.body.soundEnabled;
  if (req.body?.themeMode === 'light' || req.body?.themeMode === 'dark') {
    u.themeMode = req.body.themeMode;
  }
  if (req.body?.preferredLang === 'uz' || req.body?.preferredLang === 'en' || req.body?.preferredLang === 'ru') {
    u.preferredLang = req.body.preferredLang;
  }
  u.updatedAt = Date.now();
  scheduleSave();
  res.json({ account: toPrivateAccount(u) });
});

app.post('/api/me/daily', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  const today = todayKey();
  if (u.lastDailyClaim === today) {
    res.status(400).json({ error: 'Bugungi bonus allaqachon olingan.' });
    return;
  }
  u.forgeCoins += 100;
  u.lastDailyClaim = today;
  addBadge(u, 'daily_hero');
  const tx = addTransaction(u.uid, 100, 'daily', 'Kunlik kirish bonusi');
  u.updatedAt = Date.now();
  scheduleSave();
  res.json({ account: toPrivateAccount(u), profile: toPublicProfile(u), transaction: tx });
});

app.post('/api/me/shop/buy', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  const itemId = cleanStr(req.body?.itemId, 64);
  const name = cleanStr(req.body?.name, 60);
  const category = cleanStr(req.body?.category, 24);
  const price = Math.max(0, Math.min(50000, Math.floor(Number(req.body?.price) || 0)));
  if (!itemId || !name || !ALLOWED_CATEGORIES.has(category)) {
    res.status(400).json({ error: 'Buyum ma’lumotlari noto‘g‘ri.' });
    return;
  }
  if (!db.inventory[u.uid]) db.inventory[u.uid] = [];
  if (db.inventory[u.uid].some((i) => i.itemId === itemId)) {
    res.status(400).json({ error: 'Bu buyum allaqachon sizda bor.' });
    return;
  }
  if (u.forgeCoins < price) {
    res.status(400).json({ error: 'ForgeCoins yetarli emas!' });
    return;
  }
  u.forgeCoins -= price;
  const entry = { itemId, name, category, price, purchasedAt: Date.now() };
  db.inventory[u.uid].unshift(entry);
  addBadge(u, 'collector');
  const tx = addTransaction(u.uid, -price, 'shop', `Xarid: ${name}`);
  u.updatedAt = Date.now();
  scheduleSave();
  res.json({
    account: toPrivateAccount(u),
    profile: toPublicProfile(u),
    item: entry,
    transaction: tx,
  });
});

// ---- NOTIFICATIONS ----
app.post('/api/me/notifications/read-all', requireAuth, (req: AuthRequest, res) => {
  const uid = req.authUser!.uid;
  const list = db.notifications[uid] || [];
  list.forEach((n) => {
    n.read = true;
  });
  scheduleSave();
  res.json({ ok: true });
});

app.post('/api/me/notifications/:id/read', requireAuth, (req: AuthRequest, res) => {
  const uid = req.authUser!.uid;
  const list = db.notifications[uid] || [];
  const item = list.find((n) => n.id === req.params.id);
  if (item) {
    item.read = true;
    scheduleSave();
  }
  res.json({ ok: true });
});

app.delete('/api/me/notifications/:id', requireAuth, (req: AuthRequest, res) => {
  const uid = req.authUser!.uid;
  db.notifications[uid] = (db.notifications[uid] || []).filter((n) => n.id !== req.params.id);
  scheduleSave();
  res.json({ ok: true });
});

// ---- GAMES ROUTES ----
app.get('/api/games', (_req, res) => {
  res.json({ games: listPublicGames() });
});

app.post('/api/games', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  const title = cleanStr(req.body?.title, 64);
  if (title.length < 2) {
    res.status(400).json({ error: 'Nom kamida 2 ta belgi bo‘lsin.' });
    return;
  }
  const genre = ALLOWED_GENRES.has(req.body?.genre) ? req.body.genre : 'arcade';
  const itemType = req.body?.itemType === 'website' ? 'website' : 'game';
  const sourceMode = req.body?.sourceMode === 'link' ? 'link' : 'code';
  const externalUrl = sourceMode === 'link' ? sanitizeUrl(req.body?.externalUrl) : '';
  if (sourceMode === 'link' && !externalUrl) {
    res.status(400).json({ error: 'To‘g‘ri havola kiriting (https://... yoki http://...).' });
    return;
  }
  const code =
    sourceMode === 'link'
      ? `<!-- External link: ${externalUrl} -->`.slice(0, 520)
      : cleanStr(req.body?.code, 180000);
  if (sourceMode === 'code' && code.length < 10) {
    res.status(400).json({ error: 'Kod juda qisqa.' });
    return;
  }

  const coverDataUrlRaw = typeof req.body?.coverDataUrl === 'string' ? req.body.coverDataUrl : '';
  const coverDataUrl =
    coverDataUrlRaw.startsWith('data:image/') && coverDataUrlRaw.length <= 140000
      ? coverDataUrlRaw
      : undefined;

  const price = Math.max(0, Math.min(5000, Math.floor(Number(req.body?.price) || 0)));
  const qualityScore = Math.max(0, Math.min(100, Math.floor(Number(req.body?.qualityScore) || 0)));
  const reward = Math.max(20, Math.min(500, Math.floor(Number(req.body?.rewardCoins) || 20)));
  const now = Date.now();
  const gid = makeId('game');

  const game: StoredGame = {
    id: gid,
    title,
    description: cleanStr(req.body?.description, 400),
    genre,
    itemType,
    sourceMode,
    externalUrl,
    coverKey: cleanStr(req.body?.coverKey, 64) || 'runner',
    coverDataUrl,
    accentColor: cleanStr(req.body?.accentColor, 16) || '#2563EB',
    code,
    controlsHint: cleanStr(req.body?.controlsHint, 160),
    authorId: u.uid,
    authorName: u.displayName,
    authorHandle: u.username,
    visibility: req.body?.visibility === 'private' ? 'private' : 'public',
    mobileReady: Boolean(req.body?.mobileReady ?? true),
    price,
    qualityScore,
    playsCount: 0,
    likesCount: 0,
    favoritesCount: 0,
    downloadsCount: 0,
    version: 1,
    createdAt: now,
    updatedAt: now,
  };

  db.games[gid] = game;
  u.gamesCount += 1;
  u.forgeCoins += reward;
  u.xp += Math.max(40, qualityScore);
  u.level = Math.floor(u.xp / 200) + 1;
  addBadge(u, 'creator');
  const tx = addTransaction(u.uid, reward, 'publish', `Chop etildi (${qualityScore}/100): ${title}`);
  u.updatedAt = now;
  scheduleSave();

  if (game.visibility === 'public') {
    broadcastPublic('games_updated', { id: gid });
  }
  res.status(201).json({
    game,
    reward,
    account: toPrivateAccount(u),
    profile: toPublicProfile(u),
    transaction: tx,
  });
});

app.patch('/api/games/:id', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  const game = db.games[req.params.id];
  if (!game) {
    res.status(404).json({ error: 'Loyiha topilmadi.' });
    return;
  }
  if (game.authorId !== u.uid) {
    res.status(403).json({ error: 'Faqat muallif tahrirlashi mumkin.' });
    return;
  }
  if (typeof req.body?.title === 'string' && cleanStr(req.body.title, 64).length >= 2) {
    game.title = cleanStr(req.body.title, 64);
  }
  if (typeof req.body?.description === 'string') {
    game.description = cleanStr(req.body.description, 400);
  }
  if (ALLOWED_GENRES.has(req.body?.genre)) game.genre = req.body.genre;
  if (req.body?.itemType === 'game' || req.body?.itemType === 'website') {
    game.itemType = req.body.itemType;
  }
  if (req.body?.sourceMode === 'code' || req.body?.sourceMode === 'link') {
    game.sourceMode = req.body.sourceMode;
  }
  if (typeof req.body?.externalUrl === 'string') {
    game.externalUrl = game.sourceMode === 'link' ? sanitizeUrl(req.body.externalUrl) : '';
  }
  if (typeof req.body?.coverKey === 'string') game.coverKey = cleanStr(req.body.coverKey, 64);
  if (typeof req.body?.coverDataUrl === 'string') {
    game.coverDataUrl =
      req.body.coverDataUrl.startsWith('data:image/') && req.body.coverDataUrl.length <= 140000
        ? req.body.coverDataUrl
        : undefined;
  }
  if (typeof req.body?.accentColor === 'string') game.accentColor = cleanStr(req.body.accentColor, 16);
  if (typeof req.body?.controlsHint === 'string') game.controlsHint = cleanStr(req.body.controlsHint, 160);
  if (req.body?.visibility === 'public' || req.body?.visibility === 'private') {
    game.visibility = req.body.visibility;
  }
  if (typeof req.body?.mobileReady === 'boolean') game.mobileReady = req.body.mobileReady;
  if (typeof req.body?.price === 'number') {
    game.price = Math.max(0, Math.min(5000, Math.floor(req.body.price)));
  }
  if (typeof req.body?.qualityScore === 'number') {
    game.qualityScore = Math.max(0, Math.min(100, Math.floor(req.body.qualityScore)));
  }
  if (typeof req.body?.code === 'string' && req.body.code.length >= 10) {
    game.code = req.body.code.slice(0, 180000);
  }
  if (req.body?.bumpVersion !== false) {
    game.version += 1;
  }
  game.updatedAt = Date.now();
  scheduleSave();
  broadcastPublic('games_updated', { id: game.id });
  res.json({ game });
});

app.delete('/api/games/:id', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  const game = db.games[req.params.id];
  if (!game) {
    res.status(404).json({ error: 'Topilmadi.' });
    return;
  }
  if (game.authorId !== u.uid) {
    res.status(403).json({ error: 'Faqat muallif o‘chirishi mumkin.' });
    return;
  }
  delete db.games[game.id];
  delete db.comments[game.id];
  delete db.scores[game.id];
  delete db.likes[game.id];
  u.gamesCount = Math.max(0, u.gamesCount - 1);
  scheduleSave();
  broadcastPublic('games_updated', { id: game.id, deleted: true });
  res.json({ ok: true, profile: toPublicProfile(u) });
});

app.post('/api/games/:id/play', (req, res) => {
  const game = db.games[req.params.id];
  if (!game) {
    res.status(404).json({ error: 'Topilmadi.' });
    return;
  }
  if (game.visibility === 'public') {
    game.playsCount += 1;
    scheduleSave();
    broadcastPublic('games_updated', { id: game.id });
  }
  res.json({ game });
});

app.post('/api/games/:id/download', (req, res) => {
  const game = db.games[req.params.id];
  if (!game) {
    res.status(404).json({ error: 'Topilmadi.' });
    return;
  }
  const user = getAuthUser(req);
  if (user) {
    addBadge(user, 'mobile_pro');
  }
  if (game.visibility === 'public') {
    game.downloadsCount += 1;
    broadcastPublic('games_updated', { id: game.id });
  }
  scheduleSave();
  res.json({ game, profile: user ? toPublicProfile(user) : null });
});

app.get('/api/games/:id/liked', requireAuth, (req: AuthRequest, res) => {
  const likes = db.likes[req.params.id] || [];
  res.json({ liked: likes.includes(req.authUser!.uid) });
});

app.post('/api/games/:id/like', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  const game = db.games[req.params.id];
  if (!game || game.visibility !== 'public') {
    res.status(404).json({ error: 'Ommaviy loyiha topilmadi.' });
    return;
  }
  if (!db.likes[game.id]) db.likes[game.id] = [];
  const list = db.likes[game.id];
  const idx = list.indexOf(u.uid);
  let liked = false;
  if (idx >= 0) {
    list.splice(idx, 1);
    game.likesCount = Math.max(0, game.likesCount - 1);
  } else {
    list.push(u.uid);
    game.likesCount += 1;
    liked = true;
  }
  scheduleSave();
  broadcastPublic('games_updated', { id: game.id });
  res.json({ liked, likesCount: game.likesCount });
});

app.post('/api/games/:id/favorite', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  const game = db.games[req.params.id];
  if (!game) {
    res.status(404).json({ error: 'Topilmadi.' });
    return;
  }
  if (!db.favorites[u.uid]) db.favorites[u.uid] = [];
  const list = db.favorites[u.uid];
  const idx = list.findIndex((f) => f.gameId === game.id);
  let favorited = false;
  if (idx >= 0) {
    list.splice(idx, 1);
    if (game.visibility === 'public') {
      game.favoritesCount = Math.max(0, game.favoritesCount - 1);
    }
  } else {
    list.unshift({
      gameId: game.id,
      title: game.title,
      genre: game.genre,
      coverKey: game.coverKey,
      authorName: game.authorName,
      createdAt: Date.now(),
    });
    if (game.visibility === 'public') {
      game.favoritesCount += 1;
    }
    favorited = true;
  }
  scheduleSave();
  res.json({ favorited, favorites: db.favorites[u.uid] });
});

app.post('/api/games/:id/buy', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  const game = db.games[req.params.id];
  if (!game) {
    res.status(404).json({ error: 'Loyiha topilmadi.' });
    return;
  }
  if (game.price <= 0 || game.authorId === u.uid) {
    res.status(400).json({ error: 'Bu loyiha bepul yoki sizniki.' });
    return;
  }
  if (!db.purchasedGames[u.uid]) db.purchasedGames[u.uid] = [];
  if (db.purchasedGames[u.uid].some((p) => p.gameId === game.id)) {
    res.status(400).json({ error: 'Allaqachon sotib olingan.' });
    return;
  }
  if (u.forgeCoins < game.price) {
    res.status(400).json({ error: 'ForgeCoins yetarli emas!' });
    return;
  }
  u.forgeCoins -= game.price;
  const entry = {
    gameId: game.id,
    title: game.title,
    price: game.price,
    authorName: game.authorName,
    purchasedAt: Date.now(),
  };
  db.purchasedGames[u.uid].unshift(entry);
  addBadge(u, 'buyer');
  const tx = addTransaction(u.uid, -game.price, 'shop', `Xarid: ${game.title}`);
  if (game.authorId !== u.uid) {
    addNotification(
      game.authorId,
      `${game.title.slice(0, 48)}: sotib olindi!`,
      `${u.displayName} (@${u.username}) ${game.price} FC ga sotib oldi.`,
      'reward'
    );
  }
  scheduleSave();
  res.json({
    account: toPrivateAccount(u),
    profile: toPublicProfile(u),
    purchase: entry,
    transaction: tx,
  });
});

// ---- COMMENTS & SCORES ----
app.get('/api/games/:id/comments', (req, res) => {
  res.json({ comments: (db.comments[req.params.id] || []).slice(0, 50) });
});

app.post('/api/games/:id/comments', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  const game = db.games[req.params.id];
  if (!game) {
    res.status(404).json({ error: 'Loyiha topilmadi.' });
    return;
  }
  const text = cleanStr(req.body?.text, 300);
  if (!text) {
    res.status(400).json({ error: 'Fikr matnini kiriting.' });
    return;
  }
  const rating = Math.max(1, Math.min(5, Math.floor(Number(req.body?.rating) || 5)));
  const comment: StoredComment = {
    id: makeId('cmt'),
    gameId: game.id,
    authorId: u.uid,
    authorName: u.displayName,
    authorHandle: u.username,
    text,
    rating,
    createdAt: Date.now(),
  };
  if (!db.comments[game.id]) db.comments[game.id] = [];
  db.comments[game.id].unshift(comment);
  if (db.comments[game.id].length > 100) db.comments[game.id].length = 100;

  let notifiedOwner = false;
  if (game.authorId && game.authorId !== u.uid) {
    addNotification(
      game.authorId,
      `${game.title.slice(0, 48)}: yangi fikr (${rating}/5)`,
      `${u.displayName} (@${u.username}): ${text}`,
      'game'
    );
    notifiedOwner = true;
  }
  scheduleSave();
  broadcastPublic('comments_updated', { gameId: game.id });
  res.status(201).json({ comment, notifiedOwner });
});

app.delete('/api/games/:id/comments/:cid', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  const list = db.comments[req.params.id] || [];
  const target = list.find((c) => c.id === req.params.cid);
  if (!target) {
    res.status(404).json({ error: 'Izoh topilmadi.' });
    return;
  }
  if (target.authorId !== u.uid) {
    res.status(403).json({ error: 'Faqat muallif o‘chirishi mumkin.' });
    return;
  }
  db.comments[req.params.id] = list.filter((c) => c.id !== req.params.cid);
  scheduleSave();
  broadcastPublic('comments_updated', { gameId: req.params.id });
  res.json({ ok: true });
});

app.get('/api/games/:id/scores', (req, res) => {
  const list = (db.scores[req.params.id] || [])
    .slice()
    .sort((a, b) => b.score - a.score)
    .slice(0, 20);
  res.json({ scores: list });
});

app.post('/api/games/:id/scores', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  const gameId = req.params.id;
  if (!db.games[gameId]) {
    res.status(404).json({ error: 'Topilmadi.' });
    return;
  }
  const numeric = Number(req.body?.score);
  if (!Number.isFinite(numeric) || numeric < 0 || numeric > 999999999) {
    res.status(400).json({ error: 'Noto‘g‘ri natija.' });
    return;
  }
  if (!db.scores[gameId]) db.scores[gameId] = [];
  const list = db.scores[gameId];
  const scoreVal = Math.floor(numeric);
  const existing = list.find((s) => s.userId === u.uid);
  if (existing) {
    if (scoreVal > existing.score) {
      existing.score = scoreVal;
    }
    existing.displayName = u.displayName;
    existing.handle = u.username;
    existing.updatedAt = Date.now();
  } else {
    list.push({
      id: u.uid,
      gameId,
      userId: u.uid,
      displayName: u.displayName,
      handle: u.username,
      score: scoreVal,
      updatedAt: Date.now(),
    });
  }
  scheduleSave();
  const sorted = list.slice().sort((a, b) => b.score - a.score).slice(0, 20);
  res.json({ scores: sorted });
});

// ---- FRIENDS ----
app.get('/api/friends', requireAuth, (req: AuthRequest, res) => {
  const uid = req.authUser!.uid;
  const requests = Object.values(db.friendRequests).filter(
    (r) => r.fromUid === uid || r.toUid === uid
  );
  res.json({ requests });
});

app.post('/api/friends/request', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  const toUid = cleanStr(req.body?.toUid, 64);
  const target = db.users[toUid];
  if (!target || target.uid === u.uid) {
    res.status(404).json({ error: 'Foydalanuvchi topilmadi.' });
    return;
  }
  const exists = Object.values(db.friendRequests).some(
    (r) =>
      (r.fromUid === u.uid && r.toUid === target.uid) ||
      (r.fromUid === target.uid && r.toUid === u.uid)
  );
  if (exists) {
    res.status(409).json({ error: 'So‘rov allaqachon yuborilgan yoki siz do‘stsiz.' });
    return;
  }
  const now = Date.now();
  const fr: StoredFriendRequest = {
    id: makeId('fr'),
    fromUid: u.uid,
    fromName: u.displayName,
    fromHandle: u.username,
    toUid: target.uid,
    toName: target.displayName,
    toHandle: target.username,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  };
  db.friendRequests[fr.id] = fr;
  addNotification(
    target.uid,
    'Yangi do‘stlik so‘rovi',
    `${u.displayName} (@${u.username}) sizni do‘stlikka taklif qildi.`,
    'social'
  );
  scheduleSave();
  pushToUser(target.uid, 'friends_updated', { id: fr.id });
  res.status(201).json({ request: fr });
});

app.post('/api/friends/:id/respond', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  const fr = db.friendRequests[req.params.id];
  if (!fr || fr.toUid !== u.uid || fr.status !== 'pending') {
    res.status(404).json({ error: 'So‘rov topilmadi.' });
    return;
  }
  const status = req.body?.status === 'accepted' ? 'accepted' : 'declined';
  fr.status = status;
  fr.updatedAt = Date.now();
  if (status === 'accepted') {
    u.friendsCount += 1;
    const sender = db.users[fr.fromUid];
    if (sender) sender.friendsCount += 1;
    addNotification(
      fr.fromUid,
      'Do‘stlik qabul qilindi!',
      `${u.displayName} (@${u.username}) taklifingizni qabul qildi.`,
      'social'
    );
  }
  scheduleSave();
  pushToUser(fr.fromUid, 'friends_updated', { id: fr.id });
  res.json({ request: fr });
});

app.delete('/api/friends/:id', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  const fr = db.friendRequests[req.params.id];
  if (!fr || (fr.fromUid !== u.uid && fr.toUid !== u.uid)) {
    res.status(404).json({ error: 'Topilmadi.' });
    return;
  }
  delete db.friendRequests[fr.id];
  scheduleSave();
  res.json({ ok: true });
});

// ---- CHATS (Real-time global messaging via SSE!) ----
app.get('/api/chats', requireAuth, (req: AuthRequest, res) => {
  const uid = req.authUser!.uid;
  const threads = Object.values(db.chats)
    .filter((c) => c.participants.includes(uid))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  res.json({ threads });
});

app.get('/api/chats/:peerId/messages', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  const peerId = cleanStr(req.params.peerId, 64);
  const chatId = makeChatId(u.uid, peerId);
  const messages = (db.chatMessages[chatId] || []).slice(-150);
  res.json({ chatId, messages });
});

app.post('/api/chats/:peerId/messages', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  const peerId = cleanStr(req.params.peerId, 64);
  const peer = db.users[peerId];
  if (!peer || peer.uid === u.uid) {
    res.status(404).json({ error: 'Foydalanuvchi topilmadi.' });
    return;
  }
  const text = cleanStr(req.body?.text, 800);
  if (!text) {
    res.status(400).json({ error: 'Xabar bo‘sh bo‘lmasin.' });
    return;
  }
  const chatId = makeChatId(u.uid, peer.uid);
  const participants = [u.uid, peer.uid].sort() as [string, string];
  const now = Date.now();
  const thread: StoredChatThread = {
    id: chatId,
    participants,
    participantNames: {
      [u.uid]: u.displayName,
      [peer.uid]: peer.displayName,
    },
    participantHandles: {
      [u.uid]: u.username,
      [peer.uid]: peer.username,
    },
    lastMessage: text.slice(0, 200),
    lastSenderId: u.uid,
    updatedAt: now,
  };
  db.chats[chatId] = thread;

  const message: StoredChatMessage = {
    id: makeId('msg'),
    chatId,
    senderId: u.uid,
    senderName: u.displayName,
    senderHandle: u.username,
    text,
    createdAt: now,
  };
  if (!db.chatMessages[chatId]) db.chatMessages[chatId] = [];
  db.chatMessages[chatId].push(message);
  if (db.chatMessages[chatId].length > 300) {
    db.chatMessages[chatId].splice(0, db.chatMessages[chatId].length - 300);
  }

  addNotification(peer.uid, `Yangi xabar: ${u.displayName}`, text, 'social');
  scheduleSave();
  pushToUser(u.uid, 'chat_message', { chatId, thread, message });
  pushToUser(peer.uid, 'chat_message', { chatId, thread, message });
  res.status(201).json({ chatId, thread, message });
});

// ---- GROUPS ----
app.get('/api/groups', (_req, res) => {
  const user = getAuthUser(_req);
  const groups = Object.values(db.groups)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 50)
    .map((g) => ({
      id: g.id,
      name: g.name,
      description: g.description,
      ownerId: g.ownerId,
      ownerName: g.ownerName,
      accentColor: g.accentColor,
      membersCount: g.membersCount,
      joined: Boolean(user && g.memberIds.includes(user.uid)),
    }));
  res.json({ groups });
});

app.post('/api/groups', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  const name = cleanStr(req.body?.name, 48);
  if (name.length < 3) {
    res.status(400).json({ error: 'Klub nomi kamida 3 ta belgi bo‘lsin.' });
    return;
  }
  const description = cleanStr(req.body?.description, 240) || 'O‘yin yaratuvchilar va geymerlar klubi.';
  const gid = makeId('grp');
  const group: StoredGroup = {
    id: gid,
    name,
    description,
    ownerId: u.uid,
    ownerName: u.displayName,
    accentColor: '#2563EB',
    membersCount: 1,
    memberIds: [u.uid],
    createdAt: Date.now(),
  };
  db.groups[gid] = group;
  scheduleSave();
  res.status(201).json({
    group: {
      id: group.id,
      name: group.name,
      description: group.description,
      ownerId: group.ownerId,
      ownerName: group.ownerName,
      accentColor: group.accentColor,
      membersCount: group.membersCount,
      joined: true,
    },
  });
});

app.post('/api/groups/:id/join', requireAuth, (req: AuthRequest, res) => {
  const u = req.authUser!;
  const group = db.groups[req.params.id];
  if (!group) {
    res.status(404).json({ error: 'Klub topilmadi.' });
    return;
  }
  if (!group.memberIds.includes(u.uid)) {
    group.memberIds.push(u.uid);
    group.membersCount = group.memberIds.length;
    scheduleSave();
  }
  res.json({
    group: {
      id: group.id,
      name: group.name,
      description: group.description,
      ownerId: group.ownerId,
      ownerName: group.ownerName,
      accentColor: group.accentColor,
      membersCount: group.membersCount,
      joined: true,
    },
  });
});

// ---- Serve Vite (dev) or static dist (prod) ----
async function start() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BloxForge server running on http://0.0.0.0:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Server boot error:', err);
  process.exit(1);
});
