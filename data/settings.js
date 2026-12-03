/* Настройки сайта. Меняйте значения справа от двоеточия, кавычки не удаляйте. */
window.SETTINGS = {
  brand: "World of Food",
  brandSub: "Новосибирск · 54",
  contactName: "Ирина",
  phone: "+7 (966) 991-96-99",
  phoneRaw: "+79669919699",
  vk: "https://vk.ru/world_of_food_54",
  vkMessage: "https://vk.me/world_of_food_54",
  telegram: "",          // ссылка, например "https://t.me/имя" — пусто = кнопки нет
  max: "",               // ссылка на MAX — пусто = кнопки нет
  siteUrl: "https://glkdop.github.io/worldoffood54", // адрес сайта после публикации (нужен для ссылки на заказ)

  // Сезон оформления: "newyear" — отдельная новогодняя секция с дедлайном; "festive" / "none" — без неё
  season: "newyear",
  newYearDeadline: "2026-12-27", // последний день приёма новогодних заказов

  hours: "9:00–22:00",
  replyTime: "в течение часа",

  minOrder: 3600,          // минимальный заказ, ₽
  freeDeliveryFrom: 25000, // бесплатная доставка от, ₽
  leadTimeHours: 24,       // предзаказ обычно за 24 часа, к праздникам — за 3 дня

  zones: [
    { id: "nsk", title: "Новосибирск", note: "По тарифу Яндекс Доставки" },
    { id: "akadem", title: "Академгородок", note: "Условия и стоимость согласуем отдельно" },
    { id: "berdsk", title: "Бердск", note: "Условия и стоимость согласуем отдельно" },
    { id: "pickup", title: "Самовывоз", note: "Ленинский район, адрес после подтверждения" }
  ],

  // Онлайн-заявка через Яндекс Формы (пошаговая инструкция — «Инструкция_запуск_сайта», часть 1).
  // Строку fields не меняйте: это «Идентификаторы вопросов», которые заданы скрытым полям в форме.
  yandexForm: {
    url: "https://forms.yandex.ru/u/6abe6752493639754f196b9d/",
    height: 820,
    fields: { order: "order", total: "total", id: "order_id", link: "order_link", date: "date", guests: "guests", zone: "zone" }
  },

  metrikaId: null, // номер счётчика Яндекс Метрики (заполнить на Этапе 2B)

  // Документы 152-ФЗ и реквизиты оператора (заполнить на Этапе 2B — пока пусто, ссылки на сайте не рисуются)
  legal: {
    privacyUrl: "",
    consentUrl: "",
    operatorNote: ""
  },

  // Калькулятор «Сколько заказать?»: граммы и число разных позиций на гостя
  calc: [
    { id: "short", title: "до 1 часа", gFrom: 350, gTo: 400, pFrom: 6, pTo: 8 },
    { id: "mid", title: "1,5–2 часа", gFrom: 450, gTo: 550, pFrom: 8, pTo: 10 },
    { id: "long", title: "3–4 часа", gFrom: 600, gTo: 800, pFrom: 12, pTo: 15 }
  ],

  // Наборы на компанию: фиксированный базовый бокс с ценой и ориентиром по гостям
  sets: [
    { id: "salatov", title: "Набор салатов", img: "nabor-salatov", price: 4800, guestsHint: "3,2 кг · 8–10 чел.", weight: 3200, text: "4 вида классических салатов по 800 г каждый — готовы к подаче." },
    { id: "goryachego", title: "Набор горячего", img: "nabor-goryachego", menuCat: "hot", price: 7560, guestsHint: "от 8 чел.", weight: "", text: "8 куриных рулетов с сыром в беконе, 8 с грибами, 16 фаршированных шампиньонов и картофель на 8 человек." },
    { id: "zakusok", title: "Набор закусок", img: "nabor-zakusok", price: 6000, guestsHint: "32 шт / ~1,3 кг · 5–8 чел.", weight: 1300, text: "Канапе, брускетты, тарталетки и профитроли на компанию." },
    { id: "tartaletok", title: "Набор сырных тарталеток", img: "nabor-tartaletok", price: 3696, guestsHint: "36 шт · 6–8 чел.", weight: 1260, text: "Ассорти сырных тарталеток 6 видов (36 шт в боксе, бокс 3 696 ₽ есть также в меню)." }
  ],
  setGuests: ["5–10", "10–20", "20–40", "больше 40"],

  // Food box — отдельный блок под наборами. id не меняйте (он из прайса).
  // На Этапе 2B при появлении цены в Прайс_для_сайта.xlsx или здесь — подставится автоматически.
  boxes: [
    { id: "food-box-1-lyulya-shashlychki-dolki-luk", title: "Food box №1", tagline: "Люля и шашлычки", price: 3200, weight: 2000, guestsHint: "2 кг · 5–6 чел.",
      items: ["Люля-кебаб", "Шашлычки из свинины и курицы", "Картофельные дольки", "Маринованный лук", "Салат «Витаминный»", "Соусы"],
      photos: ["mini-lyulya-kebab", "mini-shashlychok-iz-svininy", "zapechennye-kartofelnye-dolki", "vitaminnyy"] },
    { id: "food-box-2-kupaty-shashlyki-shampinony-s", title: "Food box №2", tagline: "Купаты и шашлыки", price: 3500, weight: 2000, guestsHint: "2 кг · 5–6 чел.",
      items: ["Купаты", "Шашлыки из свинины и курицы", "Шампиньоны", "Салат «Витаминный»", "Соусы"],
      photos: ["shashlychok-iz-tsyplenka-s-tomatami", "mini-shashlychok-iz-svininy", "farshirovannye-shampinony", "vitaminnyy"] },
    { id: "food-box-3-ovoschi-gril", title: "Food box №3", tagline: "Овощи гриль", price: 2800, weight: 2000, guestsHint: "2 кг · 6–8 чел. (гарнир)",
      items: ["Шампиньоны", "Кабачок", "Кукуруза", "Картофель", "Болгарский перец", "Соусы"],
      photos: ["kukuruza-gril", "ovoschi-gril", "farshirovannye-shampinony", "zapechennye-kartofelnye-dolki"] }
  ]
};
