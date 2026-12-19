export type GameGenre =
  | 'arcade'
  | 'obby'
  | 'racing'
  | 'strategy'
  | 'puzzle'
  | 'action'
  | 'adventure'
  | 'shooter'
  | 'rpg'
  | 'simulation'
  | 'sports'
  | 'horror'
  | 'music'
  | 'education'
  | 'sandbox'
  | 'survival'
  | 'website'
  | 'tool'
  | 'other';

export type ContentType = 'game' | 'website';
export type SourceMode = 'code' | 'link';
export type PrivacyLevel = 'public' | 'friends' | 'private';
export type MessagePrivacy = 'everyone' | 'friends' | 'nobody';
export type ShopCategory = 'hat' | 'hair' | 'face' | 'shirt' | 'pants' | 'shoes' | 'accessory' | 'aura' | 'studio';
export type LangCode = 'uz' | 'en' | 'ru';
export type AppView = 'discover' | 'studio' | 'shop' | 'social' | 'profile';
export type AvatarBodyType = 'boy' | 'girl' | 'blocky';

export interface AvatarConfig {
  bodyType?: AvatarBodyType;
  skinColor: string;
  hairColor: string;
  hairStyle?: string;
  shirtColor: string;
  pantsColor: string;
  shoesColor?: string;
  hat: string;
  accessory: string;
  aura: string;
  face: string;
}

export interface PublicProfile {
  uid: string;
  username: string;
  displayName: string;
  bio: string;
  statusMessage?: string;
  country?: string;
  avatarConfig: AvatarConfig;
  level: number;
  xp: number;
  gamesCount: number;
  friendsCount: number;
  followersCount?: number;
  badges: string[];
  equippedItems?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PrivateAccount {
  uid: string;
  email: string;
  forgeCoins: number;
  lastDailyClaim: string;
  privacyProfile: PrivacyLevel;
  privacyMessages: MessagePrivacy;
  privacyInventory: PrivacyLevel;
  parentalMode: boolean;
  soundEnabled: boolean;
  themeMode: 'light' | 'dark';
  preferredLang: LangCode;
  updatedAt?: unknown;
}

export interface GameRecord {
  id: string;
  title: string;
  description: string;
  genre: GameGenre;
  itemType?: ContentType;
  sourceMode?: SourceMode;
  externalUrl?: string;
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
  price?: number;
  qualityScore?: number;
  playsCount: number;
  likesCount: number;
  favoritesCount: number;
  downloadsCount: number;
  version: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PurchasedGame {
  gameId: string;
  title: string;
  price: number;
  authorName: string;
  purchasedAt?: unknown;
}

export interface GameComment {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  text: string;
  rating: number;
  createdAt?: unknown;
}

export interface GameScore {
  id: string;
  userId: string;
  displayName: string;
  handle: string;
  score: number;
  updatedAt?: unknown;
}

export interface FavoriteGame {
  gameId: string;
  title: string;
  genre: string;
  coverKey: string;
  authorName: string;
  createdAt?: unknown;
}

export interface InventoryItem {
  itemId: string;
  name: string;
  category: ShopCategory;
  price: number;
  purchasedAt?: unknown;
}

export interface CoinTransaction {
  id: string;
  amount: number;
  type: 'daily' | 'shop' | 'publish' | 'achievement' | 'welcome';
  description: string;
  createdAt?: unknown;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  category: 'social' | 'game' | 'reward' | 'system';
  read: boolean;
  createdAt?: unknown;
}

export interface FriendRequest {
  id: string;
  fromUid: string;
  fromName: string;
  fromHandle: string;
  toUid: string;
  toName: string;
  toHandle: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GroupRecord {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  ownerName: string;
  accentColor: string;
  membersCount: number;
  createdAt?: unknown;
}

export interface ChatThread {
  id: string;
  participants: string[];
  participantNames: Record<string, string>;
  participantHandles: Record<string, string>;
  lastMessage: string;
  lastSenderId: string;
  updatedAt?: unknown;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderHandle: string;
  text: string;
  createdAt?: unknown;
}
