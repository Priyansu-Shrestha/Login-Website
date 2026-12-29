# PriyansuCodes: secure registration (CET324)
Features: registration, strength feedback, server-checked image CAPTCHA, login, dashboard, password change.
Stack: HTML, CSS, JavaScript, Node.js, Express, SQLite (node:sqlite), bcrypt, Helmet.

## Run on Windows 11
Install Node.js 24 LTS. In the VS Code terminal:

    npm install
    copy .env.example .env
    npm start

Open http://localhost:3000. The database is created automatically. If PowerShell blocks npm, use npm.cmd.

## Files
src/server.js (API, security, database), src/captcha.js, public/strength.js (shared algorithm), public/script.js, style.css, dashboard.css, art.svg, *.html, tests/test-cases.md.

## Security
15-character minimum, blocklist, bcrypt cost 12, prepared statements, HttpOnly SameSite cookies, rate limits, CSP, last-5 reuse check.

## Limitations
In-memory sessions; no MFA, email verification or HTTPS; password change does not end other sessions; small blocklist; simple drawings can be solved by image recognition; CAPTCHA is not accessible to blind users.
