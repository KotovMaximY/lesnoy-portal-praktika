import { articles, featured, news, sections } from './content.mjs';

export function escape(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

const time = date => date ? '<time datetime="' + date + '">' + date.split('-').reverse().join('.') + '</time>' : '';
const active = (path, link) => path === link || (link !== '/' && path.startsWith(link + '/'));
const link = (href, text, attrs = '') => '<a href="' + href + '" ' + attrs + '>' + escape(text) + '</a>';
const n = (items, path) => items.map(item =>
  link(item.path, item.label, active(path, item.path) ? 'aria-current="page"' : '')).join('');
const mark = '<span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>';
const brand = '<a class="brand" href="/" aria-label="Лесной портал, главная">' + mark +
  '<span><strong>Лесной портал</strong><small>Департамент лесного хозяйства</small></span></a>';
const btn = (path, text) => link(path, text, 'class="button"');

function searchForm(query = '', cls = '') {
  return '<form class="search ' + cls + '" action="/search" role="search">' +
    '<label class="sr" for="search-' + cls + '">Поиск по сайту</label><input id="search-' + cls +
    '" name="q" type="search" maxlength="100" placeholder="Поиск по сайту" value="' + escape(query) + '">' +
    '<button type="submit" aria-label="Искать"><span class="glass" aria-hidden="true"></span></button></form>';
}

function card(item, showSection = true) {
  return '<article class="card"><div class="meta">' +
    (showSection ? escape(item.section.type) : '') + time(item.date) +
    '</div><h3>' + link(item.path, item.title) + '</h3><p>' + escape(item.summary) +
    '</p>' + link(item.path, 'Читать', 'class="read" aria-label="Читать: ' + escape(item.title) + '"') + '</article>';
}

const emergency = '<aside class="alert"><div><strong>Заметили дым или огонь?</strong>' +
  '<p>Сообщите в экстренные службы. Учебный портал не принимает срочные обращения.</p></div>' +
  '<a class="hotline" href="tel:112">112</a><a class="hotline" href="tel:+78001009400">8 800 100-94-00</a></aside>';

export function layout(title, path, inner) {
  return '<!doctype html><html lang="ru"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="description" content="Учебный лесной портал. Памятки, новости и контакты лесного хозяйства.">' +
    '<link rel="stylesheet" href="/assets/site.css"><script src="/assets/site.js" defer></script>' +
    '<title>' + escape(title) + ' | Лесной портал</title></head><body>' +
    '<a class="skip" href="#main">К основному содержанию</a>' +
    '<div class="utility"><div class="wrap utility-row"><span>Учебный проект</span><div>' +
    '<button type="button" class="mode" aria-pressed="false" hidden>' +
    '<span aria-hidden="true">Аа</span> <span class="mode-label">Версия для слабовидящих</span></button>' +
    link('/account','Личный кабинет', active(path, '/account') ? 'aria-current="page"' : '') +
    '</div></div></div><header class="header"><div class="wrap brand-row">' + brand +
    searchForm('', 'top') + '</div><nav class="wrap navigation" aria-label="Основная навигация">' +
    n(sections, path) + '</nav></header>' +
    '<div class="access-panel" hidden><div class="wrap">' +
    '<span id="scale-label">Размер текста</span><div role="group" aria-labelledby="scale-label">' +
    '<button type="button" data-scale="1" aria-label="Обычный размер">А</button>' +
    '<button type="button" data-scale="1.2" aria-label="Увеличить до 120 процентов">А+</button>' +
    '<button type="button" data-scale="1.4" aria-label="Увеличить до 140 процентов">А++</button></div>' +
    '</div></div><main id="main" tabindex="-1">' + inner +
    '</main><footer class="footer"><div class="wrap footer-row"><div>' + brand +
    '<p>Учебный прототип информационного портала.</p></div><nav aria-label="Ссылки в подвале">' +
    link('/sitemap', 'Карта сайта') + link('/contacts', 'Контакты') + link('/news.xml', 'RSS') +
    '</nav></div></footer></body></html>';
}

function crumbs(items) {
  return '<nav class="crumbs" aria-label="Хлебные крошки">' + link('/', 'Главная') + items.map(([path, title]) =>
    '<span aria-hidden="true">/</span>' + (path ? link(path, title) : '<span aria-current="page">' + escape(title) + '</span>')
  ).join('') + '</nav>';
}

export function home() {
  const directions = [
    ['/protection', 'Охрана лесов', 'Памятки, правила посещения и действия при задымлении.', 'О'],
    ['/restoration', 'Лесовосстановление', 'Посадка, лесные питомники и уход за молодыми деревьями.', 'Л'],
    ['/contacts', 'Контакты и обращения', 'Официальные каналы связи и учебная переписка.', 'С'],
  ];
  return '<div class="wrap"><section class="hero"><div class="hero-copy"><h1>Департамент<br>лесного хозяйства</h1>' +
    '<p>Информация о том, как охраняют, восстанавливают и изучают леса. Памятки для посетителей и контакты профильных служб.</p>' +
    btn('/protection', 'Правила посещения леса') + '</div></section><section class="block">' +
    '<h2>Направления работы</h2><div class="grid guide-grid">' +
    directions.map(([path, title, summary, icon]) =>
      '<article class="card guide"><span class="guide-icon" data-icon="' + icon + '" aria-hidden="true"></span><h3>' +
      link(path, title) + '</h3><p>' + summary + '</p></article>').join('') + '</div></section>' +
    emergency + '<section class="block"><div class="heading-row"><h2>Последние новости</h2>' +
    link('/news', 'Все новости', 'class="read"') + '</div><div class="grid">' +
    news.slice(0, 3).map(item => card(item, false)).join('') + '</div></section>' +
    '<section class="block"><h2>Полезные материалы</h2><div class="grid">' +
    featured.map(item => card(item)).join('') + '</div></section></div>';
}

export function sectionPage(section) {
  const items = section.path === '/news' ? news : articles.filter(item => item.section === section);
  return '<div class="wrap inner">' + crumbs([[null, section.label]]) + '<div class="page-head"><h1>' +
    escape(section.title) + '</h1><p>' + escape(section.intro) + '</p></div>' +
    (section.path === '/contacts' ? emergency +
      '<section class="contact-links"><h2>Каналы связи</h2><div>' +
      link('https://rosleshoz.gov.ru/', 'Рослесхоз') + link('https://klh.mosreg.ru/', 'Комитет лесного хозяйства Московской области') +
      link('/account', 'Открыть учебную переписку') + '</div></section>' : '') +
    '<section aria-label="Материалы раздела" class="grid"><h2 class="sr">Материалы раздела</h2>' + items.map(item => card(item, false)).join('') +
    '</section></div>';
}

export function articlePage(item) {
  return '<div class="wrap inner">' + crumbs([[item.section.path, item.section.label], [null, item.title]]) +
    '<article class="article"><div class="meta">' + escape(item.section.type) + time(item.date) + '</div>' +
    '<h1>' + escape(item.title) + '</h1><p class="lead">' + escape(item.summary) + '</p>' +
    item.paragraphs.map(p => '<p>' + escape(p) + '</p>').join('') +
    (item.source ? '<p class="original">' + link(item.source, 'Официальный источник') + '</p>' : '') +
    '</article><section class="block"><h2>В этом разделе</h2><div class="grid">' +
    articles.filter(other => other.section === item.section && other !== item).slice(0, 3).map(other => card(other)).join('') +
    '</div></section></div>';
}

export function sitemap() {
  return '<div class="wrap inner">' + crumbs([[null, 'Карта сайта']]) + '<h1>Карта сайта</h1>' +
    '<div class="grid sitemap">' + sections.map(section => '<section class="card"><h2>' +
      link(section.path, section.label) + '</h2><ul>' +
      (section.path === '/' ? [['/search', 'Поиск'], ['/account', 'Личный кабинет'], ['/404', 'Страница 404']].map(
        ([path, label]) => '<li>' + link(path, label) + '</li>').join('') :
        articles.filter(item => item.section === section).map(item => '<li>' + link(item.path, item.title) + '</li>').join('')) +
      '</ul></section>').join('') + '</div></div>';
}

export function searchPage(query, results) {
  const message = query ? 'Найдено материалов: ' + results.length : 'Введите тему или ключевое слово.';
  return '<div class="wrap inner">' + crumbs([[null, 'Поиск']]) + '<h1>Поиск по сайту</h1>' +
    searchForm(query, 'content') + '<p role="status">' + escape(message) + '</p>' +
    (query && !results.length ? '<p>Попробуйте уточнить запрос или откройте <a href="/sitemap">карту сайта</a>.</p>' : '') +
    '<div class="grid"><h2 class="sr">Результаты поиска</h2>' + results.map(item => card(item)).join('') + '</div></div>';
}

export function missing() {
  return '<section class="wrap inner error-page"><p class="error-code">404</p><h1>Страница не найдена</h1>' +
    '<p>Проверьте адрес или воспользуйтесь картой сайта.</p><div class="actions">' +
    btn('/', 'На главную') + link('/sitemap', 'Карта сайта') + '</div></section>';
}

export function accountPage({ session, threads = [], selected = null, messages = [], feedback = '', registration = false }) {
  const loginFields = registration
    ? '<label>Псевдоним<input name="login" autocomplete="username" required minlength="4" maxlength="24" pattern="[a-zA-Z0-9._-]{4,24}"></label>' +
      '<small>4–24 латинских символа, цифры, точка, дефис или подчёркивание.</small>'
    : '<label>Логин<input name="login" autocomplete="username" required maxlength="24"></label>';
  const notice = feedback ? '<p class="notice" role="status">' + escape(feedback) + '</p>' : '';
  const csrf = session ? '<input type="hidden" name="csrf" value="' + escape(session.csrf) + '">' : '';
  const submit = text => '<button class="button">' + text + '</button>';
  let body;
  if (!session) {
    body = '<div class="account-grid"><section class="card"><h2>' + (registration ? 'Создание аккаунта' : 'Вход') + '</h2>' +
      '<form class="fields" method="post" action="' + (registration ? '/account/register' : '/account/login') + '">' +
      loginFields + '<label>Пароль<input type="password" name="password" autocomplete="' +
      (registration ? 'new-password" minlength="10' : 'current-password') + '" required maxlength="96"></label>' +
      submit(registration ? 'Создать аккаунт' : 'Войти') + '</form>' +
      (registration ? link('/account', 'Вернуться ко входу') : link('/account/register', 'Зарегистрироваться')) + '</section>' +
      '<section class="card"><h2>Учебная переписка</h2><p>Здесь можно проверить вход и отправку вымышленного обращения. Для регистрации достаточно псевдонима и отдельного тестового пароля.</p>' +
      '<p>Для официальных обращений воспользуйтесь контактами ведомств.</p>' + link('/contacts', 'Контакты') + '</section></div>';
  } else {
    const employee = session.role === 'employee';
    body = '<div class="account-bar"><p>' + (employee ? 'Сотрудник' : 'Посетитель') + ' · ' + escape(session.login) + '</p>' +
      '<form method="post" action="/account/logout">' + csrf + '<button class="text-button">Выйти</button></form></div>' +
      '<p class="notice">Введите только вымышленные данные. Сообщения хранятся в учебном стенде 24 часа.</p>' +
      '<div class="account-grid"><section class="card"><h2>' + (employee ? 'Входящие обращения' : 'Мои обращения') + '</h2>' +
      (threads.length ? '<ul class="threads">' + threads.map(thread =>
        '<li>' + link('/account?thread=' + thread.id, thread.subject,
        selected?.id === thread.id ? 'aria-current="page"' : '') + '<small>' +
        (thread.status === 'answered' ? 'Есть ответ' : 'Ожидает ответа') + '</small></li>').join('') + '</ul>'
        : '<p>Обращений пока нет.</p>') + '</section><section class="card">';
    if (selected) {
      body += '<h2>' + escape(selected.subject) + '</h2><ul class="messages">' +
        messages.map(message => '<li><strong>' + (message.author === 'employee' ? 'Сотрудник' : 'Посетитель') +
        '</strong><p>' + escape(message.body) + '</p></li>').join('') + '</ul>';
      if (employee) body += '<form class="fields" method="post" action="/account/reply">' + csrf +
        '<input type="hidden" name="thread" value="' + selected.id + '">' +
        '<label>Ответ<textarea name="body" required maxlength="300" rows="4"></textarea></label>' + submit('Ответить') + '</form>';
      else body += link('/account', 'Создать новое обращение');
    } else if (!employee) {
      body += '<h2>Новое обращение</h2><form class="fields" method="post" action="/account/message">' + csrf +
        '<label>Тема<input name="subject" required maxlength="70"></label><label>Сообщение' +
        '<textarea name="body" required maxlength="300" rows="4"></textarea></label>' + submit('Отправить') + '</form>';
    } else {
      body += '<h2>Ответ на обращение</h2><p>Выберите тему в списке входящих, чтобы отправить ответ.</p>';
    }
    body += '</section></div>';
  }
  return '<div class="wrap inner">' + crumbs([[null, 'Личный кабинет']]) +
    '<h1>Личный кабинет</h1>' + notice + body + '</div>';
}

