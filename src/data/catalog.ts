import type { AvatarConfig, GameGenre, ShopCategory } from '../types';

export const HERO_BANNER_IMAGE = '/src/assets/images/hero_bloxforge_world_1797680748232.jpg';

export const COVER_IMAGES: Record<string, string> = {
  runner: '/src/assets/images/game_thumb_runner_1797680746786.jpg',
  obby: '/src/assets/images/game_thumb_obby_1797680748419.jpg',
  racing: '/src/assets/images/game_thumb_racing_1797680749277.jpg',
  defense: '/src/assets/images/game_thumb_defense_1797680749250.jpg',
  puzzle: '/src/assets/images/game_thumb_puzzle_1797680749976.jpg',
};

export const GENRE_META: Record<GameGenre, { label: string; color: string }> = {
  arcade: { label: 'Arkada', color: '#2563EB' },
  obby: { label: 'Obby / Platformer', color: '#059669' },
  racing: { label: 'Poyga', color: '#DC2626' },
  strategy: { label: 'Strategiya', color: '#D97706' },
  puzzle: { label: 'Boshqotirma', color: '#7C3AED' },
  action: { label: 'Harakatli', color: '#0284C7' },
  adventure: { label: 'Sarguzasht', color: '#0D9488' },
  shooter: { label: 'Otishma', color: '#B91C1C' },
  rpg: { label: 'RPG / Rollik', color: '#6D28D9' },
  simulation: { label: 'Simulyator', color: '#0369A1' },
  sports: { label: 'Sport', color: '#16A34A' },
  horror: { label: 'Qo‘rqinchli', color: '#334155' },
  music: { label: 'Musiqa / Ritm', color: '#DB2777' },
  education: { label: 'Ta’lim', color: '#4F46E5' },
  sandbox: { label: 'Sandbox / Qurilish', color: '#CA8A04' },
  survival: { label: 'Omon qolish', color: '#9A3412' },
  website: { label: 'Veb-sayt', color: '#0891B2' },
  tool: { label: 'Foydali vosita', color: '#475569' },
  other: { label: 'Boshqa', color: '#64748B' },
};

export const COVER_OPTIONS: { key: string; label: string; accent: string }[] = [
  { key: 'runner', label: 'Kosmik parvoz', accent: '#2563EB' },
  { key: 'obby', label: 'Osmon minorasi', accent: '#059669' },
  { key: 'racing', label: 'Sohil poygasi', accent: '#DC2626' },
  { key: 'defense', label: 'Qal’a himoyasi', accent: '#D97706' },
  { key: 'puzzle', label: 'Kristall xona', accent: '#7C3AED' },
  { key: 'svg_cyber', label: 'Geometrik fon', accent: '#0284C7' },
];

