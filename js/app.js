/* ============================================
   REFLECT - Personal Online Journal
   Complete Self-Contained Vanilla JS Application
   ============================================ */

let currentUser = null;
let entries = [];
let journals = [];
let templates = [];
let currentJournalId = 1;
let currentMood = 'reflective';
let editingEntryId = null;
let apiToken = localStorage.getItem('reflect_token') || null;
let moodChart = null;
let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth();
let currentPrompt = null;
let currentFormat = 'html';

const loginScreen = document.getElementById('loginScreen');
const signupScreen = document.getElementById('signupScreen');
const mainApp = document.querySelector('.main-app');
const sidebar = document.querySelector('.sidebar');

async function api(method, url, body) {
  const options = { method, headers: { 'Content-Type': 'application/json' } };
  if (apiToken) options.headers.Authorization = `Bearer ${apiToken}`;
  if (body) options.body = JSON.stringify(body);
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function esc(text) {
  if (text === null || text === undefined) return '';
  const div = document.createElement('div');
  div.textContent = String(text);
  return div.innerHTML;
}

function parseMarkdown(md) {
  if (!md) return '';
  let html = esc(md);
  html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
  html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
  html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
  html = html.replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2">$1</a>');
  html = html.replace(/^&gt; (.*$)/gim, '<blockquote>$1</blockquote>');
  html = html.replace(/^- (.*$)/gim, '<li>$1</li>');
  html = html.replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');
  html = html.replace(/\n/g, '<br>');
  return html;
}

function normalizeTags(tags) {
  if (!tags) return [];
  if (Array.isArray(tags)) return tags;
  return String(tags)
    .split(',')
    .map(t => t.trim())
    .filter(Boolean);
}

function normalizePhotos(photos) {
  if (!photos) return [];
  if (Array.isArray(photos)) return photos;
  return String(photos).split('|').filter(Boolean);
}

function getMoodEmoji(mood) {
  const emojis = {
    happy: '😊',
    sad: '😢',
    grateful: '🙏',
    motivated: '💪',
    reflective: '🤔',
  };
  return emojis[mood] || '🤔';
}

function getMoodBg(mood) {
  const map = {
    happy: 'rgba(251,191,36,0.15)',
    sad: 'rgba(59,130,246,0.15)',
    grateful: 'rgba(16,185,129,0.15)',
    motivated: 'rgba(248,113,113,0.15)',
    reflective: 'rgba(168,85,247,0.15)',
  };
  return map[mood] || 'rgba(168,85,247,0.15)';
}

function getMoodColor(mood) {
  const map = {
    happy: '#fbbf24',
    sad: '#3b82f6',
    grateful: '#10b981',
    motivated: '#f87171',
    reflective: '#a855f7',
  };
  return map[mood] || '#a855f7';
}

function truncateText(text, len) {
  if (!text) return '';
  return text.length > len ? text.substring(0, len) + '...' : text;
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

function showToast(message, type) {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const icons = {
    success: 'fa-check-circle',
    error: 'fa-exclamation-circle',
    info: 'fa-info-circle',
  };
  toast.innerHTML = `<i class="fas ${icons[type] || icons.info} me-2"></i>${esc(message)}`;
  toast.style.cssText = `position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%) translateY(20px); opacity: 0; background: var(--card-bg); border: 1px solid var(--border-color); padding: 12px 20px; border-radius: 12px; box-shadow: var(--shadow-lg); z-index: 1000; display: flex; align-items: center; gap: 8px; font-size: 14px; color: var(--text-primary); transition: transform 0.3s, opacity 0.3s;`;
  document.body.appendChild(toast);
  requestAnimationFrame(() => {
    toast.style.transform = 'translateX(-50%) translateY(0)';
    toast.style.opacity = '1';
  });
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}
const savedTheme = localStorage.getItem('reflect_theme') || 'light';
if (savedTheme === 'dark') document.body.classList.add('dark-theme');

const themeToggle = document.getElementById('themeToggle');
const moonIcon = document.getElementById('moonIcon');
const sunIcon = document.getElementById('sunIcon');

if (themeToggle) {
  themeToggle.addEventListener('click', () => {
    document.body.classList.toggle('dark-theme');
    const isDark = document.body.classList.contains('dark-theme');
    localStorage.setItem('reflect_theme', isDark ? 'dark' : 'light');
    syncThemeToggle();
    renderMoodChart();
  });
}

function syncThemeToggle() {
  const isDark = document.body.classList.contains('dark-theme');
  const settingsThemeToggle = document.getElementById('settingsThemeToggle');
  if (settingsThemeToggle) {
    settingsThemeToggle.classList.toggle('active', isDark);
  }
  if (moonIcon) moonIcon.style.display = isDark ? 'none' : 'block';
  if (sunIcon) sunIcon.style.display = isDark ? 'block' : 'none';
}

if (savedTheme === 'dark') {
  if (moonIcon) moonIcon.style.display = 'none';
  if (sunIcon) sunIcon.style.display = 'block';
}

const sectionMeta = {
  home: 'homeSection',
  entries: 'entriesSection',
  create: 'createSection',
  calendar: 'calendarSection',
  tags: 'tagsSection',
  settings: 'settingsSection',
  blog: 'blogSection',
  about: 'aboutSection',
  contact: 'contactSection',
  'privacy-policy': 'privacyPolicySection'
};

function updateMeta(title, description) {
  if (title) document.title = title;
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc && description) metaDesc.setAttribute('content', description);
}

function goToSection(sectionId) {
  if (!sectionMeta[sectionId]) sectionId = 'entries';
  Object.values(sectionMeta).forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });
  const target = document.getElementById(sectionMeta[sectionId]);
  if (target) target.style.display = 'block';
  if (sectionId === 'home') {
    renderMoodChart();
    loadHomeData();
    updateMeta('Reflect - Personal Online Journal', 'Your personal space for reflection and memory-keeping. Track moods, write entries, and explore your journal history.');
  }
  if (sectionId === 'calendar') renderCalendar();
  if (sectionId === 'tags') renderTagsCloud();
  if (sectionId === 'about') loadPage('about');
  if (sectionId === 'contact') loadPage('contact');
  if (sectionId === 'privacy-policy') loadPage('privacy-policy');
  document
    .querySelectorAll('.sidebar-nav-link')
    .forEach(l => l.classList.remove('active'));
  const link = document.querySelector(
    `.sidebar-nav-link[data-section="${sectionId}"]`,
  );
  if (link) link.classList.add('active');
  if (sidebar) sidebar.classList.remove('open');
  window.scrollTo({ top: 0 });
}

