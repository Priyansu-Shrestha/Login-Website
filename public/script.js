const page = document.body.dataset.page;
const msgEl = document.getElementById('msg');
let selected = new Set();
let captchaPassed = false;
let step = 0;

// Registration wizard: show one step at a time.
function goTo(n) {
  step = n;
  document.querySelectorAll('.step').forEach((el, i) => { el.hidden = i !== n; });
  document.querySelectorAll('#steps li').forEach((li, i) => { li.className = i < n ? 'done' : i === n ? 'now' : ''; });
  document.getElementById('back').hidden = n === 0;
  document.querySelector('.submit').textContent = n === 2 ? 'Create account' : 'Continue';
  show(msgEl, '');
  if (n === 2) loadCaptcha();
}

function stepError() {
  const v = (id) => document.getElementById(id).value;
  if (step === 0) {
    if (!/^\w{3,30}$/.test(v('username').trim())) return 'Username: 3-30 letters, numbers or underscores.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email').trim())) return 'Enter a valid email.';
  } else {
    if (!assess(v('password'), [v('username'), v('email').split('@')[0]]).acceptable) return 'Choose a stronger password.';
    if (v('password') !== v('confirm')) return 'Passwords do not match.';
  }
}

function addShowButtons() {
  for (const input of document.querySelectorAll('input[type="password"]')) {
    const wrap = document.createElement('div');
    wrap.className = 'pw-wrap';
    input.replaceWith(wrap);
    const eye = document.createElement('button');
    eye.type = 'button';
    eye.className = 'eye';
    eye.textContent = 'Show';
    eye.setAttribute('aria-label', 'Show password');
    eye.addEventListener('click', () => {
      const hidden = input.type === 'password';
      input.type = hidden ? 'text' : 'password';
      eye.textContent = hidden ? 'Hide' : 'Show';
      eye.setAttribute('aria-label', hidden ? 'Hide password' : 'Show password');
    });
    wrap.append(input, eye);
  }
}

function show(el, text, ok) {
  if (!el) return;
  el.textContent = text || '';
  el.className = text ? (ok ? 'ok' : 'bad') : '';
}

async function api(url, body) {
  const opts = { method: body === undefined ? 'GET' : 'POST', headers: { Accept: 'application/json' } };
  if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  try {
    const res = await fetch(url, opts);
    let data = {};
    try { data = await res.json(); } catch { /* non-JSON error page */ }
    return { ok: res.ok, ...data };
  } catch {
    return { ok: false, error: 'Cannot reach the server.' };
  }
}

function paintStrength() {
  const bar = document.getElementById('bar');
  const input = document.getElementById('password');
  if (!bar || !input || typeof assess !== 'function') return;
  const username = document.getElementById('username');
  const email = document.getElementById('email');
  const context = [username && username.value, email && email.value.split('@')[0]];
  const result = assess(input.value, context);
  bar.dataset.level = String(result.level);
  bar.querySelector('i').style.width = (input.value ? result.score : 0) + '%';
  document.getElementById('level').textContent = input.value ? result.label : '';
  const tips = document.getElementById('tips');
  tips.replaceChildren();
  for (const tip of input.value ? result.tips : []) {
    const li = document.createElement('li');
    li.textContent = tip;
    tips.append(li);
  }
}

async function loadCaptcha() {
  captchaPassed = false;
  selected = new Set();
  show(document.getElementById('capmsg'), '');
  const data = await api('/api/captcha');
  const prompt = document.getElementById('prompt');
  const grid = document.getElementById('grid');
  if (!data.images) {
    prompt.textContent = 'Image check unavailable.';
    grid.replaceChildren();
    show(document.getElementById('capmsg'), data.error || 'Could not load the image check.', false);
    return;
  }
  prompt.textContent = data.prompt;
  grid.replaceChildren();
  data.images.forEach((src, index) => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'tile';
    tile.setAttribute('aria-pressed', 'false');
    tile.setAttribute('aria-label', 'Image ' + (index + 1));
    const img = document.createElement('img');
    img.alt = '';
    img.src = src;
    tile.append(img);
    tile.addEventListener('click', () => {
      if (captchaPassed) return;
      if (selected.has(index)) selected.delete(index);
      else selected.add(index);
      tile.setAttribute('aria-pressed', selected.has(index) ? 'true' : 'false');
    });
    grid.append(tile);
  });
}