export const DEFAULT_AVATAR: AvatarConfig = {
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

export interface ShopCatalogItem {
  id: string;
  name: string;
  description: string;
  category: ShopCategory;
  price: number;
  previewColor: string;
  value: string;
}

export const SHOP_CATALOG: ShopCatalogItem[] = [
  // Bosh kiyimlar (Hats)
  { id: 'hat_crown', name: 'Oltin toj', description: 'Mashhur yaratuvchilar toji', category: 'hat', price: 250, previewColor: '#F59E0B', value: 'crown' },
  { id: 'hat_tiara', name: 'Qirolicha tiarasi', description: 'Nafis kristalli tiara', category: 'hat', price: 240, previewColor: '#EC4899', value: 'tiara' },
  { id: 'hat_cap', name: 'Pro kepka', description: 'Kobalt rangli sport kepkasi', category: 'hat', price: 110, previewColor: '#2563EB', value: 'cap' },
  { id: 'hat_beanie', name: 'Qishki shapka', description: 'Qizil trikotaj beanie shapka', category: 'hat', price: 90, previewColor: '#DC2626', value: 'beanie' },
  { id: 'hat_headphones', name: 'Studiya quloqchini', description: 'Geymer va dasturchilar quloqchini', category: 'hat', price: 180, previewColor: '#0F172A', value: 'headphones' },
  { id: 'hat_wizard', name: 'Sehrgar qalpog‘i', description: 'Yulduzli ko‘k kod ustasi qalpog‘i', category: 'hat', price: 320, previewColor: '#4F46E5', value: 'wizard' },
  { id: 'hat_halo', name: 'Farishta halqasi', description: 'Bosh uzra porloq oltin halqa', category: 'hat', price: 380, previewColor: '#FACC15', value: 'halo' },
  { id: 'hat_viking', name: 'Viking dubulg‘asi', description: 'Shoxli jasur jangchi dubulg‘asi', category: 'hat', price: 270, previewColor: '#64748B', value: 'viking' },
  { id: 'hat_bow', name: 'Qizil lenta (bant)', description: 'Qiz bola avatarlar uchun yorqin bant', category: 'hat', price: 85, previewColor: '#F43F5E', value: 'bow' },
  { id: 'hat_tophat', name: 'Klassik silindr', description: 'Tantanali qora shlyapa', category: 'hat', price: 210, previewColor: '#1E293B', value: 'tophat' },
  { id: 'hat_ninja', name: 'Ninja bog‘ichi', description: 'Qizil jangovar peshona tasma', category: 'hat', price: 150, previewColor: '#991B1B', value: 'ninja' },
  { id: 'hat_astronaut', name: 'Astronavt shlemi', description: 'Ochiq oyna kosmik shlem', category: 'hat', price: 420, previewColor: '#38BDF8', value: 'astronaut' },

  // Soch turmaklari (Hair)
  { id: 'hair_spiky', name: 'O‘tkir soch (Spiky)', description: 'Zamonaviy anime uslubidagi soch', category: 'hair', price: 70, previewColor: '#1E293B', value: 'spiky' },
  { id: 'hair_bob', name: 'Bob kare', description: 'Qizlar uchun klassik silliq soch', category: 'hair', price: 75, previewColor: '#7C2D12', value: 'bob' },
  { id: 'hair_ponytail', name: 'Ot dumi soch', description: 'Sportchi uzun bog‘langan soch', category: 'hair', price: 95, previewColor: '#B45309', value: 'ponytail' },
  { id: 'hair_curly', name: 'Jingalak soch', description: 'Hajmli jingalak soch turmagi', category: 'hair', price: 80, previewColor: '#3B2314', value: 'curly' },
  { id: 'hair_long', name: 'Uzun to‘lqinli soch', description: 'Yelkadan past uzun sochlar', category: 'hair', price: 120, previewColor: '#4C1D95', value: 'long' },
  { id: 'hair_bun', name: 'Chiroyli turmak (Bun)', description: 'Yuqoriga yig‘ilgan nafis soch', category: 'hair', price: 90, previewColor: '#9A3412', value: 'bun' },

  // Yuz ifodalari (Faces)
  { id: 'face_wink', name: 'Ko‘z qisish', description: 'Quvnoq do‘stona ifoda', category: 'face', price: 60, previewColor: '#F59E0B', value: 'wink' },
  { id: 'face_blush', name: 'Uyalgan tabassum', description: 'Pushti yonoqli yoqimli yuz', category: 'face', price: 70, previewColor: '#F472B6', value: 'blush' },
  { id: 'face_star', name: 'Yulduzli ko‘zlar', description: 'Hayrat va shodlik ifodasi', category: 'face', price: 130, previewColor: '#EAB308', value: 'star' },
  { id: 'face_determined', name: 'Qat’iyatli nigoh', description: 'G‘alabaga intiluvchi yuz', category: 'face', price: 95, previewColor: '#DC2626', value: 'determined' },
  { id: 'face_surprised', name: 'Hayron qolgan', description: 'Kutilmagan syurpriz ifodasi', category: 'face', price: 65, previewColor: '#0284C7', value: 'surprised' },

  // Aksessuar va orqa buyumlar (Accessories)
  { id: 'acc_visor', name: 'Futuristik ko‘zoynak', description: 'Yorqin moviy himoya ko‘zoynagi', category: 'accessory', price: 160, previewColor: '#0284C7', value: 'visor' },
  { id: 'acc_sunglasses', name: 'Qora quyosh ko‘zoynagi', description: 'Zamonaviy klassik ko‘zoynak', category: 'accessory', price: 100, previewColor: '#0F172A', value: 'sunglasses' },
  { id: 'acc_glasses', name: 'Arxitektor ko‘zoynagi', description: 'Ingichka romli aqlli ko‘zoynak', category: 'accessory', price: 85, previewColor: '#334155', value: 'glasses' },
  { id: 'acc_cape', name: 'Qahramon yopinchig‘i', description: 'Qizil qirollik pelerini', category: 'accessory', price: 290, previewColor: '#DC2626', value: 'cape' },
  { id: 'acc_wings', name: 'Oq farishta qanotlari', description: 'Yelka ortidagi keng qanotlar', category: 'accessory', price: 460, previewColor: '#E2E8F0', value: 'wings' },
  { id: 'acc_jetpack', name: 'Raketali jetpack', description: 'Parvoz uchun oltin/ko‘k dvigatel', category: 'accessory', price: 440, previewColor: '#F97316', value: 'jetpack' },
  { id: 'acc_scarf', name: 'Issiq sharf', description: 'Bo‘yindagi yorqin qishki sharf', category: 'accessory', price: 75, previewColor: '#E11D48', value: 'scarf' },
  { id: 'acc_sword', name: 'Samuray qilichi', description: 'Yelkada ko‘tarilgan kumush qilich', category: 'accessory', price: 340, previewColor: '#64748B', value: 'sword' },
  { id: 'acc_backpack', name: 'Sayohatchi ryukzagi', description: 'Sarguzashtlar uchun ryukzak', category: 'accessory', price: 140, previewColor: '#059669', value: 'backpack' },
  { id: 'acc_mask', name: 'Ninja niqobi', description: 'Qora sirli yuz niqobi', category: 'accessory', price: 130, previewColor: '#1E293B', value: 'mask' },

  // Kiyimlar (Shirts)
  { id: 'shirt_emerald', name: 'Zumrad kurtka', description: 'Zumrad yashil jamoa libosi', category: 'shirt', price: 90, previewColor: '#059669', value: '#059669' },
  { id: 'shirt_crimson', name: 'Poygachi kurtka', description: 'Tezkor qizil libos', category: 'shirt', price: 110, previewColor: '#DC2626', value: '#DC2626' },
  { id: 'shirt_pink', name: 'Pushti kiyim', description: 'Qizlar uchun yorqin pushti uslub', category: 'shirt', price: 95, previewColor: '#EC4899', value: '#EC4899' },
  { id: 'shirt_violet', name: 'Qirollik binafsha', description: 'Chuqur binafsha kiyim', category: 'shirt', price: 120, previewColor: '#7C3AED', value: '#7C3AED' },
  { id: 'shirt_black', name: 'Tungi ninja kiyimi', description: 'Minimalist qora libos', category: 'shirt', price: 150, previewColor: '#0F172A', value: '#0F172A' },
  { id: 'shirt_gold', name: 'Oltin zirh', description: 'Afsonaviy chempion kiyimi', category: 'shirt', price: 310, previewColor: '#D97706', value: '#D97706' },

  // Shimlar (Pants)
  { id: 'pants_black', name: 'Qora jinsi', description: 'Har qanday libosga mos shim', category: 'pants', price: 65, previewColor: '#0F172A', value: '#0F172A' },
  { id: 'pants_white', name: 'Oq klassik shim', description: 'Zamonaviy och rangli shim', category: 'pants', price: 80, previewColor: '#E2E8F0', value: '#E2E8F0' },
  { id: 'pants_pink', name: 'Pushti yubka/shim', description: 'Quvnoq pushti pastki libos', category: 'pants', price: 85, previewColor: '#DB2777', value: '#DB2777' },
  { id: 'pants_emerald', name: 'Zumrad sport shim', description: 'Qulay yashil sport shim', category: 'pants', price: 75, previewColor: '#047857', value: '#047857' },

  // Oyoq kiyimlar (Shoes)
  { id: 'shoes_red', name: 'Qizil krossovka', description: 'Tezkor yugurish krossovkasi', category: 'shoes', price: 60, previewColor: '#DC2626', value: '#DC2626' },
  { id: 'shoes_gold', name: 'Oltin botinka', description: 'Chempionlarning oltin poyabzali', category: 'shoes', price: 140, previewColor: '#F59E0B', value: '#F59E0B' },
  { id: 'shoes_cyan', name: 'Moviy sport oyoq kiyim', description: 'Yengil zamonaviy krossovka', category: 'shoes', price: 65, previewColor: '#0284C7', value: '#0284C7' },

  // Auralar (Auras)
  { id: 'aura_gold', name: 'Quyosh aurasi', description: 'Oltin halqa porlashi', category: 'aura', price: 320, previewColor: '#F59E0B', value: 'gold' },
  { id: 'aura_cobalt', name: 'Elektr ko‘k aura', description: 'Moviy energiya halqasi', category: 'aura', price: 280, previewColor: '#2563EB', value: 'cobalt' },
  { id: 'aura_emerald', name: 'Zumrad aura', description: 'Yashil tabiat nuri', category: 'aura', price: 280, previewColor: '#10B981', value: 'emerald' },
  { id: 'aura_rose', name: 'Pushti yulduz aurasi', description: 'Yumshoq pushti porlash', category: 'aura', price: 300, previewColor: '#EC4899', value: 'rose' },
  { id: 'aura_violet', name: 'Sehrli binafsha aura', description: 'Sirli binafsha halqa', category: 'aura', price: 340, previewColor: '#7C3AED', value: 'violet' },
  { id: 'aura_flame', name: 'Olovli aura', description: 'Qizil-olovrang jangovar aura', category: 'aura', price: 420, previewColor: '#F97316', value: 'flame' },
  { id: 'aura_rainbow', name: 'Kamalak aurasi', description: 'Ko‘p rangli noyob aura', category: 'aura', price: 500, previewColor: '#8B5CF6', value: 'rainbow' },

  // Studiya (Studio packs)
  { id: 'studio_pack', name: 'Pro O‘yin shabloni', description: 'Kengaytirilgan fizika va boshqaruv belgisi', category: 'studio', price: 200, previewColor: '#059669', value: 'physics_pack' },
  { id: 'studio_audio', name: 'Ovoz sintezator to‘plami', description: 'O‘yinlar uchun ovoz to‘plami nishoni', category: 'studio', price: 180, previewColor: '#2563EB', value: 'audio_pack' },
];

export interface BadgeDef {
  id: string;
  title: string;
  description: string;
  color: string;
}

export const BADGE_CATALOG: BadgeDef[] = [
  { id: 'welcome', title: 'Ilk qadam', description: 'BloxForge akkountini ochdi', color: '#2563EB' },
  { id: 'creator', title: 'O‘yin yaratuvchi', description: 'O‘zining ilk o‘yinini chop etdi', color: '#059669' },
  { id: 'collector', title: 'Kolleksioner', description: 'Do‘kondan buyum xarid qildi', color: '#D97706' },
  { id: 'buyer', title: 'O‘yin xaridori', description: 'ForgeCoins bilan o‘yin sotib oldi', color: '#EC4899' },
  { id: 'social', title: 'Do‘stona', description: 'Birinchi do‘stini qo‘shdi', color: '#7C3AED' },
  { id: 'mobile_pro', title: 'Mobil o‘yinchi', description: 'O‘yinni telefonga yuklab oldi', color: '#0284C7' },
  { id: 'daily_hero', title: 'Kundalik faol', description: 'Kundalik mukofotni oldi', color: '#DC2626' },
];
