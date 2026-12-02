import { articles, news, sections } from './content.mjs';
import { accountPage, articlePage, escape, home, layout, missing, searchPage, sectionPage, sitemap } from './views.mjs';

const encoder = new TextEncoder();
const day = 86_400_000;
const byPath = new Map(articles.map(item => [item.path, item]));
const navigation = new Map(sections.map(item => [item.path, item]));
const iterations = 100000;
const hashPrefix = iterations + '$';
const demo = {
  visitor_demo: ['visitor','055fa643f9d475d9644ece682b7ccb50',hashPrefix + '882f5f992f82144458ff17dcf2fe234f77b7e954cbfed167914fb6f0295d4946'],
  employee_demo: ['employee','5e144cef01f2d78d59931be2b9c559f3',hashPrefix + '54204fb36ada2513c54b4caaafbea3e2778c25ebeaa8c6f6e07755360a9e29f8'],
};
const feedback = {
  failed: 'Проверьте логин и пароль.',
  invalid: 'Проверьте поля формы.',
  exists: 'Этот псевдоним уже занят.',
  created: 'Учётная запись создана. Теперь можно войти.',
  sent: 'Обращение добавлено.',
  answered: 'Ответ сохранён.',
  limit: 'Временный лимит учебных записей исчерпан.',
  unavailable: 'Обращение недоступно. Выберите его из списка.',
};

const dbFirst = (db, sql, ...params) => db.prepare(sql).bind(...params).first();
const dbAll = async (db, sql, ...params) => (await db.prepare(sql).bind(...params).all()).results;
const dbRun = (db, sql, ...params) => db.prepare(sql).bind(...params).run();
const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
const random = () => hex(crypto.getRandomValues(new Uint8Array(24)));

async function passwordHash(password, salt, rounds = iterations) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bytes = Uint8Array.from(salt.match(/../g), value => parseInt(value, 16));
  const result = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes, iterations: rounds }, key, 256);
  return hex(new Uint8Array(result));
}

function equalHash(left, right) {
  let diff = 0;
  for (let i = 0; i < right.length; i += 1) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}

const headers = {
  'Content-Security-Policy': "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'; style-src 'self' 'unsafe-inline'",
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Content-Type-Options': 'nosniff',
};
function respond(body, status, type) {
  return new Response(body, { status, headers: { ...headers, 'Content-Type': type, 'Cache-Control': 'no-store' } });
}
const page = (title, path, body, status = 200) => respond(layout(title, path, body), status, 'text/html; charset=utf-8');
function redirect(location, cookie) {
  const outgoing = { ...headers, Location: location, 'Cache-Control': 'no-store' };
  if (cookie) outgoing['Set-Cookie'] = cookie;
  return new Response(null, { status: 303, headers: outgoing });
}

async function accountSession(request, db) {
  const token = request.headers.get('cookie')?.match(/(?:^|;\s*)forest_session=([a-f0-9]{48})(?:;|$)/)?.[1];
  if (!token) return null;
  return dbFirst(db, 'SELECT s.token,s.csrf,u.id,u.login,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires_at>?', token, Date.now());
}

function sessionCookie(url, value, maxAge) {
  return 'forest_session=' + value + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + maxAge + (url.protocol === 'https:' ? '; Secure' : '');
}

const safeId = id => /^[a-f0-9]{48}$/.test(String(id || ''));
const fold = value => value.toLowerCase().replaceAll('ё','е');

async function accountGet(request, db, url) {
  const session = await accountSession(request, db);
  const registration = url.pathname === '/account/register';
  if (session && registration) return redirect('/account');
  const recent = Date.now() - day;
  const threads = !session ? [] : session.role === 'employee'
    ? await dbAll(db, 'SELECT id,subject,status FROM threads WHERE created_at>? ORDER BY created_at DESC LIMIT 100', recent)
    : await dbAll(db, 'SELECT id,subject,status FROM threads WHERE user_id=? AND created_at>? ORDER BY created_at DESC LIMIT 100', session.id, recent);
  const requested = url.searchParams.get('thread');
  const selected = threads.find(thread => thread.id === requested);
  const messages = selected ? await dbAll(db, 'SELECT author,body FROM messages WHERE thread_id=? ORDER BY id', selected.id) : [];
  const code = url.searchParams.get('notice');
  const notice = Object.hasOwn(feedback, code) ? feedback[code] : requested && !selected ? feedback.unavailable : '';
  return page('Личный кабинет', url.pathname, accountPage({ session, threads, selected, messages, registration, feedback: notice }));
}

