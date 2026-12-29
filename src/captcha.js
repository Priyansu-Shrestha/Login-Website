const { randomInt } = require('crypto');
const SHAPES = {
  bicycles: '<circle cx="25" cy="65" r="17"/><circle cx="75" cy="65" r="17"/><path d="M25 65L42 38H66L75 65M42 38L52 65L66 38M36 33H48"/>',
  cars: '<path d="M10 65V50L28 47L38 32H66L78 47L90 52V65Z"/><circle cx="28" cy="67" r="9"/><circle cx="72" cy="67" r="9"/>',
  trees: '<circle cx="50" cy="36" r="24"/><path d="M45 60V88H55V60"/>',
  houses: '<path d="M15 50L50 18L85 50M24 44V84H76V44M43 84V62H57V84"/>',
  boats: '<path d="M12 66H88L74 82H26ZM50 66V14L78 56H50"/>' };
const image = n => 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none" stroke="hsl(${randomInt(360)},70%,75%)" stroke-width="4"><g transform="rotate(${randomInt(-12,13)} 50 50)">${SHAPES[n]}</g><path d="M${randomInt(100)} ${randomInt(100)}L${randomInt(100)} ${randomInt(100)}" opacity=".3"/></svg>`).toString('base64');
// The challenge lives in the server-side session, never in the browser.
exports.create = session => {
  const all = Object.keys(SHAPES), target = all[randomInt(5)], others = all.filter(n => n !== target);
  const names = Array(randomInt(2, 5)).fill(target);
  while (names.length < 9) names.push(others[randomInt(4)]);
  for (let i = 8; i > 0; i--) { const j = randomInt(i + 1); [names[i], names[j]] = [names[j], names[i]]; }
  session.captcha = { answer: names.flatMap((n, i) => n === target ? [i] : []).join(), expires: Date.now() + 120000, tries: 0, passed: false };
  return { prompt: `Select all images containing ${target}`, images: names.map(image) };
};
exports.verify = (session, picked) => {
  const c = session.captcha;
  if (!c || c.expires < Date.now()) return 'Challenge expired. Refresh.';
  if (c.passed) return 'Challenge already used.';
  if (++c.tries > 3) { session.captcha = c; return 'Too many attempts. Refresh.'; }
  const got = Array.isArray(picked) && picked.every(n => Number.isInteger(n))
    ? [...picked].sort((a, b) => a - b).join()
    : '';
  if (got !== c.answer) { session.captcha = c; return 'Incorrect selection.'; }
  c.passed = true;
  session.captcha = c;
};
exports.ready = session => {
  const c = session.captcha;
  return !!(c && c.passed && c.expires > Date.now());
};
exports.consume = session => {
  const ok = exports.ready(session);
  delete session.captcha;
  return ok;
};
