// ==UserScript==
// @name         Chat to Markdown Exporter (ChatGPT & Claude)
// @namespace    https://github.com/wiks-sq/chat-to-markdown
// @version      1.0.2
// @description  Adds a small "MD" button to ChatGPT and Claude chats: copy or download the conversation as clean Markdown (optional Obsidian frontmatter). Runs locally, no network, no tracking.
// @author       wiks-sq
// @license      MIT
// @match        https://chatgpt.com/*
// @match        https://chat.openai.com/*
// @match        https://claude.ai/*
// @icon         https://raw.githubusercontent.com/wiks-sq/chat-to-markdown/main/icons/icon48.png
// @homepageURL  https://github.com/wiks-sq/chat-to-markdown
// @supportURL   https://github.com/wiks-sq/chat-to-markdown/issues
// @grant        GM_setClipboard
// @grant        GM_getValue
// @grant        GM_setValue
// ==/UserScript==

(function () {
  'use strict';
  const extract = () => {

  function md(node) {
    let out = '';
    const kids = n => Array.from(n.childNodes).map(md).join('');
    if (node.nodeType === 3) return node.textContent.replace(/\s+/g, ' ');
    if (node.nodeType !== 1) return '';
    const t = node.tagName.toLowerCase();
    if (['script', 'style', 'button', 'svg', 'nav'].includes(t)) return '';
    // Screen-reader-only headings and code block chrome (Claude) are not message content.
    if (node.matches('.sr-only, [data-chrome]')) return '';
    // Code block language label (a sibling right before <pre>): already on the fence.
    const nx = node.nextElementSibling, nc = nx && nx.tagName === 'PRE' && nx.querySelector('code[data-code-language]');
    if (nc && node.textContent.trim() === nc.getAttribute('data-code-language')) return '';
    switch (t) {
      case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6':
        return '\n\n' + '#'.repeat(+t[1]) + ' ' + kids(node).trim() + '\n\n';
      case 'p': return '\n\n' + kids(node).trim() + '\n\n';
      case 'br': return '  \n';
      case 'strong': case 'b': return '**' + kids(node).trim() + '**';
      case 'em': case 'i': return '*' + kids(node).trim() + '*';
      case 'a': return '[' + kids(node).trim() + '](' + (node.getAttribute('href') || '') + ')';
      case 'code': return '`' + node.textContent + '`';
      case 'pre': {
        const c = node.querySelector('code');
        const lang = (c && c.getAttribute('data-code-language')) || ((c && c.className.match(/language-([\w+-]+)/)) || [])[1] || '';
        return '\n\n```' + lang + '\n' + (c || node).textContent.replace(/\n$/, '') + '\n```\n\n';
      }
      case 'ul': case 'ol': {
        let i = 0;
        const items = Array.from(node.children).filter(x => x.tagName === 'LI').map(li => {
          i++;
          const body = md(li).trim().replace(/\n/g, '\n  ');
          return (t === 'ol' ? i + '. ' : '- ') + body;
        });
        return '\n\n' + items.join('\n') + '\n\n';
      }
      case 'blockquote': return '\n\n' + kids(node).trim().split('\n').map(l => '> ' + l).join('\n') + '\n\n';
      case 'hr': return '\n\n---\n\n';
      case 'table': {
        const rows = Array.from(node.querySelectorAll('tr')).map(tr =>
          '| ' + Array.from(tr.children).map(c => md(c).trim().replace(/\|/g, '\\|').replace(/\n/g, ' ')).join(' | ') + ' |');
        if (rows.length > 1) {
          const n = (rows[0].match(/\|/g) || []).length - 1;
          rows.splice(1, 0, '|' + ' --- |'.repeat(n));
        }
        return '\n\n' + rows.join('\n') + '\n\n';
      }
      default: return kids(node);
    }
  }
  const clean = s => s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const host = location.hostname;
  let site = 'Chat', msgs = [];
  if (/chatgpt\.com|chat\.openai\.com/.test(host)) {
    site = 'ChatGPT';
    // Two ChatGPT markups: data-message-author-role (app), data-message-role (shared pages, late 2026).
    document.querySelectorAll('[data-message-author-role], [data-message-role]').forEach(el => {
      const role = el.getAttribute('data-message-author-role') || el.getAttribute('data-message-role');
      const body = el.querySelector('.markdown, .whitespace-pre-wrap, [data-assistant-markdown], [data-user-message-bubble]') || el;
      msgs.push({ role: role === 'user' ? 'You' : 'ChatGPT', text: clean(md(body)) });
    });
  } else if (/claude\.ai/.test(host)) {
    site = 'Claude';
    // Late 2026 markup: assistant turns are [data-testid="assistant-message"]; older: .font-claude-response.
    const turns = '[data-testid="user-message"], [data-testid="assistant-message"], .font-claude-response, [data-is-streaming]';
    document.querySelectorAll(turns).forEach(el => {
      if (el.parentElement.closest(turns)) return;
      const user = el.matches('[data-testid="user-message"]');
      // Answer text lives in Prose blocks; the rest of a turn is tool status, buttons and dates.
      const prose = user ? [] : Array.from(el.querySelectorAll('[data-cds="Prose"]')).filter(x => !x.parentElement.closest('[data-cds="Prose"]'));
      msgs.push({ role: user ? 'You' : 'Claude', text: clean((prose.length ? prose : [el]).map(md).join('\n\n')) });
    });
  }
  msgs = msgs.filter(m => m.text);
  let title = document.title.replace(/\s*[|\-–]\s*(ChatGPT|Claude)\s*$/i, '').trim();
  if (site === 'Claude' && /^(Claude)?$/.test(title)) {
    title = Array.from(document.querySelectorAll('h1'), h => h.textContent.trim()).find(x => x && x !== 'Claude') || '';
  }
  return { site, title: title || 'Conversation', url: location.href, msgs };
  };
  function build(d, fm, withUrl) {
    let out = '';
    if (fm) {
      out += '---\ntitle: "' + d.title.replace(/"/g, '\\"') + '"\ndate: ' + new Date().toISOString().slice(0, 10) + '\nsource: ' + d.site + '\n';
      if (withUrl) out += 'url: ' + d.url + '\n';
      out += 'tags: [ai-chat]\n---\n\n';
    }
    out += '# ' + d.title + '\n\n';
    out += d.msgs.map(m => '## ' + m.role + '\n\n' + m.text).join('\n\n') + '\n';
    return out;
  }
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:2147483647;font:13px system-ui,sans-serif;color:#222';
  const btn = document.createElement('button');
  btn.textContent = 'MD';
  btn.title = 'Export this chat to Markdown';
  btn.style.cssText = 'width:36px;height:36px;border-radius:18px;border:1px solid #888;background:#fff;cursor:pointer;font-weight:700;opacity:.7';
  const panel = document.createElement('div');
  panel.style.cssText = 'display:none;position:absolute;right:0;bottom:44px;width:220px;padding:10px;background:#fff;border:1px solid #888;border-radius:8px;box-shadow:0 2px 10px #0004';
  panel.innerHTML = '<label style="display:block"><input type="checkbox" id="c2m-fm"> Obsidian frontmatter</label>' +
    '<label style="display:block;margin-bottom:8px"><input type="checkbox" id="c2m-url"> Include chat URL</label>' +
    '<button id="c2m-copy">Copy</button> <button id="c2m-dl">Download .md</button><div id="c2m-st" style="margin-top:6px;font-size:12px"></div>';
  box.append(panel, btn);
  btn.onclick = () => { panel.style.display = panel.style.display === 'none' ? 'block' : 'none'; };
  const $ = id => panel.querySelector('#' + id);
  const get = (k, d) => (typeof GM_getValue === 'function' ? GM_getValue(k, d) : d);
  const set = (k, v) => { if (typeof GM_setValue === 'function') GM_setValue(k, v); };
  function run(kind) {
    const d = extract();
    if (!d.msgs.length) { $('c2m-st').textContent = 'No messages found on this page.'; return; }
    const text = build(d, $('c2m-fm').checked, $('c2m-url').checked);
    set('fm', $('c2m-fm').checked); set('url', $('c2m-url').checked);
    if (kind === 'copy') {
      (typeof GM_setClipboard === 'function' ? Promise.resolve(GM_setClipboard(text)) : navigator.clipboard.writeText(text))
        .then(() => { $('c2m-st').textContent = 'Copied ' + d.msgs.length + ' messages.'; });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
      a.download = (d.title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'chat') + '.md';
      a.click();
      $('c2m-st').textContent = 'Downloaded ' + a.download;
    }
  }
  $('c2m-fm').checked = !!get('fm', false); $('c2m-url').checked = !!get('url', false);
  $('c2m-copy').onclick = () => run('copy');
  $('c2m-dl').onclick = () => run('dl');
  document.body.appendChild(box);
})();
