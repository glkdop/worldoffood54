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

  // Сезон оформления: "newyear" — лёгкий декор и плашка дедлайна; "festive" — праздничное без снега; "none" — без декора
  season: "newyear",
  newYearDeadline: "2026-12-27", // последний день приёма новогодних заказов

  hours: "9:00–22:00",
  replyTime: "в течение часа",

  minOrder: 3600,          // минимальный заказ, ₽
  freeDeliveryFrom: 25000, // бесплатная доставка от, ₽
  leadTimeHours: 24,       // обычно заказывают за 24 часа
  holidayLeadDays: 3,      // в праздники — за 3 дня
  holidayPeriods: [["12-20", "01-08"], ["02-20", "02-23"], ["03-04", "03-08"]], // ММ-ДД — ММ-ДД

  zones: [
    { id: "nsk", title: "Новосибирск", note: "По тарифу Яндекс Доставки" },
    { id: "akadem", title: "Академгородок", note: "Дальний район — доставка дороже" },
    { id: "berdsk", title: "Бердск", note: "Дальний район — доставка дороже" },
    { id: "pickup", title: "Самовывоз", note: "Ленинский район, адрес пришлёт Ирина" }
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

  // Наборы на компанию: на Этапе 2B можно добавить price (число, ₽), guestsHint и weight без перевёрстки
  sets: [
    { id: "salatov", title: "Набор салатов", img: "nabor-salatov", price: null, guestsHint: "", weight: "", text: "Четыре салата в одном боксе — классика и хиты праздничного стола." },
    { id: "goryachego", title: "Набор горячего", img: "nabor-goryachego", menuCat: "hot", price: null, guestsHint: "", weight: "", text: "Куриные рулеты в беконе, фаршированные шампиньоны, картофель и люля в одном боксе." },
    { id: "zakusok", title: "Набор закусок", img: "nabor-zakusok", price: null, guestsHint: "", weight: "", text: "Канапе, брускетты, тарталетки и профитроли — готовое фуршетное ассорти в крафт-боксах." },
    { id: "tartaletok", title: "Набор сырных тарталеток", img: "nabor-tartaletok", price: null, guestsHint: "", weight: "", text: "Ассорти сырных тарталеток шести видов. Фиксированный бокс 36 шт есть в меню от 3 696 ₽ — или соберём объём под гостей." }
  ],
  setGuests: ["5–10", "10–20", "20–40", "больше 40"],

  // Food box — отдельный блок под наборами. id не меняйте (он из прайса).
  // На Этапе 2B при появлении цены в Прайс_для_сайта.xlsx или здесь — подставится автоматически.
  boxes: [
    { id: "food-box-1-lyulya-shashlychki-dolki-luk", title: "Food box №1", tagline: "Люля и шашлычки", price: null, weight: "", guestsHint: "",
      items: ["Люля-кебаб", "Шашлычки из свинины и курицы", "Картофельные дольки", "Маринованный лук", "Салат «Витаминный»", "Соусы"],
      photos: ["mini-lyulya-kebab", "mini-shashlychok-iz-svininy", "zapechennye-kartofelnye-dolki", "vitaminnyy"] },
    { id: "food-box-2-kupaty-shashlyki-shampinony-s", title: "Food box №2", tagline: "Купаты и шашлыки", price: null, weight: "", guestsHint: "",
      items: ["Купаты", "Шашлыки из свинины и курицы", "Шампиньоны", "Салат «Витаминный»", "Соусы"],
      photos: ["shashlychok-iz-tsyplenka-s-tomatami", "mini-shashlychok-iz-svininy", "farshirovannye-shampinony", "vitaminnyy"] },
    { id: "food-box-3-ovoschi-gril", title: "Food box №3", tagline: "Овощи гриль", price: null, weight: "", guestsHint: "",
      items: ["Шампиньоны", "Кабачок", "Кукуруза", "Картофель", "Болгарский перец", "Соусы"],
      photos: ["kukuruza-gril", "ovoschi-gril", "farshirovannye-shampinony", "zapechennye-kartofelnye-dolki"] }
  ]
};