async function accountPost(request, db, url) {
  if (request.headers.get('origin') !== url.origin) return respond('Запрос отклонён.', 403, 'text/plain; charset=utf-8');
  if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) {
    return respond('Неверный формат запроса.', 415, 'text/plain; charset=utf-8');
  }
  const bodyText = await request.text();
  if (bodyText.length > 10000) return respond('Слишком большой запрос.', 413, 'text/plain; charset=utf-8');
  const form = new URLSearchParams(bodyText);
  const read = key => (form.get(key) || '').trim();
  const notice = (code, path = '/account') => redirect(path + (path.includes('?') ? '&' : '?') + 'notice=' + code);
  const now = Date.now();

  if (url.pathname === '/account/login' || url.pathname === '/account/register') {
    const register = url.pathname.endsWith('/register');
    const login = fold(read('login'));
    const password = form.get('password') || '';
    if (!/^[a-z0-9._-]{4,24}$/.test(login) || !password || password.length > 96 || (register && password.length < 10)) {
      return notice(register ? 'invalid' : 'failed', register ? '/account/register' : '/account');
    }
    const fixture = Object.hasOwn(demo, login) ? demo[login] : null;
    const lookup = () => dbFirst(db, 'SELECT id,salt,hash FROM users WHERE login=?', login);
    let user = await lookup();
    if (register) {
      if (user || fixture) return notice('exists', '/account/register');
      const salt = random();
      const hash = hashPrefix + await passwordHash(password, salt);
      const result = await dbRun(db, 'INSERT OR IGNORE INTO users (login,role,salt,hash) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM users)<500', login, 'visitor', salt, hash);
      if (result.meta.changes === 0) {
        return notice(await dbFirst(db, 'SELECT id FROM users WHERE login=?', login) ? 'exists' : 'limit', '/account/register');
      }
      return notice('created');
    }
    const expected = user?.hash || fixture?.[2];
    const oldFormat = expected && !expected.startsWith(hashPrefix);
    const salt = user?.salt || fixture?.[1] || 'fbc713e3205230a011e576a554bc94a8';
    const candidate = await passwordHash(password, salt, oldFormat ? 120000 : iterations);
    if (!expected || !equalHash(oldFormat ? candidate : hashPrefix + candidate, expected)) return notice('failed');
    if (!user) {
      await dbRun(db, 'INSERT OR IGNORE INTO users (login,role,salt,hash) VALUES (?,?,?,?)', login, ...fixture);
      user = await lookup();
    } else if (oldFormat) {
      const replacement = hashPrefix + await passwordHash(password, salt);
      await dbRun(db, 'UPDATE users SET hash=? WHERE id=? AND hash=?', replacement, user.id, expected);
    }
    const previous = await accountSession(request, db);
    const token = random();
    await db.batch([
      db.prepare('DELETE FROM sessions WHERE expires_at<=? OR token=?').bind(now, previous?.token ?? ''),
      db.prepare('INSERT INTO sessions VALUES (?,?,?,?)').bind(token, user.id, random(), now + 8 * 3_600_000),
    ]);
    return redirect('/account', sessionCookie(url, token, 8 * 3600));
  }

  const session = await accountSession(request, db);
  if (!session || session.csrf !== read('csrf')) return respond('Действие недоступно.', 403, 'text/plain; charset=utf-8');
  if (url.pathname === '/account/logout') {
    await dbRun(db, 'DELETE FROM sessions WHERE token=?', session.token);
    return redirect('/account', sessionCookie(url, '', 0));
  }
  const body = read('body');
  if (!body || body.length > 300) return notice('invalid');

  if (url.pathname === '/account/message' && session.role === 'visitor') {
    const subject = read('subject');
    if (!subject || subject.length > 70) return notice('invalid');
    const id = random();
    const writes = await db.batch([
      db.prepare('DELETE FROM messages WHERE thread_id IN (SELECT id FROM threads WHERE created_at<=?)').bind(now - day),
      db.prepare('DELETE FROM threads WHERE created_at<=?').bind(now - day),
      db.prepare('INSERT INTO threads (id,user_id,subject,created_at) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM threads WHERE user_id=?)<12 AND (SELECT COUNT(*) FROM threads)<100').bind(id, session.id, subject, now, session.id),
      db.prepare("INSERT INTO messages (thread_id,author,body) SELECT id,'visitor',? FROM threads WHERE id=?").bind(body, id),
    ]);
    return writes[2].meta.changes ? notice('sent', '/account?thread=' + id) : notice('limit');
  }
  if (url.pathname === '/account/reply' && session.role === 'employee') {
    const id = read('thread');
    if (!safeId(id)) return notice('unavailable');
    const writes = await db.batch([
      db.prepare("INSERT INTO messages (thread_id,author,body) SELECT id,'employee',? FROM threads WHERE id=? AND created_at>? AND (SELECT COUNT(*) FROM messages WHERE thread_id=?)<10").bind(body, id, now - day, id),
      db.prepare("UPDATE threads SET status='answered' WHERE id=? AND EXISTS (SELECT 1 FROM messages WHERE thread_id=? AND author='employee')").bind(id, id),
    ]);
    return writes[0].meta.changes ? notice('answered', '/account?thread=' + id) : notice('unavailable');
  }
  return respond('Действие недоступно.', 403, 'text/plain; charset=utf-8');
}

