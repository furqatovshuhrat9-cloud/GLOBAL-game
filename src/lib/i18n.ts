import type { LangCode } from '../types';

export interface Translations {
  nav: {
    discover: string;
    studio: string;
    shop: string;
    social: string;
    profile: string;
    signIn: string;
    openNewWindow: string;
  };
  hero: {
    title: string;
    subtitle: string;
    createBtn: string;
    browseBtn: string;
  };
  stats: {
    items: string;
    plays: string;
    downloads: string;
    creators: string;
  };
  catalog: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    all: string;
    gamesOnly: string;
    websitesOnly: string;
    sortPopular: string;
    sortDownloads: string;
    sortNewest: string;
    sortFavorites: string;
    emptyTitle: string;
    emptySubtitle: string;
    noMatchesTitle: string;
    noMatchesSubtitle: string;
    openStudio: string;
    playFree: string;
    openSite: string;
    free: string;
    buyTag: string;
    playsWord: string;
    typeGame: string;
    typeWebsite: string;
    modeLink: string;
  };
  studio: {
    title: string;
    subtitle: string;
    clear: string;
    delete: string;
    confirmDelete: string;
    run: string;
    downloadHtml: string;
    publish: string;
    update: string;
    saving: string;
    contentType: string;
    sourceMode: string;
    modeCode: string;
    modeLink: string;
    externalUrl: string;
    name: string;
    genre: string;
    presetCover: string;
    priceLabel: string;
    controlsHint: string;
    visibility: string;
    public: string;
    private: string;
    mobile: string;
    description: string;
    uploadCover: string;
    saveCover: string;
    liveResult: string;
    phone: string;
    tablet: string;
    wide: string;
    fullscreen: string;
    newWindow: string;
    qualityTitle: string;
  };
  player: {
    comments: string;
    leaderboard: string;
    about: string;
    buyOwnership: string;
    owned: string;
    freePlayNote: string;
    download: string;
    code: string;
    save: string;
    saved: string;
    deleteMine: string;
    confirmDeleteMine: string;
    openExternal: string;
    commentPlaceholder: string;
    noComments: string;
    noScores: string;
    rating: string;
    controls: string;
    price: string;
    quality: string;
    downloads: string;
    version: string;
    type: string;
  };
  shop: {
    title: string;
    subtitle: string;
    balance: string;
    searchPlaceholder: string;
    owned: string;
    buy: string;
    equip: string;
    equipped: string;
    available: string;
    blocky: string;
    boy: string;
    girl: string;
  };
  social: {
    title: string;
    subtitle: string;
    players: string;
    friends: string;
    chat: string;
    groups: string;
    searchPlaceholder: string;
    addFriend: string;
    message: string;
    pending: string;
    isFriend: string;
    accept: string;
    createGroup: string;
    join: string;
    joined: string;
    noMessages: string;
    selectChat: string;
    messagePlaceholder: string;
    send: string;
    signInPrompt: string;
  };
  profile: {
    signInTitle: string;
    signInDesc: string;
    signInBtn: string;
    signOut: string;
    dailyBonus: string;
    dailyClaimed: string;
    tabOverview: string;
    tabAvatar: string;
    tabCreations: string;
    tabWallet: string;
    tabInbox: string;
    tabSettings: string;
    country: string;
    language: string;
    theme: string;
    light: string;
    dark: string;
    saveChanges: string;
    saveAvatar: string;
    downloadAvatar: string;
    shopBtn: string;
    myCreations: string;
    purchased: string;
    favorites: string;
    inventory: string;
    walletHistory: string;
    notifications: string;
    privacy: string;
  };
  footer: {
    tagline: string;
    openNewWindow: string;
  };
}

