import re

with open('server.js', 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Add esc and formatDate before initializeDatabase
old = '''const all = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.all(sql, params, function (err, rows) {
      if (err) reject(err);
      else resolve(rows);
    });
  });

function initializeDatabase() {'''

new = '''const all = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.all(sql, params, function (err, rows) {
      if (err) reject(err);
      else resolve(rows);
    });
  });

function esc(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function initializeDatabase() {'''

content = content.replace(old, new)

# 2. Fix PDF export route Content-Type
content = content.replace(
    "res.setHeader('Content-Type', 'text/html');",
    "res.setHeader('Content-Type', 'text/html; charset=utf-8');"
)

# Fix PDF template to use esc()
old_tpl = '''      const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Journal Export</title>
<style>
  body { font-family: Georgia, serif; max-width: 800px; margin: 0 auto; padding: 40px 20px; color: #1e293b; }
  h1 { font-size: 28px; margin-bottom: 8px; }
  .entry { margin-bottom: 40px; padding-bottom: 24px; border-bottom: 1px solid #e2e8f0; }
  .entry h2 { font-size: 20px; margin-bottom: 6px; }
  .meta { font-size: 13px; color: #64748b; margin-bottom: 12px; }
  .content { line-height: 1.7; font-size: 15px; white-space: pre-wrap; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
  <h1>My Journal Export</h1>
  <p style="color:#64748b">Exported on ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
  ${entries
    .map(
      e => `<div class="entry">
    <h2>${e.title || 'Untitled'}</h2>
    <div class="meta">${formatDate(e.date)} | Mood: ${e.mood}${e.tags ? ' | Tags: ' + e.tags : ''}</div>
    <div class="content">${e.content || ''}</div>
  </div>`,
    )
    .join('')}
</body>
</html>`;'''

new_tpl = '''      const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Journal Export</title>
<style>
  body { font-family: Georgia, serif; max-width: 800px; margin: 0 auto; padding: 40px 20px; color: #1e293b; }
  h1 { font-size: 28px; margin-bottom: 8px; }
  .entry { margin-bottom: 40px; padding-bottom: 24px; border-bottom: 1px solid #e2e8f0; }
  .entry h2 { font-size: 20px; margin-bottom: 6px; }
  .meta { font-size: 13px; color: #64748b; margin-bottom: 12px; }
  .content { line-height: 1.7; font-size: 15px; white-space: pre-wrap; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
  <h1>My Journal Export</h1>
  <p style="color:#64748b">Exported on ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
  ${entries
    .map(
      e => `<div class="entry">
    <h2>${esc(e.title || 'Untitled')}</h2>
    <div class="meta">${formatDate(e.date)} | Mood: ${esc(e.mood)}${e.tags ? ' | Tags: ' + esc(e.tags) : ''}</div>
    <div class="content">${esc(e.content || '')}</div>
  </div>`,
    )
    .join('')}
</body>
</html>`;'''

content = content.replace(old_tpl, new_tpl)

# 3. Add llms.txt route after robots.txt
old_robots = '''  app.get('/robots.txt', (req, res) => {
    res.type('text/plain');
    res.send(
      `User-agent: *\\nAllow: /\\nSitemap: ${req.protocol}://${req.get('host')}/sitemap.xml\\n`,
    );
  });

  app.listen(PORT, () => {'''

new_robots = '''  app.get('/robots.txt', (req, res) => {
    res.type('text/plain');
    res.send(
      `User-agent: *\\nAllow: /\\nSitemap: ${req.protocol}://${req.get('host')}/sitemap.xml\\n`,
    );
  });

  app.get('/llms.txt', (req, res) => {
    res.type('text/plain');
    const base = `${req.protocol}://${req.get('host')}`;
    res.send(`# Reflect Journal
Reflect is a personal online journal with mood tracking, rich text editing, calendar view, and blog.
- Home: ${base}/
- Blog: ${base}/#blog
- Privacy: ${base}/#privacy-policy
- About: ${base}/#about
- Contact: ${base}/#contact
`);
  });

  app.listen(PORT, () => {'''

content = content.replace(old_robots, new_robots)

with open('server.js', 'w', encoding='utf-8') as f:
    f.write(content)

print('Part 1 done')
