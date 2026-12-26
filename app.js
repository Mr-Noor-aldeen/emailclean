(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  var SAMPLE = [
    'Ana Ruiz <ana@example.com>',
    'Ana@Example.com',
    'a.na+orders@gmail.com',
    'ana@gmail.com',
    'info@company.com',
    'sales.uk@company.com',
    'ben@gmial.com',
    'broken@@example.com',
    'chiara@example',
    'dan@example.com, dan@example.com',
    'not an address'
  ].join('\n');

  var state = { result: null };

  function run(text) {
    var result = EMAILCLEAN.analyse(text);
    state.result = result;
    render(result);
    $('result').classList.remove('hidden');
    $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function render(result) {
    var flagged = result.role.length + result.typos.length;
    $('stats').innerHTML =
      '<div class="stat"><b class="count">' + result.total + '</b><span>read</span></div>' +
      '<div class="stat"><b class="count">' + result.valid.length + '</b><span>usable</span></div>' +
      '<div class="stat"><b class="count">' + result.duplicates.length + '</b><span>duplicates</span></div>' +
      '<div class="stat"><b class="count">' + result.invalid.length + '</b><span>not addresses</span></div>' +
      '<div class="stat"><b class="count">' + flagged + '</b><span>worth a look</span></div>';

    var dropped = '<tr><th>Entry</th><th>Why it was dropped</th></tr>';
    result.invalid.forEach(function (item) {
      dropped += '<tr><td class="mono">' + escapeHtml(item.value) + '</td><td>' + escapeHtml(item.reason) + '</td></tr>';
    });
    result.duplicates.forEach(function (item) {
      dropped += '<tr><td class="mono">' + escapeHtml(item.email) + '</td><td>duplicate of <span class="mono">' + escapeHtml(item.kept) + '</span></td></tr>';
    });
    if (!result.invalid.length && !result.duplicates.length) {
      dropped = '<tr><td class="muted">Nothing was dropped.</td></tr>';
    }
    $('dropped').innerHTML = dropped;
    $('dropped-title').textContent = 'Dropped (' + (result.invalid.length + result.duplicates.length) + ')';

    var look = '<tr><th>Address</th><th>What to check</th></tr>';
    result.role.forEach(function (item) {
      look += '<tr><td class="mono">' + escapeHtml(item.email) + '</td><td>role mailbox (<span class="mono">' + escapeHtml(item.word) + '</span>) - usually a shared inbox, rarely a person who replies</td></tr>';
    });
    result.typos.forEach(function (item) {
      look += '<tr><td class="mono">' + escapeHtml(item.email) + '</td><td>domain looks mistyped, probably <span class="mono">' + escapeHtml(item.suggestion) + '</span></td></tr>';
    });
    if (!result.role.length && !result.typos.length) {
      look = '<tr><td class="muted">Nothing to flag.</td></tr>';
    }
    $('look').innerHTML = look;

    var clean = '<tr><th>#</th><th>Address</th><th>Type</th></tr>';
    result.valid.forEach(function (email, index) {
      clean += '<tr><td class="muted">' + (index + 1) + '</td><td class="mono">' + escapeHtml(email) + '</td><td class="muted">' +
        (EMAILCLEAN.isFree(email) ? 'free mailbox' : 'own domain') + '</td></tr>';
    });
    $('clean').innerHTML = clean;
  }

  function download(text, name, type) {
    var blob = new Blob([text], { type: type || 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  $('run').addEventListener('click', function () {
    var text = $('input').value;
    if (!text.trim()) { alert('Paste a list first, or use the sample.'); return; }
    run(text);
  });

  $('sample').addEventListener('click', function () {
    $('input').value = SAMPLE;
    run(SAMPLE);
  });

  // Reads a file as text. UTF-8 first, and only when the bytes are not valid UTF-8 does it
  // fall back: Windows-1256 when the high bytes look Arabic, Windows-1252 otherwise.
  // Reads a file as text. The sniffing lives in core.js so it can be tested: UTF-8
  // first, then the UTF-16 byte order marks Excel writes, then the code-page guess.
  function readFileText(file, done) {
    var reader = new FileReader();
    reader.onload = function () {
      var result = EMAILCLEAN.decodeBytes(new Uint8Array(reader.result));
      done(result.text, result.encoding);
    };
    reader.readAsArrayBuffer(file);
  }

  function showEncoding(encoding) {
    var note = $('encoding-note');
    if (!note) return;
    if (encoding === 'utf-8') {
      note.textContent = '';
      note.classList.add('hidden');
      return;
    }
    note.textContent = 'Read as ' + encoding + '. If the text looks wrong, save the file as CSV UTF-8 and load it again.';
    note.classList.remove('hidden');
  }

  $('file').addEventListener('change', function () {
    if (!this.files || !this.files[0]) return;
    readFileText(this.files[0], function (text, encoding) {
      showEncoding(encoding);
      $('input').value = text;
      run(text);
    });
  });

  $('download-clean').addEventListener('click', function () {
    if (!state.result) return;
    download(EMAILCLEAN.toCSV(state.result), 'clean-list.csv');
  });

  $('download-report').addEventListener('click', function () {
    if (!state.result) return;
    var rows = EMAILCLEAN.report(state.result);
    var lines = rows.map(function (row) {
      return row.map(function (cell) {
        var s = String(cell == null ? '' : cell);
        return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(',');
    });
    download('\uFEFF' + lines.join('\r\n') + '\r\n', 'email-report.csv');
  });

  $('copy').addEventListener('click', function () {
    if (!state.result) return;
    var text = state.result.valid.join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        $('copy').textContent = 'Copied';
        setTimeout(function () { $('copy').textContent = 'Copy the clean list'; }, 1600);
      });
    } else {
      var box = document.createElement('textarea');
      box.value = text;
      document.body.appendChild(box);
      box.select();
      document.execCommand('copy');
      document.body.removeChild(box);
      $('copy').textContent = 'Copied';
      setTimeout(function () { $('copy').textContent = 'Copy the clean list'; }, 1600);
    }
  });
})();