function newsFeed(origin) {
  return '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel>' +
    '<title>Новости Лесного портала</title><link>' + escape(origin + '/news') + '</link>' +
    '<description>Отраслевая подборка учебного портала</description><language>ru</language>' +
    news.map(item => '<item><title>' + escape(item.title) + '</title><link>' +
      escape(origin + item.path) + '</link><guid>' + escape(origin + item.path) + '</guid><pubDate>' +
      new Date(item.date + 'T09:00:00+03:00').toUTCString() + '</pubDate><description>' +
      escape(item.summary) + '</description></item>').join('') + '</channel></rss>';
}

export function makeApp(asset) {
  return async (request, env) => {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const account = ['/account', '/account/register', '/account/login', '/account/logout', '/account/message', '/account/reply'];
    if (request.method === 'POST' && account.slice(1).includes(path)) return accountPost(request, env.DB, url);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return respond('Метод не поддерживается.', 405, 'text/plain; charset=utf-8');
    }
    if (path.startsWith('/assets/')) {
      const file = await asset(path);
      if (file) return new Response(file.body, { headers: { ...headers, 'Content-Type': file.type, 'Cache-Control': 'public, max-age=3600' } });
    }
    if (path === '/') return page('Главная', path, home());
    if (path === '/sitemap') return page('Карта сайта', path, sitemap());
    if (path === '/search') {
      const query = (url.searchParams.get('q') || '').trim().slice(0,100);
      const words = fold(query).split(/\s+/);
      const results = query ? articles.filter(item => {
        const text = fold([item.title,item.summary,item.section.label,...item.paragraphs].join(' '));
        return words.every(word => text.includes(word));
      }) : [];
      return page('Поиск по сайту', path, searchPage(query, results));
    }
    if (path === '/robots.txt') return respond('User-agent: *\nDisallow: /\n', 200, 'text/plain; charset=utf-8');
    if (path === '/news.xml') return respond(newsFeed(url.origin), 200, 'application/rss+xml; charset=utf-8');
    if (path === '/account' || path === '/account/register') return accountGet(request, env.DB, url);
    if (navigation.has(path)) return page(navigation.get(path).title, path, sectionPage(navigation.get(path)));
    if (byPath.has(path)) return page(byPath.get(path).title, path, articlePage(byPath.get(path)));
    return page('Страница не найдена', path, missing(), 404);
  };
}