export const TRANSLATIONS: Record<LangCode, Translations> = {
  uz: {
    nav: {
      discover: 'Katalog',
      studio: 'Studiya',
      shop: 'Do‘kon',
      social: 'Do‘stlar',
      profile: 'Profil',
      signIn: 'Kirish',
      openNewWindow: 'Yangi oynada ochish',
    },
    hero: {
      title: 'O‘yin va sayt yarating, dunyo bilan bo‘lishing va telefonda o‘ynang',
      subtitle:
        'BloxForge — global o‘yinlar va veb-saytlar bazasi. Kod yozing yoki havola qo‘shing, darhol sinang, hamma uchun bepul o‘ynatib, xohlovchilarga sotib olish imkonini bering.',
      createBtn: 'Yaratish / Yuklash',
      browseBtn: 'Katalogni ko‘rish',
    },
    stats: {
      items: 'O‘yin va saytlar',
      plays: 'Jami o‘ynalgan',
      downloads: 'Telefonga yuklangan',
      creators: 'Faol yaratuvchilar',
    },
    catalog: {
      title: 'Global o‘yinlar va saytlar katalogi',
      subtitle:
        'Hamma o‘yinlarni bepul o‘ynang. Pullik loyihalarni sotib olsangiz, kod va oflayn yuklash ochiladi.',
      searchPlaceholder: 'Nom, tavsif yoki muallif qidirish...',
      all: 'Barchasi',
      gamesOnly: 'O‘yinlar',
      websitesOnly: 'Saytlar',
      sortPopular: 'Eng mashhur',
      sortDownloads: 'Ko‘p yuklangan',
      sortNewest: 'Eng yangi',
      sortFavorites: 'Sevimlilar',
      emptyTitle: 'Hozircha 0 ta loyiha',
      emptySubtitle:
        'Global bazada hali birorta ham o‘yin yoki sayt yo‘q. Birinchi bo‘lib Kod Studiyasida qo‘shing!',
      noMatchesTitle: 'Hech narsa topilmadi',
      noMatchesSubtitle: 'Qidiruv so‘zini yoki janrni o‘zgartirib ko‘ring.',
      openStudio: 'Studiya ochish',
      playFree: 'Bepul o‘ynash',
      openSite: 'Saytni ochish',
      free: 'Bepul',
      buyTag: 'Sotib olish',
      playsWord: 'o‘yin',
      typeGame: 'O‘yin',
      typeWebsite: 'Sayt',
      modeLink: 'Link',
    },
    studio: {
      title: 'Kod va Sayt Studiyasi',
      subtitle:
        'Kod yozing yoki link orqali o‘yin/sayt yuklang, telefon/planshet/kompyuterda sinang va sifatiga qarab ForgeCoins yutib oling.',
      clear: 'Tozalash',
      delete: 'O‘chirish',
      confirmDelete: 'Ha, o‘chirish',
      run: 'Ishga tushirish',
      downloadHtml: 'HTML yuklash',
      publish: 'Bazaga chop etish',
      update: 'Yangilash',
      saving: 'Saqlanmoqda...',
      contentType: 'Turi',
      sourceMode: 'Yuklash usuli',
      modeCode: 'Kod orqali',
      modeLink: 'Link (URL) orqali',
      externalUrl: 'O‘yin yoki sayt havolasi (https://...)',
      name: 'Nomi',
      genre: 'Janr',
      presetCover: 'Tayyor muqova',
      priceLabel: 'Sotib olish narxi (FC, 0 = Bepul)',
      controlsHint: 'Boshqaruv eslatmasi',
      visibility: 'Ko‘rinish',
      public: 'Ommaviy',
      private: 'Shaxsiy',
      mobile: 'Mobil',
      description: 'Tavsif',
      uploadCover: 'Yuklash',
      saveCover: 'Saqlash',
      liveResult: 'Jonli natija',
      phone: 'Telefon',
      tablet: 'Planshet',
      wide: 'Keng',
      fullscreen: 'To‘liq oyna',
      newWindow: 'Yangi oynada ochish',
      qualityTitle: 'Sifat va mukofot',
    },
    player: {
      comments: 'Izohlar',
      leaderboard: 'Reyting',
      about: 'Haqida',
      buyOwnership: 'Sotib olish (kod va yuklash)',
      owned: 'Sotib olingan',
      freePlayNote: 'O‘ynash hamma uchun bepul! Kod va oflayn yuklash uchun sotib oling.',
      download: 'Yuklab olish',
      code: 'Kod',
      save: 'Saqlash',
      saved: 'Saqlangan',
      deleteMine: 'O‘z loyihamni o‘chirish',
      confirmDeleteMine: 'Tasdiqlang: butunlay o‘chirish',
      openExternal: 'Yangi oynada ochish',
      commentPlaceholder: 'Fikringizni yozing...',
      noComments: 'Birinchi bo‘lib fikr qoldiring. Fikringiz muallifga xabar bo‘lib boradi!',
      noScores: 'Hali rekordlar qayd etilmagan.',
      rating: 'Baho',
      controls: 'Boshqaruv',
      price: 'Sotib olish narxi',
      quality: 'Sifat bahosi',
      downloads: 'Yuklab olishlar',
      version: 'Versiya',
      type: 'Turi',
    },
    shop: {
      title: 'Avatar va Studiya Do‘koni',
      subtitle:
        'Bosh kiyimlar, sochlar, yuzlar, kiyimlar, qanotlar, auralar va studiya to‘plamlarini xarid qiling.',
      balance: 'Balans',
      searchPlaceholder: 'Buyum qidirish...',
      owned: 'Olingan',
      buy: 'Sotib olish',
      equip: 'Taqish',
      equipped: 'Taqilgan',
      available: 'Mavjud',
      blocky: 'Kubik',
      boy: 'O‘g‘il',
      girl: 'Qiz',
    },
    social: {
      title: 'Do‘stlar, Chat va Klublar',
      subtitle:
        'O‘yinchilar bilan do‘stlashing, jonli chatda yozishing va yaratuvchilar klublarini tuzing.',
      players: 'O‘yinchilar',
      friends: 'Do‘stlar',
      chat: 'Chat',
      groups: 'Klublar',
      searchPlaceholder: 'Ism yoki @nik bo‘yicha qidirish...',
      addFriend: 'Do‘st qo‘shish',
      message: 'Yozish',
      pending: 'So‘rov kutilmoqda',
      isFriend: 'Do‘stingiz',
      accept: 'Qabul',
      createGroup: 'Klub ochish',
      join: 'Qo‘shilish',
      joined: 'A’zo bo‘lingan',
      noMessages: 'Hali xabarlar yo‘q. Birinchi bo‘lib salom yozing!',
      selectChat: 'Suhbat boshlash uchun do‘stingizni yoki o‘yinchini tanlang.',
      messagePlaceholder: 'Xabar yozing...',
      send: 'Yuborish',
      signInPrompt: 'Do‘stlar va chatdan foydalanish uchun akkountga kiring.',
    },
    profile: {
      signInTitle: 'Shaxsiy akkountingizga kiring',
      signInDesc:
        'Avataringizni yarating, ForgeCoins yig‘ing, do‘stlar qo‘shing, chatda yozishing va o‘yin yoki saytlaringizni bulutda saqlang.',
      signInBtn: 'Google orqali kirish',
      signOut: 'Chiqish',
      dailyBonus: 'Kunlik bonus (+100 FC)',
      dailyClaimed: 'Bugungi bonus olingan',
      tabOverview: 'Umumiy',
      tabAvatar: 'Avatar',
      tabCreations: 'Loyihalarim',
      tabWallet: 'Hamyon va Inventar',
      tabInbox: 'Xabarlar',
      tabSettings: 'Sozlamalar',
      country: 'Davlat',
      language: 'Til',
      theme: 'Mavzu',
      light: 'Yorug‘ rejim',
      dark: 'Tungi rejim',
      saveChanges: 'O‘zgarishlarni saqlash',
      saveAvatar: 'Avatarni saqlash',
      downloadAvatar: 'Avatarni PNG yuklab olish',
      shopBtn: 'Do‘kon',
      myCreations: 'Men yaratgan o‘yin va saytlar',
      purchased: 'Sotib olingan loyihalar',
      favorites: 'Sevimli loyihalarim',
      inventory: 'Inventar',
      walletHistory: 'Hamyon tarixi',
      notifications: 'Bildirishnomalar',
      privacy: 'Maxfiylik va xavfsizlik',
    },
    footer: {
      tagline: 'BloxForge. Global o‘yinlar, saytlar va kod studiyasi.',
      openNewWindow: 'BloxForge-ni yangi oynada ochish',
    },
  },
  en: {
    nav: {
      discover: 'Catalog',
      studio: 'Studio',
      shop: 'Shop',
      social: 'Social',
      profile: 'Profile',
      signIn: 'Sign In',
      openNewWindow: 'Open in new window',
    },
    hero: {
      title: 'Create games & websites, share globally and play anywhere',
      subtitle:
        'BloxForge is a global games and websites database. Write code or submit a link, preview on any device, let everyone play for free, and sell source/download access with ForgeCoins.',
      createBtn: 'Create / Upload',
      browseBtn: 'Browse Catalog',
    },
    stats: {
      items: 'Games & sites',
      plays: 'Total plays',
      downloads: 'Downloads',
      creators: 'Active creators',
    },
    catalog: {
      title: 'Global Games & Websites Catalog',
      subtitle:
        'Every project is free to play. Buying a paid item unlocks source code and offline download.',
      searchPlaceholder: 'Search title, description, or author...',
      all: 'All',
      gamesOnly: 'Games',
      websitesOnly: 'Websites',
      sortPopular: 'Most Popular',
      sortDownloads: 'Most Downloaded',
      sortNewest: 'Newest',
      sortFavorites: 'Favorites',
      emptyTitle: '0 items yet',
      emptySubtitle:
        'The global database is empty right now. Be the first to publish a game or website in the Studio!',
      noMatchesTitle: 'Nothing found',
      noMatchesSubtitle: 'Try changing your search term or genre filter.',
      openStudio: 'Open Studio',
      playFree: 'Play Free',
      openSite: 'Open Site',
      free: 'Free',
      buyTag: 'Buy',
      playsWord: 'plays',
      typeGame: 'Game',
      typeWebsite: 'Website',
      modeLink: 'Link',
    },
    studio: {
      title: 'Code & Website Studio',
      subtitle:
        'Write HTML/JS code or upload via link, preview on phone/tablet/desktop, and earn ForgeCoins based on quality.',
      clear: 'Clear',
      delete: 'Delete',
      confirmDelete: 'Confirm delete',
      run: 'Run',
      downloadHtml: 'Download HTML',
      publish: 'Publish',
      update: 'Update',
      saving: 'Saving...',
      contentType: 'Type',
      sourceMode: 'Upload method',
      modeCode: 'Write code',
      modeLink: 'Via link (URL)',
      externalUrl: 'Game or website URL (https://...)',
      name: 'Title',
      genre: 'Genre',
      presetCover: 'Preset cover',
      priceLabel: 'Buy price (FC, 0 = Free)',
      controlsHint: 'Controls hint',
      visibility: 'Visibility',
      public: 'Public',
      private: 'Private',
      mobile: 'Mobile',
      description: 'Description',
      uploadCover: 'Upload',
      saveCover: 'Save',
      liveResult: 'Live preview',
      phone: 'Phone',
      tablet: 'Tablet',
      wide: 'Wide',
      fullscreen: 'Fullscreen',
      newWindow: 'Open in new window',
      qualityTitle: 'Quality & reward',
    },
    player: {
      comments: 'Reviews',
      leaderboard: 'Leaderboard',
      about: 'About',
      buyOwnership: 'Buy (code & download)',
      owned: 'Purchased',
      freePlayNote: 'Playing is free for everyone! Buy to unlock source code & offline download.',
      download: 'Download',
      code: 'Code',
      save: 'Save',
      saved: 'Saved',
      deleteMine: 'Delete my project',
      confirmDeleteMine: 'Confirm: delete permanently',
      openExternal: 'Open in new window',
      commentPlaceholder: 'Write a review...',
      noComments: 'Be the first to review! The author will receive a notification.',
      noScores: 'No high scores recorded yet.',
      rating: 'Rating',
      controls: 'Controls',
      price: 'Buy price',
      quality: 'Quality score',
      downloads: 'Downloads',
      version: 'Version',
      type: 'Type',
    },
    shop: {
      title: 'Avatar & Studio Shop',
      subtitle: 'Buy hats, hair, faces, outfits, wings, auras, and studio packs with ForgeCoins.',
      balance: 'Balance',
      searchPlaceholder: 'Search items...',
      owned: 'Owned',
      buy: 'Buy',
      equip: 'Equip',
      equipped: 'Equipped',
      available: 'Owned',
      blocky: 'Blocky',
      boy: 'Boy',
      girl: 'Girl',
    },
    social: {
      title: 'Friends, Chat & Clubs',
      subtitle: 'Add friends, chat in real time, and build creator clubs.',
      players: 'Players',
      friends: 'Friends',
      chat: 'Chat',
      groups: 'Clubs',
      searchPlaceholder: 'Search name or @handle...',
      addFriend: 'Add friend',
      message: 'Message',
      pending: 'Pending',
      isFriend: 'Friend',
      accept: 'Accept',
      createGroup: 'Create club',
      join: 'Join',
      joined: 'Joined',
      noMessages: 'No messages yet. Say hi!',
      selectChat: 'Pick a friend or player to start chatting.',
      messagePlaceholder: 'Type a message...',
      send: 'Send',
      signInPrompt: 'Sign in to access friends and real-time chat.',
    },
    profile: {
      signInTitle: 'Sign in to your account',
      signInDesc:
        'Customize your avatar, earn ForgeCoins, add friends, chat live, and save your games and websites in the cloud.',
      signInBtn: 'Sign in with Google',
      signOut: 'Sign Out',
      dailyBonus: 'Daily Bonus (+100 FC)',
      dailyClaimed: 'Claimed today',
      tabOverview: 'Overview',
      tabAvatar: 'Avatar',
      tabCreations: 'My Projects',
      tabWallet: 'Wallet & Inventory',
      tabInbox: 'Inbox',
      tabSettings: 'Settings',
      country: 'Country',
      language: 'Language',
      theme: 'Theme',
      light: 'Light mode',
      dark: 'Dark mode',
      saveChanges: 'Save changes',
      saveAvatar: 'Save avatar',
      downloadAvatar: 'Download avatar PNG',
      shopBtn: 'Shop',
      myCreations: 'My games & websites',
      purchased: 'Purchased projects',
      favorites: 'Favorite projects',
      inventory: 'Inventory',
      walletHistory: 'Wallet history',
      notifications: 'Notifications',
      privacy: 'Privacy & security',
    },
    footer: {
      tagline: 'BloxForge. Global games, websites, and code studio.',
      openNewWindow: 'Open BloxForge in new window',
    },
  },
  ru: {
    nav: {
      discover: 'Каталог',
      studio: 'Студия',
      shop: 'Магазин',
      social: 'Друзья',
      profile: 'Профиль',
      signIn: 'Войти',
      openNewWindow: 'Открыть в новом окне',
    },
    hero: {
      title: 'Создавайте игры и сайты, делитесь с миром и играйте везде',
      subtitle:
        'BloxForge — глобальная база игр и веб-сайтов. Пишите код или добавляйте ссылку, тестируйте на любом устройстве и продавайте доступ к коду за ForgeCoins.',
      createBtn: 'Создать / Загрузить',
      browseBtn: 'Открыть каталог',
    },
    stats: {
      items: 'Игры и сайты',
      plays: 'Всего запусков',
      downloads: 'Загрузок',
      creators: 'Авторы',
    },
    catalog: {
      title: 'Глобальный каталог игр и сайтов',
      subtitle:
        'Играть можно бесплатно. Покупка открывает исходный код и скачивание офлайн.',
      searchPlaceholder: 'Поиск по названию или автору...',
      all: 'Все',
      gamesOnly: 'Игры',
      websitesOnly: 'Сайты',
      sortPopular: 'Популярные',
      sortDownloads: 'Скачиваемые',
      sortNewest: 'Новые',
      sortFavorites: 'Избранные',
      emptyTitle: 'Пока 0 проектов',
      emptySubtitle:
        'В глобальной базе пока нет игр или сайтов. Опубликуйте первый проект в Студии!',
      noMatchesTitle: 'Ничего не найдено',
      noMatchesSubtitle: 'Попробуйте изменить поиск или жанр.',
      openStudio: 'Открыть Студию',
      playFree: 'Играть бесплатно',
      openSite: 'Открыть сайт',
      free: 'Бесплатно',
      buyTag: 'Купить',
      playsWord: 'игр',
      typeGame: 'Игра',
      typeWebsite: 'Сайт',
      modeLink: 'Ссылка',
    },
    studio: {
      title: 'Студия кода и сайтов',
      subtitle:
        'Пишите код или добавляйте ссылку на игру/сайт, проверяйте на разных экранах и получайте ForgeCoins за качество.',
      clear: 'Очистить',
      delete: 'Удалить',
      confirmDelete: 'Подтвердить удаление',
      run: 'Запустить',
      downloadHtml: 'Скачать HTML',
      publish: 'Опубликовать',
      update: 'Обновить',
      saving: 'Сохранение...',
      contentType: 'Тип',
      sourceMode: 'Способ загрузки',
      modeCode: 'Код',
      modeLink: 'По ссылке (URL)',
      externalUrl: 'Ссылка на игру или сайт (https://...)',
      name: 'Название',
      genre: 'Жанр',
      presetCover: 'Готовая обложка',
      priceLabel: 'Цена покупки (FC, 0 = Бесплатно)',
      controlsHint: 'Подсказка управления',
      visibility: 'Видимость',
      public: 'Публичный',
      private: 'Приватный',
      mobile: 'Мобильный',
      description: 'Описание',
      uploadCover: 'Загрузить',
      saveCover: 'Сохранить',
      liveResult: 'Предпросмотр',
      phone: 'Телефон',
      tablet: 'Планшет',
      wide: 'Широкий',
      fullscreen: 'На весь экран',
      newWindow: 'В новом окне',
      qualityTitle: 'Качество и награда',
    },
    player: {
      comments: 'Отзывы',
      leaderboard: 'Рейтинг',
      about: 'О проекте',
      buyOwnership: 'Купить (код и загрузка)',
      owned: 'Куплено',
      freePlayNote: 'Играть бесплатно! Покупка открывает код и скачивание.',
      download: 'Скачать',
      code: 'Код',
      save: 'Сохранить',
      saved: 'Сохранено',
      deleteMine: 'Удалить мой проект',
      confirmDeleteMine: 'Подтвердить: удалить навсегда',
      openExternal: 'В новом окне',
      commentPlaceholder: 'Напишите отзыв...',
      noComments: 'Оставьте первый отзыв! Автор получит уведомление.',
      noScores: 'Рекордов пока нет.',
      rating: 'Оценка',
      controls: 'Управление',
      price: 'Цена покупки',
      quality: 'Качество',
      downloads: 'Загрузки',
      version: 'Версия',
      type: 'Тип',
    },
    shop: {
      title: 'Магазин аватаров и студии',
      subtitle: 'Покупайте шапки, прически, лица, одежду, крылья, ауры и наборы.',
      balance: 'Баланс',
      searchPlaceholder: 'Поиск предметов...',
      owned: 'Куплено',
      buy: 'Купить',
      equip: 'Надеть',
      equipped: 'Надето',
      available: 'Есть',
      blocky: 'Кубик',
      boy: 'Мальчик',
      girl: 'Девочка',
    },
    social: {
      title: 'Друзья, Чат и Клубы',
      subtitle: 'Добавляйте друзей, переписывайтесь в чате и создавайте клубы.',
      players: 'Игроки',
      friends: 'Друзья',
      chat: 'Чат',
      groups: 'Клубы',
      searchPlaceholder: 'Поиск имени или @ника...',
      addFriend: 'Добавить',
      message: 'Написать',
      pending: 'Ожидание',
      isFriend: 'Друг',
      accept: 'Принять',
      createGroup: 'Создать клуб',
      join: 'Вступить',
      joined: 'Вы в клубе',
      noMessages: 'Сообщений пока нет. Напишите первым!',
      selectChat: 'Выберите друга или игрока, чтобы начать чат.',
      messagePlaceholder: 'Введите сообщение...',
      send: 'Отправить',
      signInPrompt: 'Войдите, чтобы пользоваться друзьями и чатом.',
    },
    profile: {
      signInTitle: 'Войдите в свой аккаунт',
      signInDesc:
        'Настраивайте аватар, зарабатывайте ForgeCoins, общайтесь в чате и сохраняйте проекты в облаке.',
      signInBtn: 'Войти через Google',
      signOut: 'Выйти',
      dailyBonus: 'Бонус (+100 FC)',
      dailyClaimed: 'Получено сегодня',
      tabOverview: 'Обзор',
      tabAvatar: 'Аватар',
      tabCreations: 'Мои проекты',
      tabWallet: 'Кошелёк и Инвентарь',
      tabInbox: 'Уведомления',
      tabSettings: 'Настройки',
      country: 'Страна',
      language: 'Язык',
      theme: 'Тема',
      light: 'Светлая тема',
      dark: 'Тёмная тема',
      saveChanges: 'Сохранить изменения',
      saveAvatar: 'Сохранить аватар',
      downloadAvatar: 'Скачать аватар PNG',
      shopBtn: 'Магазин',
      myCreations: 'Мои игры и сайты',
      purchased: 'Купленные проекты',
      favorites: 'Избранные проекты',
      inventory: 'Инвентарь',
      walletHistory: 'История кошелька',
      notifications: 'Уведомления',
      privacy: 'Приватность и безопасность',
    },
    footer: {
      tagline: 'BloxForge. Глобальные игры, сайты и студия кода.',
      openNewWindow: 'Открыть BloxForge в новом окне',
    },
  },
};

