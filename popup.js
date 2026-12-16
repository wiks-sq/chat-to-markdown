const $ = id => document.getElementById(id);
const api = typeof browser !== 'undefined' ? browser : chrome;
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
async function grab() {
  const [tab] = await api.tabs.query({ active: true, currentWindow: true });
  const r = await api.scripting.executeScript({ target: { tabId: tab.id }, files: ['extract.js'] });
  return r && r[0] && r[0].result;
}
function status(t, c) { $('status').textContent = t; $('status').className = 'status ' + (c || ''); }
async function run(kind) {
  let d;
  try { d = await grab(); } catch (e) { return status('Cannot read this page. Open a ChatGPT or Claude chat first.', 'err'); }
  if (!d || !d.msgs.length) return status('No messages found on this page.', 'err');
  const text = build(d, $('fm').checked, $('url').checked);
  api.storage.local.set({ fm: $('fm').checked, url: $('url').checked });
  $('preview').hidden = false; $('preview').textContent = text.slice(0, 1500);
  if (kind === 'copy') {
    await navigator.clipboard.writeText(text);
    status('Copied ' + d.msgs.length + ' messages as Markdown.', 'ok');
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
    a.download = (d.title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'chat') + '.md';
    a.click();
    status('Downloaded ' + a.download, 'ok');
  }
}
api.storage.local.get(['fm', 'url']).then(s => { $('fm').checked = !!s.fm; $('url').checked = !!s.url; });
$('copy').onclick = () => run('copy');
$('dl').onclick = () => run('dl');
