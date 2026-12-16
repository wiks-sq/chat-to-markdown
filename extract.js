// Injected on click (activeTab). Reads the DOM of the user's own open page only. No network.
(() => {
  function md(node) {
    let out = '';
    const kids = n => Array.from(n.childNodes).map(md).join('');
    if (node.nodeType === 3) return node.textContent.replace(/\s+/g, ' ');
    if (node.nodeType !== 1) return '';
    const t = node.tagName.toLowerCase();
    if (['script', 'style', 'button', 'svg', 'nav'].includes(t)) return '';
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
    document.querySelectorAll('[data-testid="user-message"], .font-claude-response, [data-is-streaming]').forEach(el => {
      if (msgs.length && el.closest('.font-claude-response') && el.closest('.font-claude-response') !== el) return;
      const user = el.matches('[data-testid="user-message"]');
      msgs.push({ role: user ? 'You' : 'Claude', text: clean(md(el)) });
    });
  }
  msgs = msgs.filter(m => m.text);
  return { site, title: document.title.replace(/\s*[|\-–]\s*(ChatGPT|Claude)\s*$/i, '').trim() || 'Conversation', url: location.href, msgs };
})();