export const GENRE_LABELS: Record<LangCode, Record<string, string>> = {
  uz: {
    arcade: 'Arkada',
    obby: 'Obby / Platformer',
    racing: 'Poyga',
    strategy: 'Strategiya',
    puzzle: 'Boshqotirma',
    action: 'Harakatli',
    adventure: 'Sarguzasht',
    shooter: 'Otishma',
    rpg: 'RPG / Rollik',
    simulation: 'Simulyator',
    sports: 'Sport',
    horror: 'Qo‘rqinchli',
    music: 'Musiqa / Ritm',
    education: 'Ta’lim',
    sandbox: 'Sandbox / Qurilish',
    survival: 'Omon qolish',
    website: 'Veb-sayt',
    tool: 'Foydali vosita',
    other: 'Boshqa',
  },
  en: {
    arcade: 'Arcade',
    obby: 'Obby / Platformer',
    racing: 'Racing',
    strategy: 'Strategy',
    puzzle: 'Puzzle',
    action: 'Action',
    adventure: 'Adventure',
    shooter: 'Shooter',
    rpg: 'RPG',
    simulation: 'Simulation',
    sports: 'Sports',
    horror: 'Horror',
    music: 'Music / Rhythm',
    education: 'Education',
    sandbox: 'Sandbox',
    survival: 'Survival',
    website: 'Website',
    tool: 'Utility Tool',
    other: 'Other',
  },
  ru: {
    arcade: 'Аркада',
    obby: 'Обби / Платформер',
    racing: 'Гонки',
    strategy: 'Стратегия',
    puzzle: 'Головоломка',
    action: 'Экшен',
    adventure: 'Приключения',
    shooter: 'Шутер',
    rpg: 'РПГ',
    simulation: 'Симулятор',
    sports: 'Спорт',
    horror: 'Хоррор',
    music: 'Музыка / Ритм',
    education: 'Обучение',
    sandbox: 'Песочница',
    survival: 'Выживание',
    website: 'Веб-сайт',
    tool: 'Инструмент',
    other: 'Другое',
  },
};