async function loadPage(slug) {
  const container = document.getElementById(slug + 'Content');
  if (!container) return;
  try {
    const data = await api('GET', '/api/pages/' + slug);
    if (data.page) {
      container.innerHTML = `<div class="page-content"><h2>${esc(data.page.title)}</h2><div>${data.page.content}</div></div>`;
    } else {
      container.innerHTML = '<p class="text-muted">Page not found.</p>';
    }
  } catch (err) {
    container.innerHTML = '<p class="text-muted">Failed to load page.</p>';
  }
}

document.querySelectorAll('.sidebar-nav-link').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    const section = link.dataset.section;
    if (section) goToSection(section);
  });
});
function viewEntry(entry) {
  document.getElementById('entriesSection').style.display = 'none';
  document.getElementById('entryView').style.display = 'block';
  document.getElementById('viewTitle').textContent = entry.title || '';
  const tags = normalizeTags(entry.tags);
  document.getElementById('viewMeta').innerHTML =
    `<span class="entry-date">${formatDate(entry.date)}</span><span class="entry-mood" style="background: ${getMoodBg(entry.mood)}; color: ${getMoodColor(entry.mood)};">${getMoodEmoji(entry.mood)} ${esc(entry.mood)}</span>${tags.length ? `<span class="entry-tags" style="font-size:13px;color:var(--primary-500);">${tags.map(t => '#' + esc(t)).join(' ')}</span>` : ''}`;
  let contentHtml = entry.content || '';
  if (entry.format === 'markdown') {
    contentHtml = parseMarkdown(contentHtml);
  } else if (contentHtml && !contentHtml.includes('<')) {
    contentHtml = contentHtml
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/\n/g, '<br>');
  }
  document.getElementById('viewContent').innerHTML = contentHtml;
  editingEntryId = entry.id;
  window.scrollTo({ top: 0 });
}

function sanitizeHtml(html) {
  if (!html) return '';
  const div = document.createElement('div');
  div.innerHTML = html;
  div.querySelectorAll('script, iframe, object, embed').forEach(el => el.remove());
  div.querySelectorAll('*').forEach(el => {
    [...el.attributes].forEach(attr => {
      if (attr.name.startsWith('on') || attr.value.includes('javascript:')) {
        el.removeAttribute(attr.name);
      }
    });
  });
  return div.innerHTML;
}

function editEntry() {
  if (!editingEntryId) return;
  const entry = entries.find(e => e.id === editingEntryId);
  if (!entry) return;
  goToSection('create');
  document.getElementById('entryFormTitle').textContent = 'Edit Journal Entry';
  document.getElementById('entryTitle').value = entry.title || '';
  document.getElementById('entryTags').value = normalizeTags(entry.tags).join(
    ', ',
  );
  if (entry.format === 'markdown') {
    currentFormat = 'markdown';
    const mdTextarea = document.getElementById('mdTextarea');
    if (mdTextarea) {
      mdTextarea.value = entry.content || '';
      updateMdPreview();
    }
    showMarkdownMode(true);
  } else {
    currentFormat = 'html';
    setEditorContent(entry.content || '');
    showMarkdownMode(false);
  }
  document
    .querySelectorAll('.mood-pill')
    .forEach(p => p.classList.remove('active'));
  const moodBtn = document.querySelector(
    `.mood-pill[data-mood="${entry.mood}"]`,
  );
  if (moodBtn) moodBtn.classList.add('active');
  currentMood = entry.mood;
  document.getElementById('photoPreview').innerHTML = '';
}

function deleteEntry() {
  if (!editingEntryId) return;
  const title = document.getElementById('viewTitle').textContent;
  if (confirm(`Delete entry: "${title}"?`)) {
    const idToDelete = editingEntryId;
    api('DELETE', `/api/entries/${idToDelete}`)
      .then(() => {
        showToast('Entry deleted', 'success');
        editingEntryId = null;
        loadEntries();
        goToSection('entries');
      })
      .catch(err => showToast(err.message, 'error'));
  }
}

const editorEl = document.getElementById('entryContentEditor');
const hiddenContentEl = document.getElementById('entryContent');
const editorToolbar = document.getElementById('editorToolbar');

