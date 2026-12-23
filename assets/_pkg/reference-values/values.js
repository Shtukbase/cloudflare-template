// Classic script for sandboxed lenses, also importable as a side effect in Bun.
globalThis.ShtukValues = (() => {
  // ISO 3166-2 names from Unicode CLDR 48. See LICENSE-CLDR.
  const subdivisionsByCountry = {
    "RU": {
      "en": {
        "RU-AD": "Adygea",
        "RU-AL": "Altai",
        "RU-ALT": "Altai Krai",
        "RU-AMU": "Amur",
        "RU-ARK": "Arkhangelsk",
        "RU-AST": "Astrakhan",
        "RU-BA": "Bashkortostan",
        "RU-BEL": "Belgorod",
        "RU-BRY": "Bryansk",
        "RU-BU": "Buryat",
        "RU-CE": "Chechen",
        "RU-CHE": "Chelyabinsk",
        "RU-CHU": "Chukotka Okrug",
        "RU-CU": "Chuvash",
        "RU-DA": "Dagestan",
        "RU-IN": "Ingushetia",
        "RU-IRK": "Irkutsk",
        "RU-IVA": "Ivanovo",
        "RU-KAM": "Kamchatka Krai",
        "RU-KB": "Kabardino-Balkar",
        "RU-KC": "Karachay-Cherkess",
        "RU-KDA": "Krasnodar Krai",
        "RU-KEM": "Kemerovo",
        "RU-KGD": "Kaliningrad",
        "RU-KGN": "Kurgan",
        "RU-KHA": "Khabarovsk Krai",
        "RU-KHM": "Khanty-Mansi",
        "RU-KIR": "Kirov",
        "RU-KK": "Khakassia",
        "RU-KL": "Kalmykia",
        "RU-KLU": "Kaluga",
        "RU-KO": "Komi",
        "RU-KOS": "Kostroma",
        "RU-KR": "Karelia",
        "RU-KRS": "Kursk",
        "RU-KYA": "Krasnoyarsk Krai",
        "RU-LEN": "Leningrad",
        "RU-LIP": "Lipetsk",
        "RU-MAG": "Magadan",
        "RU-ME": "Mari El",
        "RU-MO": "Mordovia",
        "RU-MOS": "Moscow Province",
        "RU-MOW": "Moscow",
        "RU-MUR": "Murmansk",
        "RU-NEN": "Nenets",
        "RU-NGR": "Novgorod",
        "RU-NIZ": "Nizhny Novgorod",
        "RU-NVS": "Novosibirsk",
        "RU-OMS": "Omsk",
        "RU-ORE": "Orenburg",
        "RU-ORL": "Oryol",
        "RU-PER": "Perm Krai",
        "RU-PNZ": "Penza",
        "RU-PRI": "Primorsky Krai",
        "RU-PSK": "Pskov",
        "RU-ROS": "Rostov",
        "RU-RYA": "Ryazan",
        "RU-SA": "Sakha",
        "RU-SAK": "Sakhalin",
        "RU-SAM": "Samara",
        "RU-SAR": "Saratov",
        "RU-SE": "North Ossetia-Alania",
        "RU-SMO": "Smolensk",
        "RU-SPE": "Saint Petersburg",
        "RU-STA": "Stavropol Krai",
        "RU-SVE": "Sverdlovsk",
        "RU-TA": "Tatarstan",
        "RU-TAM": "Tambov",
        "RU-TOM": "Tomsk",
        "RU-TUL": "Tula",
        "RU-TVE": "Tver",
        "RU-TY": "Tuva",
        "RU-TYU": "Tyumen",
        "RU-UD": "Udmurt",
        "RU-ULY": "Ulyanovsk",
        "RU-VGG": "Volgograd",
        "RU-VLA": "Vladimir",
        "RU-VLG": "Vologda",
        "RU-VOR": "Voronezh",
        "RU-YAN": "Yamalo-Nenets Okrug",
        "RU-YAR": "Yaroslavl",
        "RU-YEV": "Jewish",
        "RU-ZAB": "Zabaykalsky Krai"
      },
      "ru": {
        "RU-AD": "Адыгея",
        "RU-AL": "Республика Алтай",
        "RU-ALT": "Алтайский край",
        "RU-AMU": "Амурская область",
        "RU-ARK": "Архангельская область",
        "RU-AST": "Астраханская область",
        "RU-BA": "Башкортостан",
        "RU-BEL": "Белгородская область",
        "RU-BRY": "Брянская область",
        "RU-BU": "Бурятия",
        "RU-CE": "Чечня",
        "RU-CHE": "Челябинская область",
        "RU-CHU": "Чукотский автономный округ",
        "RU-CU": "Чувашия",
        "RU-DA": "Дагестан",
        "RU-IN": "Ингушетия",
        "RU-IRK": "Иркутская область",
        "RU-IVA": "Ивановская область",
        "RU-KAM": "Камчатский край",
        "RU-KB": "Кабардино-Балкария",
        "RU-KC": "Карачаево-Черкесия",
        "RU-KDA": "Краснодарский край",
        "RU-KEM": "Кемеровская область",
        "RU-KGD": "Калининградская область",
        "RU-KGN": "Курганская область",
        "RU-KHA": "Хабаровский край",
        "RU-KHM": "Ханты-Мансийский автономный округ — Югра",
        "RU-KIR": "Кировская область",
        "RU-KK": "Хакасия",
        "RU-KL": "Калмыкия",
        "RU-KLU": "Калужская область",
        "RU-KO": "Республика Коми",
        "RU-KOS": "Костромская область",
        "RU-KR": "Республика Карелия",
        "RU-KRS": "Курская область",
        "RU-KYA": "Красноярский край",
        "RU-LEN": "Ленинградская область",
        "RU-LIP": "Липецкая область",
        "RU-MAG": "Магаданская область",
        "RU-ME": "Марий Эл",
        "RU-MO": "Мордовия",
        "RU-MOS": "Московская область",
        "RU-MOW": "Москва",
        "RU-MUR": "Мурманская область",
        "RU-NEN": "Ненецкий автономный округ",
        "RU-NGR": "Новгородская область",
        "RU-NIZ": "Нижегородская область",
        "RU-NVS": "Новосибирская область",
        "RU-OMS": "Омская область",
        "RU-ORE": "Оренбургская область",
        "RU-ORL": "Орловская область",
        "RU-PER": "Пермский край",
        "RU-PNZ": "Пензенская область",
        "RU-PRI": "Приморский край",
        "RU-PSK": "Псковская область",
        "RU-ROS": "Ростовская область",
        "RU-RYA": "Рязанская область",
        "RU-SA": "Якутия",
        "RU-SAK": "Сахалинская область",
        "RU-SAM": "Самарская область",
        "RU-SAR": "Саратовская область",
        "RU-SE": "Республика Северная Осетия-Алания",
        "RU-SMO": "Смоленская область",
        "RU-SPE": "Санкт-Петербург",
        "RU-STA": "Ставропольский край",
        "RU-SVE": "Свердловская область",
        "RU-TA": "Татарстан",
        "RU-TAM": "Тамбовская область",
        "RU-TOM": "Томская область",
        "RU-TUL": "Тульская область",
        "RU-TVE": "Тверская область",
        "RU-TY": "Тыва",
        "RU-TYU": "Тюменская область",
        "RU-UD": "Удмуртия",
        "RU-ULY": "Ульяновская область",
        "RU-VGG": "Волгоградская область",
        "RU-VLA": "Владимирская область",
        "RU-VLG": "Вологодская область",
        "RU-VOR": "Воронежская область",
        "RU-YAN": "Ямало-Ненецкий автономный округ",
        "RU-YAR": "Ярославская область",
        "RU-YEV": "Еврейская автономная область",
        "RU-ZAB": "Забайкальский край"
      }
    }
  };

  function money(amount, currency, locale) {
    if (!Number.isFinite(amount) || typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) return undefined;
    return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount);
  }

  function date(value, timeZone, locale) {
    if (typeof value !== 'string') return undefined;
    const day = /^\d{4}-\d{2}-\d{2}$/.test(value);
    if (!/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(value)) return undefined;
    const calendar = new Date(value.slice(0, 10));
    if (!Number.isFinite(calendar.getTime()) || calendar.toISOString().slice(0, 10) !== value.slice(0, 10)) return undefined;
    if (!day && (typeof timeZone !== 'string' || !timeZone || !/T.+(?:Z|[+-]\d{2}:\d{2})$/i.test(value))) return undefined;
    const instant = new Date(value);
    if (!Number.isFinite(instant.getTime())) return undefined;
    try {
      return new Intl.DateTimeFormat(locale, day
        ? { dateStyle: 'short', timeZone: 'UTC' }
        : { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short', timeZone }).format(instant);
    } catch (error) {
      if (error instanceof RangeError) return undefined;
      throw error;
    }
  }

  function localeLanguage(locale) {
    return new Intl.Locale(locale || 'en').language;
  }

  function region(code, locale, subdivisions = {}) {
    if (typeof code !== 'string') return undefined;
    const id = code.trim().toUpperCase();
    if (subdivisions && Object.hasOwn(subdivisions, id)) return subdivisions[id];
    if (/^[A-Z]{2}$/.test(id)) return new Intl.DisplayNames(locale, { type: 'region', fallback: 'none' }).of(id);
    const country = subdivisionsByCountry[id.split('-')[0]];
    if (country) {
      const labels = country[localeLanguage(locale)] ?? country.en;
      if (Object.hasOwn(labels, id)) return labels[id];
    }
  }

  const powers = { mW: 0.001, W: 1, kW: 1_000, MW: 1_000_000, GW: 1_000_000_000,
    'вт': 1, 'квт': 1_000, 'мвт': 1_000_000, 'гвт': 1_000_000_000 };
  const powerUnits = ['W', 'kW', 'MW', 'GW'];
  const powerUnitsRu = ['Вт', 'кВт', 'МВт', 'ГВт'];

  function power(amount, unit, locale) {
    const key = typeof unit === 'string' && (Object.hasOwn(powers, unit) ? unit : unit.toLowerCase());
    if (!Number.isFinite(amount) || !Object.hasOwn(powers, key)) return undefined;
    const watts = amount * powers[key];
    if (!Number.isFinite(watts)) return undefined;
    const index = Math.max(0, powerUnits.findLastIndex((label) => Math.abs(watts) >= powers[label]));
    const label = powerUnits[index];
    const magnitude = watts / powers[label];
    return new Intl.NumberFormat(locale, { maximumSignificantDigits: 15 }).format(magnitude)
      + '\u00a0' + (localeLanguage(locale) === 'ru' ? powerUnitsRu[index] : label);
  }

  function field(value, property, locale) {
    switch (property?.kind) {
      case 'money': return money(value?.amount ?? value, value?.currency ?? property.currency, locale);
      case 'date':
      case 'datetime': return date(value?.date ?? value, value?.timeZone ?? property.timeZone, locale);
      case 'power': return power(value?.amount ?? value, value?.unit ?? property.unit, locale);
      case 'region': return region(value?.regionCode ?? value, locale, property.subdivisions);
    }
  }

  // Preserve structured facts and tool values and attach their human-readable display for the answer.
  function forAnswer(value, locale) {
    if (Array.isArray(value)) return value.map((entry) => forAnswer(entry, locale));
    if (!value || typeof value !== 'object') return value;
    const next = Object.fromEntries(Object.entries(value).map(([key, item]) => [key, forAnswer(item, locale)]));
    const display = money(value.amount, value.currency, locale) ?? date(value.date, value.timeZone, locale)
      ?? power(value.amount, value.unit, locale) ?? region(value.regionCode, locale);
    return display === undefined ? next : { ...next, display };
  }

  const supportedCurrencies = new Set(Intl.supportedValuesOf('currency'));
  const quantities = /(?<![\p{L}\p{N}.,+\-−])(?:(?<first>\b[A-Z]{3})[ \u00a0\u202f]+)?(?<number>[+\-−]?(?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)(?:[.,]\d+)*)(?:[ \u00a0\u202f]*(?<last>[A-Z]{3}|[kmMG]?W|[кМГ]?Вт|[₽€]))?(?![\p{L}\p{N}]|[.,]\d)/gu;
  const timestamps = /(?<![\p{L}\p{N}])\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})(?:[ \u00a0]?\[[A-Za-z0-9_+\-/]+\])?)?(?![\p{L}\p{N}:]|\.\d)/gu;
  const subdivisionCodes = /(?<![\p{L}\p{N}_/-])[A-Z]{2}-[A-Z0-9]{1,3}(?![\p{L}\p{N}_/-])/gu;

  function parseQuantity(value, decimal) {
    const raw = value.replace(/[ \u00a0\u202f]/g, '').replace('−', '-');
    const separator = raw.includes(',') && raw.includes('.')
      ? (raw.lastIndexOf(',') > raw.lastIndexOf('.') ? ',' : '.')
      : raw.match(/[.,]/)?.[0];
    if (!separator) return Number(raw);
    const parts = raw.split(separator);
    const groups = /^[-+]?\d{1,3}$/.test(parts[0]) && parts.slice(1).every((part) => /^\d{3}$/.test(part));
    if (groups && (parts.length > 2 || separator !== decimal)) return Number(parts.join(''));
    if (parts.length !== 2) return NaN;
    const head = parts[0];
    if (!/^[-+]?\d+$|^[-+]?\d{1,3}(?:,\d{3})+$|^[-+]?\d{1,3}(?:\.\d{3})+$/.test(head)) return NaN;
    return Number(head.replace(/[.,]/g, '') + '.' + parts[1]);
  }

  function answerLocale(text, fallback = 'en') {
    if (/\p{Script=Cyrillic}/u.test(text)) return 'ru';
    return /\p{Script=Latin}/u.test(text) ? 'en' : fallback;
  }

  function formatAnswer(text, { locale = 'en', fieldLabels = {}, allowedWords = [], regionLabels = {},
    rejectLatin = localeLanguage(locale) === 'ru' } = {}) {
    const number = new Intl.NumberFormat(locale, { maximumSignificantDigits: 15 });
    const decimal = number.formatToParts(1.5).find((part) => part.type === 'decimal')?.value;
    const allowed = new Set(allowedWords.map((word) => word.toLowerCase()));
    const ids = new Map(Object.entries(fieldLabels).map(([id, label]) => [id.toLowerCase(), label]));
    const issues = new Set();
    const fieldIds = /[\p{L}_][\p{L}\p{N}_-]*/gu;
    const violations = (part) => {
      for (const match of part.matchAll(fieldIds)) {
        const token = match[0];
        if (ids.has(token.toLowerCase()) && ids.get(token.toLowerCase()) !== token) issues.add(token);
      }
      if (rejectLatin) {
        for (const match of part.normalize('NFKC').matchAll(/\p{Script=Latin}[\p{Script=Latin}\p{M}\p{N}_-]*/gu)) {
          if (!allowed.has(match[0].toLowerCase())) issues.add(match[0]);
        }
      }
    };
    const normalize = (part) => {
      const displays = [];
      const hold = (value) => '\u0000v' + displays.push(value) + '\u0000';
      const held = /\u0000v(\d+)\u0000/g;
      const normalized = part
        .replace(timestamps, (stamp) => {
          const [instant, zone] = stamp.split('[');
          const sourceZone = zone?.slice(0, -1) ?? (instant.endsWith('Z') ? 'UTC' : instant.slice(-6));
          const display = date(instant.trimEnd(), sourceZone, locale);
          if (!display) violations(stamp);
          return hold(display ?? stamp);
        })
        .replace(/\[region:([A-Z]{2}(?:-[A-Z0-9]{1,3})?)\]/g, (mark, code) => region(code, locale, regionLabels) ?? mark)
        .replace(subdivisionCodes, (code) => region(code, locale, regionLabels) ?? code)
        .replace(quantities, (...args) => {
          const { first, last, number: raw } = args.at(-1);
          const currency = first || ({ '₽': 'RUB', '€': 'EUR' })[last] || last;
          if (first && (!supportedCurrencies.has(first) || last)) return args[0];
          const amount = parseQuantity(raw, decimal);
          const display = supportedCurrencies.has(currency) ? money(amount, currency, locale) : power(amount, last, locale);
          if (display !== undefined) return hold(display);
          // Keep years, list markers and zero-padded numbers intact.
          return !first && !last && Number.isFinite(amount) && !/^(?:\d{1,4}|0\d+)$/.test(raw)
            ? number.format(amount) : args[0];
        })
        .replace(/\u0000v\d+\u0000|[\p{L}_][\p{L}\p{N}_-]*/gu,
          (token) => token.startsWith('\u0000') ? token : ids.get(token.toLowerCase()) || token);
      const prose = normalized.replace(held, ' ').replace(/\b(?:GMT|UTC)(?:[+−-]\d{1,2}(?::\d{2})?)?(?![\p{L}\p{N}_])/gu, ' ');
      violations(prose);
      return normalized.replace(held, (_, i) => displays[Number(i) - 1]);
    };
    // Keep Markdown link targets and code intact. Code is still visible and checked against the policy.
    const parts = text.replace(/\0/g, '').split(/(^```[^\n]*\n[\s\S]*?(?:^```[^\n]*(?=\n|$)|$)|`[^`\n]+`|\]\(https?:\/\/[^\s)]+\))/gm);
    const output = parts.map((part, index) => {
      if (index % 2 === 0) return normalize(part);
      if (!part.startsWith('](')) violations(part);
      return part;
    }).join('');
    return issues.size ? { text: null, violations: [...issues] } : { text: output, violations: [] };
  }

  function answerRejection(locale) {
    return localeLanguage(locale) === 'ru'
      ? 'Ответ скрыт: в нём остались иностранные слова или служебные поля. Попросите переформулировать.'
      : 'The answer used internal field identifiers. Ask for a reformulation.';
  }

  return { money, date, region, power, field, forAnswer, formatAnswer, answerLocale, answerRejection };
})();
