(function (root) {
  const BAD = ['password','123456','qwerty','letmein','welcome','admin','iloveyou','monkey','dragon','abc123','sunshine'];
  function assess(pw, context = []) {
    const low = pw.toLowerCase(), plain = low.replace(/@/g,'a').replace(/0/g,'o').replace(/\$/g,'s');
    const len = [...pw].length, tips = [];
    const kinds = [/[a-z]/,/[A-Z]/,/\d/,/[^A-Za-z0-9]/].filter(r => r.test(pw)).length;
    const common = BAD.some(w => low.includes(w) || plain.includes(w));
    const personal = context.some(c => c && c.length > 2 && low.includes(c.toLowerCase()));
    const sequence = /abcd|bcde|cdef|1234|2345|3456|4567|5678|6789|4321|qwer|asdf|zxcv/.test(low);
    const repeat = /(.)\1\1/.test(pw) || /(.{2,})\1\1/.test(pw);
    let score = Math.min(len, 24) * 3 + kinds * 7;
    const check = (hit, cost, tip) => { if (hit) { score -= cost; tips.push(tip); } };
    check(len < 15, 0, 'Use at least 15 characters, such as a phrase of unrelated words.');
    check(common, 40, 'Remove common words or passwords.');
    check(personal, 25, 'Leave out your username or email.');
    check(sequence, 15, 'Avoid sequences such as abcd or 1234.');
    check(repeat, 15, 'Avoid repeated characters or patterns.');
    check(kinds < 3, 0, 'Optional: mix in capitals, numbers, spaces or symbols.');
    score = Math.max(0, Math.min(100, score));
    let level = [25,45,65,85].filter(n => score >= n).length;
    if (len < 15 || common || personal) level = Math.min(level, 1);
    const acceptable = level >= 2 && new TextEncoder().encode(pw).length <= 72;
    return { score, level, label: ['Very Weak','Weak','Moderate','Strong','Very Strong'][level], tips, acceptable };
  }
  if (typeof module !== 'undefined') module.exports = assess; else root.assess = assess;
})(this);