function fillProfile(user) {
  const dl = document.getElementById('profile');
  const rows = [
    ['Username', user.username],
    ['Email', user.email],
    ['Created', user.created_at],
    ['Password changed', user.changed_at || 'Not changed yet']
  ];
  dl.replaceChildren();
  for (const [label, value] of rows) {
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    dl.append(dt, dd);
  }
}

function fillSummary(user) {
  const toDate = (s) => new Date(s.replace(' ', 'T') + 'Z');
  const set = (id, text) => { document.getElementById(id).textContent = text; };
  set('hello', 'Welcome, ' + user.username);
  set('avatar', user.username[0].toUpperCase());
  set('today', new Date().toLocaleDateString('en-GB', { dateStyle: 'full' }));
  set('days', Math.max(0, Math.floor((Date.now() - toDate(user.created_at)) / 86400000)));
  set('changed', user.changed_at ? toDate(user.changed_at).toLocaleDateString('en-GB') : 'Never');
}

function animateDashboard() {
  const today = document.getElementById('today');
  const tick = () => { today.textContent = new Date().toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'medium' }); };
  tick();
  setInterval(tick, 1000);

  const days = document.getElementById('days');
  const total = Number(days.textContent);
  const start = performance.now();
  const count = (now) => {
    const t = Math.min(Math.max((now - start) / 1200, 0), 1);
    days.textContent = Math.round(total * t);
    if (t < 1) requestAnimationFrame(count);
  };
  requestAnimationFrame(count);
}

async function onSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('.submit');
  const username = document.getElementById('username');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const confirm = document.getElementById('confirm');
  const current = document.getElementById('current');

  if (page === 'login') {
    if (!username.value.trim() || !password.value) return show(msgEl, 'Enter your username and password.', false);
    button.disabled = true;
    const result = await api('/api/login', { username: username.value.trim(), password: password.value });
    button.disabled = false;
    if (!result.ok) return show(msgEl, result.error || 'Log in failed.', false);
    location.href = 'dashboard.html';
    return;
  }

  if (page === 'register') {
    if (step < 2) {
      const error = stepError();
      return error ? show(msgEl, error, false) : goTo(step + 1);
    }
    button.disabled = true;
    try {
      if (!captchaPassed) {
        const check = await api('/api/captcha/verify', { selected: [...selected] });
        if (!check.ok && check.error !== 'Challenge already used.') {
          show(document.getElementById('capmsg'), check.error, false);
          if (/expired|too many|refresh/i.test(check.error || '')) await loadCaptcha();
          return;
        }
        captchaPassed = true;
        show(document.getElementById('capmsg'), check.message || 'CAPTCHA verified.', true);
      }
      const result = await api('/api/register', {
        username: username.value.trim(),
        email: email.value.trim(),
        password: password.value,
        confirm: confirm.value
      });
      if (!result.ok) {
        show(msgEl, result.error || 'Could not create the account.', false);
        if (/CAPTCHA/i.test(result.error || '')) await loadCaptcha();
        return;
      }
      location.href = 'success.html';
    } finally {
      button.disabled = false;
    }
    return;
  }

  if (page === 'password') {
    if (!current.value || !password.value || !confirm.value) return show(msgEl, 'Fill in every field.', false);
    if (password.value !== confirm.value) return show(msgEl, 'Passwords do not match.', false);
    button.disabled = true;
    const result = await api('/api/password', {
      current: current.value,
      password: password.value,
      confirm: confirm.value
    });
    button.disabled = false;
    show(msgEl, result.ok ? result.message : (result.error || 'Could not change the password.'), result.ok);
    if (result.ok) form.reset();
    paintStrength();
  }
}

async function init() {
  document.getElementById('password')?.addEventListener('input', paintStrength);
  document.getElementById('username')?.addEventListener('input', paintStrength);
  document.getElementById('email')?.addEventListener('input', paintStrength);
  addShowButtons();
  document.querySelector('form')?.addEventListener('submit', onSubmit);

  if (page === 'register') {
    document.getElementById('refresh').addEventListener('click', loadCaptcha);
    document.getElementById('back').addEventListener('click', () => goTo(step - 1));
    goTo(0);
  }

  if (page === 'dashboard' || page === 'password') {
    const me = await api('/api/me');
    if (!me.ok) {
      location.href = 'login.html';
      return;
    }
    if (page === 'dashboard') {
      fillProfile(me);
      fillSummary(me);
    }
  }

  document.getElementById('logout')?.addEventListener('click', async () => {
    await api('/api/logout', {});
    location.href = 'login.html';
  });
}

init();