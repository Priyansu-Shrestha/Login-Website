const path = require('path');
const express = require('express'), helmet = require('helmet'), session = require('express-session');
const bcrypt = require('bcrypt'), rateLimit = require('express-rate-limit');
const { DatabaseSync } = require('node:sqlite');
const assess = require('../public/strength'), captcha = require('./captcha');
try { process.loadEnvFile(path.join(__dirname, '../.env')); } catch {}
const db = new DatabaseSync(path.join(__dirname, '../database/app.db'));
db.exec(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT UNIQUE COLLATE NOCASE NOT NULL, email TEXT UNIQUE COLLATE NOCASE NOT NULL, hash TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP, changed_at TEXT);
CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, hash TEXT NOT NULL);`);
const app = express();
app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
app.use(express.static(path.join(__dirname, '../public')));
app.use(express.json({ limit: '10kb' }));
app.use(session({ secret: process.env.SESSION_SECRET || require('crypto').randomBytes(32).toString('hex'), resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'strict', maxAge: 1800000 } }));
const limit = n => rateLimit({ windowMs: 900000, limit: n, message: { error: 'Too many requests. Wait 15 minutes.' } });
app.use('/api', limit(200), (req, res, next) => {
  if (req.method === 'POST' && !req.is('application/json')) return res.status(415).json({ error: 'Invalid request.' });
  req.body ||= {}; next();
});
const fail = (res, error, code = 400) => res.status(code).json({ error });
const str = v => typeof v === 'string' ? v : '';
const login = (req, res, next) => req.session.userId ? next() : fail(res, 'Please log in.', 401);
const DUMMY = bcrypt.hashSync('timing-equaliser', 12);

app.get('/api/captcha', (req, res) => res.json(captcha.create(req.session)));
app.post('/api/captcha/verify', (req, res) => {
  const error = captcha.verify(req.session, req.body.selected);
  error ? fail(res, error) : res.json({ message: 'CAPTCHA verified.' });
});
app.post('/api/register', limit(10), async (req, res, next) => { try {
  const username = str(req.body.username).trim(), email = str(req.body.email).trim().toLowerCase(), pw = str(req.body.password);
  if (!/^\w{3,30}$/.test(username)) return fail(res, 'Username: 3-30 letters, numbers or underscores.');
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(res, 'Enter a valid email.');
  if (pw !== req.body.confirm) return fail(res, 'Passwords do not match.');
  if (!assess(pw, [username, email.split('@')[0]]).acceptable) return fail(res, 'Password is too weak or too long.');
  if (!captcha.ready(req.session)) return fail(res, 'Complete the CAPTCHA first.');
  const hash = await bcrypt.hash(pw, 12);
  try { db.prepare('INSERT INTO users(username,email,hash) VALUES(?,?,?)').run(username, email, hash); }
  catch (e) { if (String(e.message).includes('UNIQUE')) return fail(res, 'Username or email is unavailable.', 409); throw e; }
  captcha.consume(req.session);
  res.status(201).json({ message: 'Account created.' });
} catch (e) { next(e); } });
app.post('/api/login', limit(10), async (req, res, next) => { try {
  const user = db.prepare('SELECT id,hash FROM users WHERE username=?').get(str(req.body.username).trim());
  const ok = await bcrypt.compare(str(req.body.password), user ? user.hash : DUMMY);
  if (!user || !ok) return fail(res, 'Invalid username or password.', 401);
  req.session.regenerate(err => { if (err) return next(err); req.session.userId = user.id; res.json({ message: 'Logged in.' }); });
} catch (e) { next(e); } });
app.get('/api/me', login, (req, res) => {
  const user = db.prepare('SELECT username,email,created_at,changed_at FROM users WHERE id=?').get(req.session.userId);
  if (!user) return fail(res, 'Please log in.', 401);
  res.json(user);
});
app.post('/api/password', limit(10), login, async (req, res, next) => { try {
  const id = req.session.userId, pw = str(req.body.password);
  const user = db.prepare('SELECT * FROM users WHERE id=?').get(id);
  if (!user) return fail(res, 'Please log in.', 401);
  if (!await bcrypt.compare(str(req.body.current), user.hash)) return fail(res, 'Current password is incorrect.');
  if (pw !== req.body.confirm) return fail(res, 'Passwords do not match.');
  if (!assess(pw, [user.username, user.email.split('@')[0]]).acceptable) return fail(res, 'New password is too weak or too long.');
  for (const row of [user, ...db.prepare('SELECT hash FROM history WHERE user_id=? ORDER BY id DESC LIMIT 4').all(id)])
    if (await bcrypt.compare(pw, row.hash)) return fail(res, 'Do not reuse a recent password.');
  const hash = await bcrypt.hash(pw, 12);
  db.exec('BEGIN');
  try {
    db.prepare('INSERT INTO history(user_id,hash) VALUES(?,?)').run(id, user.hash);
    db.prepare('UPDATE users SET hash=?, changed_at=CURRENT_TIMESTAMP WHERE id=?').run(hash, id);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  res.json({ message: 'Password changed.' });
} catch (e) { next(e); } });
app.post('/api/logout', (req, res) => req.session.destroy(() => res.json({ message: 'Logged out.' })));
app.use((err, req, res, next) => { console.error(err); fail(res, 'Something went wrong.', err.status || 500); });
app.listen(process.env.PORT || 3000, '127.0.0.1', () => console.log(`http://localhost:${process.env.PORT || 3000}`));