function syncEditorToHidden() {
  if (hiddenContentEl && editorEl) hiddenContentEl.value = editorEl.innerHTML;
}

function setEditorContent(html) {
  if (editorEl) {
    editorEl.innerHTML = html || '';
    if (html && html.trim()) editorEl.classList.remove('empty');
    else editorEl.classList.add('empty');
  }
  syncEditorToHidden();
}

if (editorEl) {
  const applyPlaceholder = () => {
    if (!editorEl.textContent.trim()) editorEl.classList.add('empty');
    else editorEl.classList.remove('empty');
  };
  editorEl.addEventListener('input', () => {
    syncEditorToHidden();
    applyPlaceholder();
  });
  editorEl.addEventListener('blur', applyPlaceholder);
  applyPlaceholder();
  editorEl.addEventListener('keydown', e => {
    if (e.key === 'Tab') {
      e.preventDefault();
      document.execCommand('insertHTML', false, '&nbsp;&nbsp;&nbsp;&nbsp;');
    }
  });
}

if (editorToolbar && editorEl) {
  editorToolbar.querySelectorAll('button[data-cmd]').forEach(btn => {
    btn.addEventListener('click', () => {
      const cmd = btn.dataset.cmd;
      const value = btn.dataset.value || null;
      editorEl.focus();
      document.execCommand(cmd, false, value);
      syncEditorToHidden();
    });
  });
  const mdToggleBtn = document.getElementById('mdToggle');
  if (mdToggleBtn) {
    mdToggleBtn.addEventListener('click', toggleMarkdownMode);
  }
  const mdTextarea = document.getElementById('mdTextarea');
  if (mdTextarea) {
    mdTextarea.addEventListener('input', updateMdPreview);
  }
}

function setMood(btn) {
  document
    .querySelectorAll('.mood-pill')
    .forEach(p => p.classList.remove('active'));
  btn.classList.add('active');
  currentMood = btn.dataset.mood;
}

document.querySelectorAll('.mood-pill').forEach(p => {
  p.addEventListener('click', () => {
    setMood(p);
  });
});
document.getElementById('newEntryBtn')?.addEventListener('click', () => {
  editingEntryId = null;
  const ft = document.getElementById('entryFormTitle');
  if (ft) ft.textContent = 'New Journal Entry';
  const form = document.getElementById('entryForm');
  if (form) form.reset();
  setEditorContent('');
  const pp = document.getElementById('photoPreview');
  if (pp) pp.innerHTML = '';
  const fi = document.getElementById('fileInfo');
  if (fi) fi.textContent = 'No files selected';
  const ts = document.getElementById('templateSelect');
  if (ts) ts.value = '';
  document
    .querySelectorAll('.mood-pill')
    .forEach(p => p.classList.remove('active'));
  const rm = document.querySelector('.mood-pill[data-mood="reflective"]');
  if (rm) rm.classList.add('active');
  currentMood = 'reflective';
  currentFormat = 'html';
  goToSection('create');
});

document.getElementById('entryPhotos')?.addEventListener('change', e => {
  const files = Array.from(e.target.files);
  const info = document.getElementById('fileInfo');
  const preview = document.getElementById('photoPreview');
  if (info)
    info.textContent = files.length
      ? `${files.length} file(s) selected`
      : 'No files selected';
  if (preview) {
    preview.innerHTML = '';
    files.forEach(file => {
      const url = URL.createObjectURL(file);
      const img = document.createElement('img');
      img.src = url;
      img.alt = 'preview';
      preview.appendChild(img);
    });
  }
});

function debounce(fn, ms) {
  let timer;
  return function(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), ms);
  };
}

const debouncedRenderEntries = debounce(renderEntries, 300);
document
  .getElementById('searchInput')
  ?.addEventListener('input', debouncedRenderEntries);
document
  .getElementById('filterMood')
  ?.addEventListener('change', renderEntries);
document.getElementById('filterTag')?.addEventListener('change', renderEntries);

const exportBtn = document.getElementById('exportBtn');
const exportMenu = document.getElementById('exportMenu');
if (exportBtn && exportMenu) {
  exportBtn.addEventListener('click', e => {
    e.stopPropagation();
    exportMenu.style.display =
      exportMenu.style.display === 'none' ? 'block' : 'none';
  });
  document.addEventListener('click', () => {
    exportMenu.style.display = 'none';
  });
  exportMenu.addEventListener('click', e => {
    e.stopPropagation();
    exportMenu.style.display = 'none';
  });
}

