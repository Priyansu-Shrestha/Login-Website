| ID | Test | Input | Expected | Actual | Pass/Fail |
|---|---|---|---|---|---|
| T1 | Registration | Valid details and CAPTCHA | Account created | | |
| T2 | Empty form | Blank submit | Field message | | |
| T3 | Invalid email | abc@ | Rejected | | |
| T4 | Weak password | password123 | Rejected | | |
| T5 | Strong password | river Lantern 47 orbit! | Accepted | | |
| T6 | Feedback | aaaa1234 | Length, sequence, repeat tips | | |
| T7 | CAPTCHA success | Correct tiles | Verified | | |
| T8 | CAPTCHA failure | Wrong tiles | Blocked | | |
| T9 | CAPTCHA expiry | Verify after 2 minutes | Expired | | |
| T10 | CAPTCHA reuse | Verify twice | Already used | | |
| T11 | Attempts | 4 wrong tries | Too many attempts | | |
| T12 | Duplicates | Existing username, then email | Rejected | | |
| T13 | Hashing | Inspect users table | bcrypt hash only | | |
| T14 | SQL injection | ' OR '1'='1 at login | Invalid login | | |
| T15 | Rate limit | 11 logins | 429 | | |
| T16 | Invalid request | Non-JSON POST | 415 | | |
| T17 | Database error | Read-only database | Generic message | | |
