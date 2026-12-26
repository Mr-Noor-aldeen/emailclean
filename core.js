/* Sorting out a list of email addresses: shape, duplicates, role mailboxes, likely typos. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.EMAILCLEAN = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ROLE_WORDS = [
    'info', 'sales', 'support', 'admin', 'administrator', 'contact', 'hello', 'billing', 'accounts',
    'accounting', 'office', 'team', 'help', 'helpdesk', 'noreply', 'no-reply', 'donotreply', 'postmaster',
    'webmaster', 'marketing', 'jobs', 'careers', 'press', 'enquiries', 'inquiries', 'orders', 'service',
    'hr', 'finance', 'legal', 'privacy', 'abuse', 'security', 'newsletter', 'mail'
  ];

  var DOMAIN_TYPOS = {
    'gmial.com': 'gmail.com',
    'gmai.com': 'gmail.com',
    'gmail.co': 'gmail.com',
    'gmail.con': 'gmail.com',
    'gmaill.com': 'gmail.com',
    'gnail.com': 'gmail.com',
    'gmail.cm': 'gmail.com',
    'hotmial.com': 'hotmail.com',
    'hotmai.com': 'hotmail.com',
    'hotmail.co': 'hotmail.com',
    'hotmall.com': 'hotmail.com',
    'yaho.com': 'yahoo.com',
    'yahoo.co': 'yahoo.com',
    'yahooo.com': 'yahoo.com',
    'yhaoo.com': 'yahoo.com',
    'outlok.com': 'outlook.com',
    'outllok.com': 'outlook.com',
    'outlook.co': 'outlook.com',
    'iclould.com': 'icloud.com',
    'icloud.co': 'icloud.com',
    'protonmai.com': 'protonmail.com',
    'gmx.co': 'gmx.com'
  };

  var FREE_DOMAINS = ['gmail.com', 'googlemail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'live.com', 'icloud.com', 'aol.com', 'protonmail.com', 'gmx.com', 'mail.com', 'yandex.com', 'zoho.com'];

  function normalize(raw) {
    var s = String(raw == null ? '' : raw);
    // An address copied out of an Arabic document, a Word file or a PDF arrives wrapped in
    // invisible direction marks - U+200E, U+200F and the bidi controls - which no address can
    // contain. They are stripped before anything else, or a perfectly good address is reported
    // as having an odd character.
    s = s.replace(/[\u200B-\u200D\u2060\uFEFF\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '');
    s = s.trim();
    s = s.replace(/^mailto:/i, '');
    var angled = s.match(/<([^>]+)>/);
    if (angled) s = angled[1].trim();
    s = s.replace(/^[<("'\[]+/, '').replace(/[>)"'\]]+$/, '');
    s = s.replace(/^[,;:]+/, '');
    s = s.replace(/[,;:.]+$/, '');
    return s.trim();
  }

  function validate(raw) {
    var s = normalize(raw);
    if (!s) return { ok: false, reason: 'empty' };
    if (/\s/.test(s)) return { ok: false, reason: 'contains a space' };
    var at = s.lastIndexOf('@');
    if (at === -1) return { ok: false, reason: 'no @' };
    if (s.indexOf('@') !== at) return { ok: false, reason: 'more than one @' };
    var local = s.slice(0, at);
    var domain = s.slice(at + 1);
    if (!local) return { ok: false, reason: 'nothing before the @' };
    if (!/^[A-Za-z0-9._%+'-]+$/.test(local)) return { ok: false, reason: 'odd character before the @' };
    if (/^\.|\.$|\.\./.test(local)) return { ok: false, reason: 'dot in the wrong place before the @' };
    if (!domain) return { ok: false, reason: 'nothing after the @' };
    if (domain.indexOf('.') === -1) return { ok: false, reason: 'domain has no dot' };
    if (!/^[A-Za-z0-9.-]+$/.test(domain)) return { ok: false, reason: 'odd character in the domain' };
    if (/^-|-$|^\.|\.$|\.\./.test(domain)) return { ok: false, reason: 'domain starts or ends badly' };
    var tld = domain.split('.').pop();
    if (tld.length < 2) return { ok: false, reason: 'domain ending is too short' };
    return { ok: true, reason: '' };
  }

  function splitList(text) {
    return String(text == null ? '' : text)
      .split(/[\s,;]+/)
      .map(function (part) { return part.trim(); })
      .filter(function (part) { return part !== ''; });
  }

  // The same mailbox written two ways. Gmail ignores dots; almost every provider ignores +tags.
  function dedupeKey(email) {
    var lower = email.toLowerCase();
    var at = lower.lastIndexOf('@');
    var local = lower.slice(0, at);
    var domain = lower.slice(at + 1);
    local = local.split('+')[0];
    if (domain === 'gmail.com' || domain === 'googlemail.com') {
      local = local.replace(/\./g, '');
      domain = 'gmail.com';
    }
    return local + '@' + domain;
  }

  function roleWord(email) {
    var local = email.split('@')[0].toLowerCase();
    var first = local.split(/[._-]/)[0];
    if (ROLE_WORDS.indexOf(local) >= 0) return local;
    if (ROLE_WORDS.indexOf(first) >= 0) return first;
    return null;
  }

  function typoSuggestion(email) {
    var parts = email.split('@');
    var domain = parts[1].toLowerCase();
    if (DOMAIN_TYPOS[domain]) return parts[0] + '@' + DOMAIN_TYPOS[domain];
    return null;
  }

  function isFree(email) {
    var domain = email.split('@')[1].toLowerCase();
    return FREE_DOMAINS.indexOf(domain) >= 0;
  }

  function analyse(text) {
    var tokens = splitList(text);
    var seen = {};
    var valid = [], invalid = [], duplicates = [], role = [], typos = [];

    tokens.forEach(function (token) {
      var cleaned = normalize(token);
      var check = validate(cleaned);
      if (!check.ok) {
        invalid.push({ value: token, reason: check.reason });
        return;
      }
      var lower = cleaned.toLowerCase();
      var key = dedupeKey(lower);
      if (Object.prototype.hasOwnProperty.call(seen, key)) {
        duplicates.push({ email: lower, kept: seen[key] });
        return;
      }
      seen[key] = lower;
      valid.push(lower);
      var word = roleWord(lower);
      if (word) role.push({ email: lower, word: word });
      var suggestion = typoSuggestion(lower);
      if (suggestion) typos.push({ email: lower, suggestion: suggestion });
    });

    return {
      total: tokens.length,
      valid: valid,
      invalid: invalid,
      duplicates: duplicates,
      role: role,
      typos: typos
    };
  }

  function toCSV(result, options) {
    options = options || {};
    var lines = ['email'];
    result.valid.forEach(function (email) { lines.push(email); });
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }

  function report(result) {
    var rows = [['email', 'note']];
    result.valid.forEach(function (email) {
      var notes = [];
      var word = roleWord(email);
      if (word) notes.push('role mailbox (' + word + ')');
      var suggestion = typoSuggestion(email);
      if (suggestion) notes.push('check the domain, did you mean ' + suggestion);
      if (isFree(email)) notes.push('free mailbox');
      rows.push([email, notes.join('; ')]);
    });
    result.invalid.forEach(function (item) { rows.push([item.value, 'dropped: ' + item.reason]); });
    result.duplicates.forEach(function (item) { rows.push([item.email, 'dropped: duplicate of ' + item.kept]); });
    return rows;
  }

    // Reading the bytes of a file the person dropped in. UTF-8 first, then the two byte order
  // marks that mean UTF-16 - which is what Excel's "Unicode Text" export writes, and the export
  // Arabic speakers reach for because it is the one that keeps Arabic intact. Without this the
  // UTF-16 file falls through to the code-page guess and every character arrives as garbage.
  // Scores a decoding: Arabic letters and ordinary printable text count in its favour,
  // control characters and replacement characters count hard against it.
  function badness(text) {
    var bad = 0, good = 0, n = text.length;
    for (var i = 0; i < n; i++) {
      var c = text.charCodeAt(i);
      if (c === 0 || (c < 0x20 && c !== 9 && c !== 10 && c !== 13) || c === 0xFFFD) { bad++; continue; }
      if (c < 0x7F) { good++; continue; }
      if ((c >= 0x0600 && c <= 0x06FF) || (c >= 0xFB50 && c <= 0xFEFF)) { good += 2; continue; }
      if ((c >= 0x00A0 && c <= 0x024F) || (c >= 0x2000 && c <= 0x206F) || (c >= 0x0600 && c <= 0x065F)) { good++; continue; }
      if (c === 0x20AC || c === 0x2018 || c === 0x2019 || c === 0x201C || c === 0x201D || c === 0x2013 || c === 0x2014) { good++; continue; }
      // Anything else - CJK, Hangul, private use, symbols - is what a single-byte Arabic file
      // turns into when it is read as UTF-16, so it counts against the reading.
      bad += 2;
    }
    return { bad: bad, score: good - bad * 4 };
  }

  function decodeBytes(bytes) {
    var b = bytes || new Uint8Array(0);
    if (!b.length) return { text: '', encoding: 'utf-8' };
    if (b.length >= 2 && b[0] === 0xFF && b[1] === 0xFE) {
      return { text: new TextDecoder('utf-16le').decode(b.subarray(2)), encoding: 'utf-16le' };
    }
    if (b.length >= 2 && b[0] === 0xFE && b[1] === 0xFF) {
      return { text: new TextDecoder('utf-16be').decode(b.subarray(2)), encoding: 'utf-16be' };
    }
    // No byte order mark. Excel and several ERP exports write UTF-16 without one, and an
    // Arabic file in that shape is mostly ASCII bytes in the low position plus 0x06 in the
    // high one, so a NUL count alone does not catch it and UTF-8 "succeeds" on the noise.
    // Decode every plausible way and keep the one with the fewest control characters.
    var evenNul = 0, oddNul = 0, pairs = 0;
    for (var i = 0; i + 1 < b.length; i += 2) {
      pairs++;
      if (b[i] === 0) evenNul++;
      if (b[i + 1] === 0) oddNul++;
    }
    if (pairs > 4 && oddNul > pairs * 0.6) return { text: new TextDecoder('utf-16le').decode(b), encoding: 'utf-16le' };
    if (pairs > 4 && evenNul > pairs * 0.6) return { text: new TextDecoder('utf-16be').decode(b), encoding: 'utf-16be' };

    var candidates = [];
    if (pairs > 4 && b.length % 2 === 0) {
      try {
        var le = new TextDecoder('utf-16le').decode(b);
        var sl = badness(le);
        candidates.push({ encoding: 'utf-16le', text: le, bad: sl.bad, score: sl.score });
      } catch (error) { /* ignore */ }
      try {
        var be = new TextDecoder('utf-16be').decode(b);
        var sb = badness(be);
        candidates.push({ encoding: 'utf-16be', text: be, bad: sb.bad, score: sb.score });
      } catch (error) { /* ignore */ }
    }
    var utf8 = null;
    try {
      var u = new TextDecoder('utf-8', { fatal: true }).decode(b);
      var su = badness(u);
      utf8 = { encoding: 'utf-8', text: u, bad: su.bad, score: su.score };
    } catch (error) { /* not UTF-8 */ }
    if (utf8) candidates.push(utf8);

    if (candidates.length) {
      var best = candidates[0];
      for (var k = 1; k < candidates.length; k++) {
        // A UTF-16 reading wins only if it scores strictly better, so ordinary UTF-8 text
        // that happens to be even-length is never pulled into UTF-16 by a tie.
        if (candidates[k].score > best.score) best = candidates[k];
      }
      if (best.bad === 0 || best.encoding === 'utf-8') return { text: best.text, encoding: best.encoding };
      // every reading has control characters: fall through to the legacy single-byte path
    }
    var high = 0, run = 0, longestRun = 0;
    for (var j = 0; j < b.length; j++) {
      if (b[j] < 0x80) { run = 0; continue; }
      high++;
      run++;
      if (run > longestRun) longestRun = run;
    }
    var encoding = high && longestRun >= 2 ? 'windows-1256' : 'windows-1252';
    return { text: new TextDecoder(encoding).decode(b), encoding: encoding };
  }

return {
    normalize: normalize,
    validate: validate,
    splitList: splitList,
    dedupeKey: dedupeKey,
    roleWord: roleWord,
    typoSuggestion: typoSuggestion,
    isFree: isFree,
    analyse: analyse,
    toCSV: toCSV,
    report: report,
    decodeBytes: decodeBytes
  };
});