function exportEntries(format) {
  try {
    let blob, filename, mime;
    const dateStr = new Date().toISOString().split('T')[0];
    if (format === 'md') {
      let md = `# Reflect Journal Export\n\n`;
      entries.forEach(e => {
        md += `## ${e.title}\n\n`;
        md += `*${formatDate(e.date)}* | Mood: ${e.mood}\n\n`;
        if (normalizeTags(e.tags).length)
          md += `Tags: ${normalizeTags(e.tags)
            .map(t => '#' + t)
            .join(', ')}\n\n`;
        md += `${e.content || ''}\n\n---\n\n`;
      });
      blob = new Blob([md], { type: 'text/markdown' });
      filename = `reflect-journal-${dateStr}.md`;
      mime = 'text/markdown';
    } else if (format === 'csv') {
      let csv = 'Title,Date,Mood,Tags,Content\n';
      entries.forEach(e => {
        const row = [
          `"${(e.title || '').replace(/"/g, '""')}"`,
          `"${e.date || ''}"`,
          `"${e.mood || ''}"`,
          `"${normalizeTags(e.tags).join(';')}"`,
          `"${(e.content || '').replace(/"/g, '""').replace(/\n/g, ' ')}"`,
        ];
        csv += row.join(',') + '\n';
      });
      blob = new Blob([csv], { type: 'text/csv' });
      filename = `reflect-journal-${dateStr}.csv`;
      mime = 'text/csv';
    } else {
      blob = new Blob([JSON.stringify(entries, null, 2)], {
        type: 'application/json',
      });
      filename = `reflect-journal-${dateStr}.json`;
      mime = 'application/json';
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } catch (err) {
    showToast('Export failed', 'error');
  }
}

function exportPDF() {
  const headers = { 'Authorization': `Bearer ${apiToken}` };
  fetch('/api/entries/export/pdf', { headers })
    .then(res => res.text())
    .then(html => {
      const blob = new Blob([html], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const win = window.open(url, '_blank');
      if (win) {
        win.onload = () => {
          win.print();
        };
      }
    })
    .catch(err => showToast(err.message, 'error'));
}
document.getElementById('loginForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value;
  const password = document.getElementById('loginPassword').value;
  try {
    const data = await api('POST', '/api/auth/login', { email, password });
    apiToken = data.token;
    localStorage.setItem('reflect_token', data.token);
    currentUser = data.user;
    enterApp();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

document.getElementById('signupForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const name = document.getElementById('signupName').value;
  const email = document.getElementById('signupEmail').value;
  const password = document.getElementById('signupPassword').value;
  try {
    const data = await api('POST', '/api/auth/register', {
      name,
      email,
      password,
    });
    apiToken = data.token;
    localStorage.setItem('reflect_token', data.token);
    currentUser = data.user;
    enterApp();
    showToast('Welcome to Reflect!', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

function enterApp() {
  loginScreen.style.display = 'none';
  signupScreen.style.display = 'none';
  mainApp.style.display = 'flex';
  const un = document.getElementById('userName');
  const und = document.getElementById('userNameDisplay');
  if (un) un.textContent = currentUser.name || 'Friend';
  if (und) und.textContent = currentUser.name || 'Friend';
  loadJournals();
  loadEntries();
  loadStats();
  loadHomeData();
  loadTemplates();
  goToSection('home');
}

document.getElementById('logoutBtn')?.addEventListener('click', () => {
  if (confirm('Log out of Reflect?')) {
    api('POST', '/api/auth/logout').catch(() => {});
    apiToken = null;
    localStorage.removeItem('reflect_token');
    currentUser = null;
    entries = [];
    journals = [];
    editingEntryId = null;
    currentJournalId = 1;
    loginScreen.style.display = 'flex';
    signupScreen.style.display = 'none';
    mainApp.style.display = 'none';
  }
});

window.toggleAuthMode = function () {
  const isLoginVisible = loginScreen.style.display !== 'none';
  loginScreen.style.display = isLoginVisible ? 'none' : 'flex';
  signupScreen.style.display = isLoginVisible ? 'flex' : 'none';
};

function loadJournals() {
  api('GET', '/api/journals')
    .then(data => {
      journals = data.journals || [];
      renderJournalSwitcher();
    })
    .catch(() => {});
}

async function loadTemplates() {
  try {
    const data = await api('GET', '/api/templates');
    templates = data.templates || [];
    renderTemplateSelector();
  } catch (err) {
    templates = [];
  }
}

function renderTemplateSelector() {
  const select = document.getElementById('templateSelect');
  if (!select) return;
  const current = select.value;
  const groups = {};
  templates.forEach(t => {
    if (!groups[t.category]) groups[t.category] = [];
    groups[t.category].push(t);
  });
  let html = '<option value="">Blank Entry</option>';
  Object.keys(groups).sort().forEach(cat => {
    html += `<optgroup label="${cat}">`;
    groups[cat].forEach(t => {
      html += `<option value="${t.id}">${t.name}</option>`;
    });
    html += '</optgroup>';
  });
  select.innerHTML = html;
  if (current) select.value = current;
}

function applyTemplate(templateId) {
  const template = templates.find(t => t.id == templateId);
  if (!template) return;
  document.getElementById('entryTitle').value = template.title || '';
  setEditorContent(template.content || '');
  document.querySelectorAll('.mood-pill').forEach(p => p.classList.remove('active'));
  const moodBtn = document.querySelector(`.mood-pill[data-mood="${template.mood}"]`);
  if (moodBtn) moodBtn.classList.add('active');
  currentMood = template.mood || 'reflective';
  document.getElementById('entryTags').value = template.tags || '';
}

function clearTemplate() {
  const select = document.getElementById('templateSelect');
  if (select) select.value = '';
  document.getElementById('entryTitle').value = '';
  setEditorContent('');
  document.querySelectorAll('.mood-pill').forEach(p => p.classList.remove('active'));
  const rm = document.querySelector('.mood-pill[data-mood="reflective"]');
  if (rm) rm.classList.add('active');
  currentMood = 'reflective';
  document.getElementById('entryTags').value = '';
}

function renderJournalSwitcher() {
  const switcher = document.getElementById('journalSwitcher');
  if (!switcher) return;
  switcher.innerHTML =
    '<option value="">All Journals</option>' +
    journals
      .map(
        j =>
          `<option value="${j.id}" ${parseInt(j.id) === currentJournalId ? 'selected' : ''}>${esc(j.name)}</option>`,
      )
      .join('');
}

document.getElementById('journalSwitcher')?.addEventListener('change', e => {
  const val = e.target.value;
  currentJournalId = val ? parseInt(val) : null;
  loadEntries();
});

document.getElementById('createJournalBtn')?.addEventListener('click', () => {
  const name = prompt('Journal name:');
  if (!name || !name.trim()) return;
  api('POST', '/api/journals', { name: name.trim() })
    .then(() => {
      showToast('Journal created', 'success');
      loadJournals();
    })
    .catch(err => showToast(err.message, 'error'));
});

document.getElementById('templateSelect')?.addEventListener('change', e => {
  if (e.target.value) applyTemplate(e.target.value);
});

document.getElementById('clearTemplateBtn')?.addEventListener('click', clearTemplate);
document.getElementById('entryForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const title = document.getElementById('entryTitle').value.trim();
  if (currentFormat === 'markdown') {
    const mdTextarea = document.getElementById('mdTextarea');
    if (mdTextarea && hiddenContentEl) {
      hiddenContentEl.value = mdTextarea.value;
    }
  } else {
    syncEditorToHidden();
  }
  const content = hiddenContentEl ? hiddenContentEl.value : '';
  const tags = document
    .getElementById('entryTags')
    .value.split(',')
    .map(t => t.trim())
    .filter(Boolean);
  if (!title) {
    showToast('Title is required', 'error');
    return;
  }
  if (!content.trim()) {
    showToast('Content is required', 'error');
    return;
  }
  try {
    const templateSelect = document.getElementById('templateSelect');
    const body = {
      title,
      content,
      mood: currentMood,
      tags,
      journal_id: currentJournalId || 1,
      template_id: templateSelect ? templateSelect.value : '',
      format: currentFormat,
    };
    if (editingEntryId) {
      await api('PUT', `/api/entries/${editingEntryId}`, body);
      showToast('Entry updated!', 'success');
      editingEntryId = null;
    } else {
      await api('POST', '/api/entries', body);
      showToast('Entry saved!', 'success');
    }
    e.target.reset();
    setEditorContent('');
    currentFormat = 'html';
    const mdTextarea = document.getElementById('mdTextarea');
    const mdPreview = document.getElementById('mdPreview');
    if (mdTextarea) mdTextarea.value = '';
    if (mdPreview) mdPreview.innerHTML = '';
    showMarkdownMode(false);
    const pp = document.getElementById('photoPreview');
    if (pp) pp.innerHTML = '';
    const fi = document.getElementById('fileInfo');
    if (fi) fi.textContent = 'No files selected';
    const ft = document.getElementById('entryFormTitle');
    if (ft) ft.textContent = 'New Journal Entry';
    document
      .querySelectorAll('.mood-pill')
      .forEach(p => p.classList.remove('active'));
    const rm = document.querySelector('.mood-pill[data-mood="reflective"]');
    if (rm) rm.classList.add('active');
    currentMood = 'reflective';
    currentFormat = 'html';
    await loadEntries();
    await loadStats();
    goToSection('entries');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

function toggleMarkdownMode() {
  currentFormat = currentFormat === 'html' ? 'markdown' : 'html';
  const mdToggleLabel = document.getElementById('mdToggleLabel');
  if (mdToggleLabel) {
    mdToggleLabel.textContent = currentFormat === 'html' ? 'MD' : 'Visual';
  }
  showMarkdownMode(currentFormat === 'markdown');
}

function showMarkdownMode(isMarkdown) {
  const editorEl = document.getElementById('entryContentEditor');
  const mdTextarea = document.getElementById('mdTextarea');
  const mdPreview = document.getElementById('mdPreview');
  if (isMarkdown) {
    if (editorEl) editorEl.style.display = 'none';
    if (mdTextarea) mdTextarea.style.display = 'block';
    if (mdPreview) mdPreview.style.display = 'block';
  } else {
    if (editorEl) editorEl.style.display = 'block';
    if (mdTextarea) mdTextarea.style.display = 'none';
    if (mdPreview) mdPreview.style.display = 'none';
  }
}

function updateMdPreview() {
  const mdTextarea = document.getElementById('mdTextarea');
  const mdPreview = document.getElementById('mdPreview');
  if (mdTextarea && mdPreview) {
    mdPreview.innerHTML = parseMarkdown(mdTextarea.value);
  }
}

function renderCalendar() {
  const grid = document.getElementById('calendarGrid');
  const label = document.getElementById('calendarMonthYear');
  if (!grid || !label) return;
  const monthNames = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  label.textContent = `${monthNames[calMonth]} ${calYear}`;
  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const daysInPrev = new Date(calYear, calMonth, 0).getDate();
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];
  const entryDates = new Set();
  entries.forEach(e => {
    if (e.date) entryDates.add(e.date.split('T')[0]);
  });
  let html = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    .map(d => `<div class="calendar-day-header">${d}</div>`)
    .join('');
  for (let i = firstDay - 1; i >= 0; i--) {
    html += `<div class="calendar-day other-month empty">${daysInPrev - i}</div>`;
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const ds = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isToday = ds === todayStr;
    const hasEntry = entryDates.has(ds);
    const cls = ['calendar-day'];
    if (isToday) cls.push('today');
    if (hasEntry) cls.push('has-entry');
    html += `<div class="${cls.join(' ')}" data-date="${ds}">${d}</div>`;
  }
  const remaining = 42 - (firstDay + daysInMonth);
  for (let i = 1; i <= remaining; i++) {
    html += `<div class="calendar-day other-month empty">${i}</div>`;
  }
  grid.innerHTML = html;
  grid
    .querySelectorAll('.calendar-day:not(.empty):not(.other-month)')
    .forEach(day => {
      day.addEventListener('click', () => {
        const date = day.dataset.date;
        goToSection('entries');
        setTimeout(() => {
          const search = document.getElementById('searchInput');
          if (search) {
            search.value = date;
            renderEntries();
          }
        }, 50);
      });
    });
}

document.getElementById('calPrev')?.addEventListener('click', () => {
  calMonth--;
  if (calMonth < 0) {
    calMonth = 11;
    calYear--;
  }
  renderCalendar();
});
document.getElementById('calNext')?.addEventListener('click', () => {
  calMonth++;
  if (calMonth > 11) {
    calMonth = 0;
    calYear++;
  }
  renderCalendar();
});
document.getElementById('calToday')?.addEventListener('click', () => {
  const today = new Date();
  calYear = today.getFullYear();
  calMonth = today.getMonth();
  renderCalendar();
});
function renderTagsCloud() {
  const cloud = document.getElementById('tagsCloud');
  const empty = document.getElementById('tagsEmpty');
  if (!cloud || !empty) return;
  const allTags = [...new Set(entries.flatMap(e => normalizeTags(e.tags)))];
  if (allTags.length === 0) {
    cloud.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';
  cloud.innerHTML = allTags
    .map(
      t =>
        `<button class="tag-cloud-item" data-tag="${esc(t)}">#${esc(t)}</button>`,
    )
    .join('');
  cloud.querySelectorAll('.tag-cloud-item').forEach(btn => {
    btn.addEventListener('click', () => {
      goToSection('entries');
      setTimeout(() => {
        const tagSelect = document.getElementById('filterTag');
        if (tagSelect) {
          tagSelect.value = btn.dataset.tag;
          renderEntries();
        }
      }, 50);
    });
  });
}

function renderMoodChart() {
  const canvas = document.getElementById('moodChart');
  if (!canvas || typeof Chart === 'undefined') return;
  const moodValues = {
    happy: 5,
    grateful: 4,
    motivated: 3,
    reflective: 2,
    sad: 1,
  };
  const labels = [];
  const values = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const ds = d.toISOString().split('T')[0];
    labels.push(
      d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    );
    const dayEntries = entries.filter(e => e.date && e.date.startsWith(ds));
    if (dayEntries.length > 0) {
      const avg =
        dayEntries.reduce((sum, e) => sum + (moodValues[e.mood] || 2), 0) /
        dayEntries.length;
      values.push(avg);
    } else {
      values.push(null);
    }
  }
  if (moodChart) moodChart.destroy();
  const isDark = document.body.classList.contains('dark-theme');
  const textColor = isDark ? '#94a3b8' : '#64748b';
  const gridColor = isDark ? '#2d2a45' : '#e2e8f0';
  moodChart = new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Mood Score',
          data: values,
          borderColor: 'rgba(108, 99, 255, 0.8)',
          backgroundColor: 'rgba(108, 99, 255, 0.1)',
          fill: true,
          tension: 0.4,
          spanGaps: true,
          pointBackgroundColor: 'rgba(108, 99, 255, 1)',
          pointRadius: 4,
          pointHoverRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: function (ctx) {
              if (ctx.parsed.y === null) return 'No entry';
              const moods = [
                '',
                '😢 Sad',
                '🤔 Reflective',
                '💪 Motivated',
                '🙏 Grateful',
                '😊 Happy',
              ];
              const moodIdx = Math.round(ctx.parsed.y);
              return moods[moodIdx] || 'Mood: ' + ctx.parsed.y;
            },
          },
        },
      },
      scales: {
        y: {
          min: 1,
          max: 5,
          ticks: {
            stepSize: 1,
            color: textColor,
            callback: v => ['', '😢', '🤔', '💪', '🙏', '😊'][v],
          },
          grid: { color: gridColor },
        },
        x: {
          ticks: { color: textColor, maxTicksLimit: 7 },
          grid: { display: false },
        },
      },
    },
  });
}

async function loadEntries() {
  try {
    const params = new URLSearchParams();
    if (currentJournalId) params.set('journal_id', currentJournalId);
    const data = await api('GET', `/api/entries?${params.toString()}`);
    entries = data.entries || [];
    renderEntries();
    renderStats();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function loadStats() {
  try {
    const data = await api('GET', '/api/entries/stats');
    const ec = document.getElementById('entryCount');
    const ds = document.getElementById('daysStreak');
    const ms = document.getElementById('moodScore');
    if (ec) ec.textContent = data.entryCount || 0;
    if (ds) ds.textContent = data.daysStreak || 0;
    if (ms) ms.textContent = data.moodScore || 0;
  } catch (err) {
    /* silently fail */
  }
}
async function loadHomeData() {
  loadPrompt();
  loadOnThisDay();
}

async function loadPrompt() {
  const container = document.getElementById('dailyPromptCard');
  if (!container) return;
  try {
    const data = await api('GET', '/api/prompts/random');
    currentPrompt = data.prompt || null;
    if (currentPrompt) {
      container.innerHTML = `<div class="prompt-card card"><div class="prompt-header"><span class="prompt-badge">${esc(currentPrompt.category)}</span><button class="btn-refresh" id="refreshPrompt" aria-label="New prompt"><i class="fas fa-sync-alt"></i></button></div><p class="prompt-text">${esc(currentPrompt.text)}</p><button class="btn-primary mt-3" id="writePromptBtn">Write about this</button></div>`;
      document
        .getElementById('refreshPrompt')
        ?.addEventListener('click', () => {
          loadPrompt();
        });
      document
        .getElementById('writePromptBtn')
        ?.addEventListener('click', () => {
          document.getElementById('entryTitle').value = truncateText(
            currentPrompt.text,
            50,
          );
          goToSection('create');
        });
    } else {
      container.innerHTML = '';
    }
  } catch (err) {
    container.innerHTML = '';
  }
}

async function loadOnThisDay() {
  const container = document.getElementById('onThisDayCard');
  if (!container) return;
  try {
    const data = await api('GET', '/api/entries/on-this-day');
    const memories = data.entries || [];
    if (memories.length === 0) {
      container.innerHTML = `<div class="memory-card card"><h3><i class="fas fa-history me-2"></i>On This Day</h3><p class="text-muted">No memories from past years yet. Keep journaling and they will appear here!</p></div>`;
      return;
    }
    container.innerHTML = `<div class="memory-card card"><h3><i class="fas fa-history me-2"></i>On This Day</h3><div class="memory-list">${memories.map(m => `<div class="memory-item" data-entry-id="${m.id}"><div class="memory-year">${new Date(m.date).getFullYear()}</div><div class="memory-preview"><div class="memory-title">${esc(m.title || 'Untitled')}</div><div class="memory-meta">${getMoodEmoji(m.mood)} ${esc(m.mood)}</div></div></div>`).join('')}</div></div>`;
    container.querySelectorAll('.memory-item').forEach(item => {
      item.addEventListener('click', () => {
        const id = parseInt(item.dataset.entryId);
        const entry = entries.find(e => e.id === id);
        if (entry) viewEntry(entry);
        else {
          api('GET', '/api/entries').then(d => {
            const found = d.entries.find(e => e.id === id);
            if (found) viewEntry(found);
          });
        }
      });
    });
  } catch (err) {
    container.innerHTML = '';
  }
}

async function loadBlogPosts() {
  const container = document.getElementById('blogPostsList');
  if (!container) return;
  try {
    const data = await api('GET', '/api/blog/posts');
    const posts = data.posts || [];
    if (posts.length === 0) {
      container.innerHTML = '<p class="text-muted">No blog posts yet.</p>';
      return;
    }
    container.innerHTML = posts
      .map(
        post =>
          `<article class="blog-article card" data-slug="${esc(post.slug)}"><h3>${esc(post.title)}</h3><p>${esc(post.excerpt || '')}</p><div class="blog-article-meta">${formatDate(post.published_at)}</div></article>`,
      )
      .join('');
    container.querySelectorAll('.blog-article').forEach(article => {
      article.addEventListener('click', () => {
        const slug = article.dataset.slug;
        api('GET', '/api/blog/posts').then(d => {
          const post = d.posts.find(p => p.slug === slug);
          if (post) {
            const modal = document.getElementById('blogModal');
            const modalBody = document.getElementById('blogModalBody');
            if (modal && modalBody) {
              modalBody.innerHTML = `<h2>${esc(post.title)}</h2><p class="text-muted">${formatDate(post.published_at)}</p><hr style="border-color:var(--border-color);margin:16px 0;"><div>${post.content}</div>`;
              modal.style.display = 'flex';
            }
          }
        });
      });
    });
  } catch (err) {
    container.innerHTML =
      '<p class="text-muted">Failed to load blog posts.</p>';
  }
}

document.getElementById('blogNavLink')?.addEventListener('click', e => {
  e.preventDefault();
  goToSection('blog');
  loadBlogPosts();
});
document.getElementById('closeBlogModal')?.addEventListener('click', () => {
  const modal = document.getElementById('blogModal');
  if (modal) modal.style.display = 'none';
});
function renderEntries() {
  const grid = document.getElementById('entriesList');
  const empty = document.getElementById('emptyState');
  if (!grid || !empty) return;
  const searchQuery =
    document.getElementById('searchInput')?.value?.toLowerCase() || '';
  const moodFilter = document.getElementById('filterMood')?.value || '';
  const tagFilter = document.getElementById('filterTag')?.value || '';
  let filtered = entries;
  if (searchQuery)
    filtered = filtered.filter(
      e =>
        (e.title || '').toLowerCase().includes(searchQuery) ||
        (e.content || '').toLowerCase().includes(searchQuery),
    );
  if (moodFilter) filtered = filtered.filter(e => e.mood === moodFilter);
  if (tagFilter)
    filtered = filtered.filter(e =>
      normalizeTags(e.tags).some(t => t === tagFilter),
    );
  if (filtered.length === 0) {
    grid.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';
  grid.innerHTML = filtered
    .map(
      e =>
        `<div class="entry-card" data-id="${e.id}"><div class="entry-card-header"><div class="entry-card-meta"><span class="entry-card-date">${formatDate(e.date)}</span><span class="entry-card-mood ${e.mood}">${getMoodEmoji(e.mood)} ${esc(e.mood)}</span></div></div><span class="entry-card-title">${esc(e.title || 'Untitled')}</span><div class="entry-card-excerpt">${esc(truncateText(e.content || '', 120))}</div><div class="entry-card-tags">${normalizeTags(
          e.tags,
        )
          .map(t => '#' + esc(t))
          .join(' ')}</div></div>`,
    )
    .join('');
  grid.querySelectorAll('.entry-card').forEach(card => {
    card.addEventListener('click', () => {
      const id = parseInt(card.dataset.id);
      const entry = entries.find(e => e.id === id);
      if (entry) viewEntry(entry);
    });
  });
  const allTags = [...new Set(entries.flatMap(e => normalizeTags(e.tags)))];
  const tagSelect = document.getElementById('filterTag');
  if (tagSelect) {
    const current = tagSelect.value;
    tagSelect.innerHTML =
      '<option value="">All Tags</option>' +
      allTags
        .map(
          t =>
            `<option value="${esc(t)}" ${current === t ? 'selected' : ''}>#${esc(t)}</option>`,
        )
        .join('');
  }
}

function renderStats() {
  const ec = document.getElementById('entryCount');
  const ds = document.getElementById('daysStreak');
  const ms = document.getElementById('moodScore');
  if (ec) ec.textContent = entries.length;
  renderMoodChart();
}
const settingsThemeToggle = document.getElementById('settingsThemeToggle');
if (settingsThemeToggle) {
  settingsThemeToggle.addEventListener('click', () => {
    document.body.classList.toggle('dark-theme');
    const isDark = document.body.classList.contains('dark-theme');
    localStorage.setItem('reflect_theme', isDark ? 'dark' : 'light');
    syncThemeToggle();
    renderMoodChart();
  });
}

document
  .getElementById('exportJson')
  ?.addEventListener('click', () => exportEntries('json'));
document
  .getElementById('exportMd')
  ?.addEventListener('click', () => exportEntries('md'));
document
  .getElementById('exportCsv')
  ?.addEventListener('click', () => exportEntries('csv'));
document
  .getElementById('exportPdf')
  ?.addEventListener('click', () => exportPDF());

document.getElementById('clearDataBtn')?.addEventListener('click', () => {
  if (confirm('Delete ALL entries permanently? This cannot be undone.')) {
    showToast('Clear feature requires admin endpoint - data preserved', 'info');
  }
});

document.getElementById('mobileMenuBtn')?.addEventListener('click', () => {
  sidebar.classList.toggle('open');
});
document.getElementById('sidebarToggle')?.addEventListener('click', () => {
  sidebar.classList.remove('open');
});

if (apiToken) {
  api('POST', '/api/auth/verify')
    .then(data => {
      if (data.success) {
        currentUser = data.user;
        enterApp();
      } else {
        localStorage.removeItem('reflect_token');
        apiToken = null;
      }
    })
    .catch(() => {
      localStorage.removeItem('reflect_token');
      apiToken = null;
    });
}

// ===== Voice to Text =====
const voiceBtn = document.getElementById('voiceBtn');
if (voiceBtn) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    voiceBtn.style.display = 'none';
  } else {
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    let isRecording = false;

    voiceBtn.addEventListener('click', () => {
      if (!isRecording) {
        try {
          recognition.start();
          isRecording = true;
          voiceBtn.classList.add('recording');
          voiceBtn.title = 'Listening...';
        } catch (e) {
          showToast('Voice recognition error: ' + e.message, 'error');
        }
      } else {
        recognition.stop();
        isRecording = false;
        voiceBtn.classList.remove('recording');
        voiceBtn.title = 'Voice to text';
      }
    });

    recognition.addEventListener('result', (event) => {
      const transcript = event.results[0][0].transcript;
      const editorEl = document.getElementById('entryContentEditor');
      const mdTextarea = document.getElementById('mdTextarea');
      if (currentFormat === 'markdown' && mdTextarea) {
        mdTextarea.value += (mdTextarea.value ? '\n' : '') + transcript;
        updateMdPreview();
      } else if (editorEl) {
        editorEl.textContent += (editorEl.textContent ? '\n' : '') + transcript;
        syncEditorToHidden();
      }
      isRecording = false;
      voiceBtn.classList.remove('recording');
      voiceBtn.title = 'Voice to text';
    });

    recognition.addEventListener('error', (event) => {
      showToast('Voice error: ' + event.error, 'error');
      isRecording = false;
      voiceBtn.classList.remove('recording');
      voiceBtn.title = 'Voice to text';
    });

    recognition.addEventListener('end', () => {
      isRecording = false;
      voiceBtn.classList.remove('recording');
      voiceBtn.title = 'Voice to text';
    });
  }
}

// ===== PWA / Offline =====
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

let deferredPrompt = null;
const installBtn = document.getElementById('installBtn');
if (installBtn) {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installBtn.style.display = 'inline-flex';
  });
  installBtn.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') showToast('App installed!', 'success');
    deferredPrompt = null;
    installBtn.style.display = 'none';
  });
}

window.addEventListener('online', () => showToast('Back online', 'success'));
window.addEventListener('offline', () => showToast('You are offline. Changes will sync when you reconnect.', 'info'));

// ===== Offline Indicator =====
const offlineIndicator = document.getElementById('offlineIndicator');
function updateOnlineStatus() {
  if (offlineIndicator) {
    offlineIndicator.classList.toggle('visible', !navigator.onLine);
  }
}
window.addEventListener('online', updateOnlineStatus);
window.addEventListener('offline', updateOnlineStatus);
updateOnlineStatus();