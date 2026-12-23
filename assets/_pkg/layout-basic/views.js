// views.js: what a page of collection views (shtukViews of contract-collection-view) takes from its space: the words of
// the view bar in the language of the page, dates and amounts as that language writes them, and the options of phases and
// relations. A lens links it after lens.js and the runtime, and passes shtuk.views.texts to the mount.
(function () {
  'use strict';
  var V = window.shtukViews, S = window.shtuk;
  var russian = /^ru\b/i.test(S.lang || '');

  function counted(n, one, few, many) {
    var tail = n % 10, teens = n % 100 > 10 && n % 100 < 15;
    return n + ' ' + (teens || tail === 0 || tail > 4 ? many : tail === 1 ? one : few);
  }
  var RUSSIAN = {
    count: function (n) { return counted(n, 'запись', 'записи', 'записей'); },
    search: 'Поиск в этом виде', views: 'Виды', layout: 'Раскладка', empty: 'Нет записей', name: 'Название',
    none: function (label) { return 'Без поля «' + label + '»'; },
    notDrawn: function (layout) { return 'Раскладку ' + layout + ' здесь пока нечем нарисовать'; },
    notSaved: function (title) { return 'Не удалось сохранить изменение: ' + title; },
    layouts: { table: 'Таблица', board: 'Доска', list: 'Список', gallery: 'Галерея', calendar: 'Календарь', chart: 'График', timeline: 'Шкала времени', dashboard: 'Дашборд', tree: 'Дерево', form: 'Форма', pivot: 'Сводная таблица', graph: 'Граф' },
  };

  /** A value in the language of the page, or undefined when the runtime's own words do. */
  function said(value, property) {
    if (typeof value === 'boolean' && russian) return value ? 'Да' : 'Нет';
    return S.format && property && !property.options ? S.format(value, property) : undefined;
  }
  var text = V.text, chip = V.chip;
  V.text = function (value, property, locale) { var words = said(value, property); return words === undefined ? text(value, property, locale) : words; };
  V.chip = function (value, property, locale) {
    var words = typeof value === 'boolean' ? undefined : said(value, property);
    return words === undefined ? chip(value, property, locale) : words;
  };

  var texts = Object.assign({ locale: S.lang || 'en' }, russian ? RUSSIAN : null);

  S.views = {
    texts: texts,
    /** The same words with the noun of a collection in the count: `nouns: [task, tasks]`, in Russian three forms. */
    textsFor: function (nouns) {
      if (!Array.isArray(nouns) || nouns.length !== (russian ? 3 : 2)) return texts;
      return Object.assign({}, texts, { count: function (n) { return russian ? counted(n, nouns[0], nouns[1], nouns[2]) : n + ' ' + nouns[n === 1 ? 0 : 1]; } });
    },
    /** The words of a lens: the English ones, or the Russian ones on a Russian page. */
    words: function (english, russianWords) { return russian ? russianWords : english; },
    /** The fields of a collection with the options of its phases and relations (see `fields` in lens.js). */
    fields: function (properties) { return S.fields ? S.fields(properties || {}) : Promise.resolve(properties || {}); },
  };
})();
