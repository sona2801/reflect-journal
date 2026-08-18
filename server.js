const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bodyParser = require('body-parser');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Security headers
app.use(helmet());

// Rate limiter - 100 requests per 15 minutes
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many requests, please try again later.' },
});
app.use(limiter);

app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname)));

const dbPath = path.join(__dirname, 'journal.db');
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

const db = new sqlite3.Database(dbPath, err => {
  if (err) {
    console.error('Database connection error:', err);
    process.exit(1);
  }
  console.log('Connected to SQLite database');
});

const run = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });

const all = (sql, params = []) =>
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

function simpleMarkdownToHtml(md) {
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

function initializeDatabase() {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run(
        `ALTER TABLE entries ADD COLUMN journal_id INTEGER NOT NULL DEFAULT 1`,
        () => {},
      );
      db.run(
        `ALTER TABLE entries ADD COLUMN format TEXT DEFAULT 'html'`,
        () => {},
      );
      db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS journals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        name TEXT NOT NULL DEFAULT 'My Journal',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        journal_id INTEGER NOT NULL DEFAULT 1,
        title TEXT NOT NULL,
        content TEXT,
        mood TEXT NOT NULL DEFAULT 'reflective',
        tags TEXT DEFAULT '',
        photos TEXT DEFAULT '',
        date DATETIME DEFAULT CURRENT_TIMESTAMP,
        created DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (journal_id) REFERENCES journals(id)
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS session_tokens (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        expires DATETIME DEFAULT (datetime('now', '+24 hours')),
        FOREIGN KEY (user_id) REFERENCES users(id)
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS prompts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        text TEXT NOT NULL,
        category TEXT NOT NULL
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS blog_posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        slug TEXT UNIQUE NOT NULL,
        excerpt TEXT,
        content TEXT,
        published_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS pages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS templates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        title TEXT,
        content TEXT,
        tags TEXT DEFAULT '',
        mood TEXT DEFAULT 'reflective'
      )`);
    });
    resolve();
  });
}

function generateToken(userId) {
  return `token_${userId}_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

function requireAuth(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Unauthorized' });

  all(
    'SELECT * FROM session_tokens WHERE token = ? AND expires > datetime("now")',
    [token],
  )
    .then(sessions => {
      if (sessions.length === 0)
        return res.status(401).json({ error: 'Invalid or expired token' });
      req.userId = sessions[0].user_id;
      next();
    })
    .catch(err => res.status(500).json({ error: 'Auth check failed' }));
}

async function seedPrompts() {
  const count = await all('SELECT COUNT(*) as c FROM prompts');
  if (count[0].c > 0) return;

  const prompts = [
    {
      text: 'What are three things you are grateful for today?',
      category: 'gratitude',
    },
    {
      text: 'Describe a moment that made you smile recently.',
      category: 'reflection',
    },
    { text: 'What would you do if you were not afraid?', category: 'goals' },
    {
      text: 'Write about a challenge that helped you grow.',
      category: 'reflection',
    },
    {
      text: 'List five small things that brought you joy this week.',
      category: 'gratitude',
    },
    { text: 'What does success mean to you right now?', category: 'goals' },
    { text: 'Describe your ideal morning routine.', category: 'mindfulness' },
    { text: 'What are you avoiding, and why?', category: 'reflection' },
    { text: 'Write a letter to your future self.', category: 'goals' },
    { text: 'What boundaries do you need to set?', category: 'mindfulness' },
    {
      text: 'Describe a creative project you want to start.',
      category: 'creativity',
    },
    {
      text: 'What habit would you like to build this month?',
      category: 'goals',
    },
    {
      text: 'Write about a place where you feel at peace.',
      category: 'mindfulness',
    },
    {
      text: 'What is one thing you can let go of today?',
      category: 'mindfulness',
    },
    {
      text: 'Describe your perfect day from start to finish.',
      category: 'creativity',
    },
    {
      text: 'What are you proud of accomplishing recently?',
      category: 'reflection',
    },
    {
      text: 'Write about someone who has positively influenced your life.',
      category: 'gratitude',
    },
    {
      text: 'If you could learn any new skill, what would it be?',
      category: 'goals',
    },
    {
      text: 'What story are you telling yourself that may not be true?',
      category: 'reflection',
    },
    {
      text: 'Describe a color, sound, or scent that calms you.',
      category: 'mindfulness',
    },
    {
      text: 'Write a short story opening with the line: The door opened.',
      category: 'creativity',
    },
    {
      text: 'What would you do differently if you had more energy today?',
      category: 'goals',
    },
  ];

  const stmt = db.prepare('INSERT INTO prompts (text, category) VALUES (?, ?)');
  prompts.forEach(p => stmt.run(p.text, p.category));
  stmt.finalize();
}

async function seedBlogPosts() {
  const count = await all('SELECT COUNT(*) as c FROM blog_posts');
  if (count[0].c > 0) return;

  const posts = [
    {
      title: 'Why Journaling Changes Your Brain',
      slug: 'why-journaling-changes-your-brain',
      excerpt:
        'Studies show that expressive writing improves memory, reduces stress, and strengthens emotional regulation.',
      content:
        '<p>Journaling is more than a habit—it is a cognitive exercise. Research from psychology journals shows that expressive writing can improve working memory, reduce intrusive thoughts, and support emotional regulation.</p><p>When you write about your experiences, you create a narrative structure that helps your brain process emotions. Over time, this practice rewires neural pathways associated with stress and self-awareness.</p>',
    },
    {
      title: '5 Morning Rituals for a Mindful Day',
      slug: '5-morning-rituals-for-a-mindful-day',
      excerpt:
        'Start your day with intention using these simple, science-backed morning practices.',
      content:
        '<p>The way you start your morning often sets the tone for the entire day. Here are five rituals that can help you begin with clarity and calm.</p><p>First, try a two-minute breathing exercise before reaching for your phone. Second, write down one intention for the day. Third, drink a glass of water. Fourth, stretch for five minutes. Finally, end with a moment of gratitude before moving into your schedule.</p>',
    },
    {
      title: 'How to Build a Lasting Journal Habit',
      slug: 'how-to-build-a-lasting-journal-habit',
      excerpt:
        'Consistency beats intensity. Learn how to make journaling a sustainable part of your routine.',
      content:
        '<p>The biggest mistake people make with journaling is trying to write long entries every day. Instead, focus on consistency over length.</p><p>Start with just five minutes a day. Keep your journal visible on your desk or nightstand. Pair journaling with an existing habit, like morning coffee or bedtime reading. Over time, the habit will become automatic and naturally grow in depth.</p>',
    },
    {
      title: 'The Best Journaling Prompts for Anxiety and Stress',
      slug: 'the-best-journaling-prompts-for-anxiety-and-stress',
      excerpt:
        'Use these guided prompts to calm your mind and process difficult emotions through writing.',
      content:
        '<p>Anxiety often thrives on unexamined thoughts. Journaling prompts act as gentle guides that help you unpack what is really bothering you.</p><p>Try prompts like: What am I afraid of right now? What evidence do I have that this fear is real? What would I tell a friend who felt this way? These questions shift your perspective and create space between you and your anxiety.</p>',
    },
    {
      title: 'How to Start a Gratitude Journal That Actually Works',
      slug: 'how-to-start-a-gratitude-journal-that-actually-works',
      excerpt:
        'A gratitude journal is simple in concept but powerful in practice—here is how to make it stick.',
      content:
        '<p>The key to a gratitude journal that works is specificity. Instead of writing "I am grateful for my family," try "I am grateful for the way my sister made me laugh today."</p><p>Set a consistent time each day—morning or evening works best. Keep it brief: three items is enough. The goal is not to write a novel but to train your brain to notice the good.</p>',
    },
    {
      title: 'Digital Journaling vs Paper Which Is Right for You',
      slug: 'digital-journaling-vs-paper-which-is-right-for-you',
      excerpt:
        'Compare the benefits of handwriting with the convenience of apps to find your ideal journaling medium.',
      content:
        '<p>Paper journaling engages the brain differently. Studies show that handwriting improves memory retention and slows you down enough to think more deeply.</p><p>Digital journaling offers searchability, backup, and accessibility across devices. The best choice depends on your goals: use paper for reflection and memory, and digital for tracking, organization, and quick capture.</p>',
    },
    {
      title: '10 Journaling Benefits Backed by Psychology Research',
      slug: '10-journaling-benefits-backed-by-psychology-research',
      excerpt:
        'From improved immune function to better decision making, science confirms the wide-reaching benefits of journaling.',
      content:
        '<p>Research from Harvard, Cambridge, and other institutions has documented real benefits from regular journaling. These include reduced stress and anxiety, improved immune function, better sleep quality, enhanced problem-solving skills, and stronger emotional intelligence.</p><p>Other documented benefits include increased self-awareness, improved communication skills, greater resilience, better goal achievement, and deeper empathy. You do not need to write perfectly to gain these benefits—consistency matters more than skill.</p>',
    },
    {
      title: 'How to Journal When You Feel Like There Is Nothing to Write',
      slug: 'how-to-journal-when-you-feel-like-there-is-nothing-to-write',
      excerpt:
        'Writer block happens to everyone. Here are strategies to keep your journal flowing even on blank-page days.',
      content:
        '<p>Every journaler hits days where the page feels empty. Instead of forcing it, try changing the format. Make a list, draw a quick sketch, or write a letter to yourself.</p><p>Use sentence stems like: Right now I feel... Today I noticed... If I had more energy I would... You can also journal about the blankness itself: "I do not know what to write today, and that feels..."</p>',
    },
    {
      title: '5 Journaling Templates for Better Mental Clarity',
      slug: '5-journaling-templates-for-better-mental-clarity',
      excerpt:
        'Structured templates can transform scattered thoughts into clear insights. Try these five formats.',
      content:
        '<p>The brain dump template is the simplest: write everything on your mind for ten minutes without editing. The pros and cons list helps with decisions. The future letter writes to yourself one year from now.</p><p>Try the three-column template for difficult emotions: What happened? What does it mean? What do I need? Or the daily highlight reel: three good things, one challenge, and one lesson learned.</p>',
    },
    {
      title: 'The Ultimate Guide to Mood Tracking and Journaling',
      slug: 'the-ultimate-guide-to-mood-tracking-and-journaling',
      excerpt:
        'Combine mood tracking with journaling to understand patterns, triggers, and progress over time.',
      content:
        '<p>Mood tracking adds a quantitative layer to your journaling practice. By rating your mood each day, you begin to see patterns that pure reflection might miss.</p><p>Start simple: rate your mood from 1 to 5 and add one sentence about why. Over weeks and months, trends emerge. You may notice that your mood dips after certain meetings, rises after exercise, or improves on days when you sleep eight hours.</p>',
    },
  ];

  const stmt = db.prepare(
    'INSERT INTO blog_posts (title, slug, excerpt, content) VALUES (?, ?, ?, ?)',
  );
  posts.forEach(p => stmt.run(p.title, p.slug, p.excerpt, p.content));
  stmt.finalize();
}

async function seedPages() {
  const count = await all('SELECT COUNT(*) as c FROM pages');
  if (count[0].c > 0) return;

  const pages = [
    {
      slug: 'privacy-policy',
      title: 'Privacy Policy',
      content: '<h2>Privacy Policy</h2><p>Your privacy is important to us. This Privacy Policy explains how Reflect handles your personal data.</p><h3>Data We Collect</h3><p>We collect only the data you provide: journal entries, mood ratings, tags, and account information. This data is stored securely and used solely to provide the Reflect service.</p><h3>How We Use Data</h3><p>Your journal entries are private by default. We do not share, sell, or disclose your personal data to third parties. Data may be processed to improve app performance and security.</p><h3>Data Security</h3><p>We implement industry-standard security measures including encryption in transit and secure authentication. You are responsible for keeping your account credentials safe.</p><h3>Your Rights</h3><p>You may export or delete your data at any time through the app settings. For questions, contact us through the Contact page.</p>',
    },
    {
      slug: 'about',
      title: 'About Reflect',
      content: '<h2>About Reflect</h2><p>Reflect is a personal online journal designed to help you build a meaningful reflection practice. Our mission is to make journaling accessible, beautiful, and effective for everyone.</p><h3>Our Story</h3><p>Reflect was built by people who believe that small daily reflections lead to big life changes. We combined modern web technology with evidence-based journaling practices to create an app that feels warm, private, and motivating.</p><h3>Features</h3><p>Reflect offers rich text journaling, mood tracking, calendar views, smart search, tags, journaling prompts, export options, and a growing library of blog content to inspire your practice.</p><h3>Contact</h3><p>We would love to hear from you. Reach out through the Contact page or find us on social media.</p>',
    },
    {
      slug: 'contact',
      title: 'Contact',
      content: '<h2>Contact Us</h2><p>Have a question, suggestion, or feedback? We would love to hear from you.</p><h3>Get in Touch</h3><p>Email: hello@reflect-journal.app<br>Twitter: @reflectjournal<br>Support: support@reflect-journal.app</p><h3>Feedback</h3><p>Your feedback helps us improve Reflect. Tell us what you love, what is missing, and what you would like to see next.</p><h3>Report an Issue</h3><p>Found a bug or experiencing a problem? Please describe it in detail and include any relevant screenshots if possible.</p>',
    },
  ];

  const stmt = db.prepare(
    'INSERT INTO pages (slug, title, content) VALUES (?, ?, ?)',
  );
  pages.forEach(p => stmt.run(p.slug, p.title, p.content));
  stmt.finalize();
}

async function seedTemplates() {
  const count = await all('SELECT COUNT(*) as c FROM templates');
  if (count[0].c > 0) return;

  const templates = [
    {
      name: 'Daily Reflection',
      category: 'reflection',
      title: 'Daily Reflection',
      content: 'What were the highlights of today?\n\nWhat challenged me?\n\nWhat did I learn?',
      tags: '',
      mood: 'reflective',
    },
    {
      name: 'Gratitude List',
      category: 'gratitude',
      title: 'Gratitude List',
      content: 'Three things I am grateful for today:\n\n1. \n2. \n3. ',
      tags: '',
      mood: 'grateful',
    },
    {
      name: 'Morning Pages',
      category: 'creativity',
      title: 'Morning Pages',
      content: 'What is on my mind this morning?\n\nWhat do I want to create today?',
      tags: '',
      mood: 'reflective',
    },
    {
      name: 'Goal Setting',
      category: 'goals',
      title: 'Goal Setting',
      content: 'My main goal for this week:\n\nAction steps:\n1. \n2. \n3. \n\nPotential obstacles:',
      tags: '',
      mood: 'motivated',
    },
    {
      name: 'Anxiety Check-In',
      category: 'mindfulness',
      title: 'Anxiety Check-In',
      content: 'What am I feeling right now?\n\nRate intensity 1-10:\n\nWhat triggered this feeling?\n\nWhat can I control?',
      tags: '',
      mood: 'reflective',
    },
    {
      name: 'Weekly Review',
      category: 'reflection',
      title: 'Weekly Review',
      content: 'What went well this week?\n\nWhat could be improved?\n\nKey lessons learned:',
      tags: '',
      mood: 'reflective',
    },
    {
      name: 'Dream Journal',
      category: 'creativity',
      title: 'Dream Journal',
      content: 'What did I dream about?\n\nKey images or emotions:\n\nWhat might this mean?',
      tags: '',
      mood: 'reflective',
    },
    {
      name: 'CBT Thought Record',
      category: 'mindfulness',
      title: 'CBT Thought Record',
      content: 'Situation:\n\nAutomatic thought:\n\nEmotions:\n\nAlternative thought:',
      tags: '',
      mood: 'reflective',
    },
  ];

  const stmt = db.prepare(
    'INSERT INTO templates (name, category, title, content, tags, mood) VALUES (?, ?, ?, ?, ?, ?)',
  );
  templates.forEach(t => stmt.run(t.name, t.category, t.title, t.content, t.tags, t.mood));
  stmt.finalize();
}

initializeDatabase().then(async () => {
  await seedPrompts();
  await seedBlogPosts();
  await seedPages();
  await seedTemplates();

  app.post('/api/auth/register', async (req, res) => {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'All fields required' });
    }
    if (password.length < 6) {
      return res
        .status(400)
        .json({ error: 'Password must be at least 6 characters' });
    }

    try {
      const existing = await all('SELECT id FROM users WHERE email = ?', [
        email,
      ]);
      if (existing.length > 0) {
        return res.status(409).json({ error: 'Email already registered' });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const result = await run(
        'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
        [name, email, passwordHash],
      );
      const userId = result.lastID;

      const token = generateToken(userId);
      await run('INSERT INTO session_tokens (token, user_id) VALUES (?, ?)', [
        token,
        userId,
      ]);

      await run('INSERT INTO journals (user_id, name) VALUES (?, ?)', [
        userId,
        'My Journal',
      ]);

      res
        .status(201)
        .json({ success: true, user: { id: userId, name, email }, token });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Registration failed' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    try {
      const users = await all(
        'SELECT id, name, email, password_hash FROM users WHERE email = ?',
        [email],
      );
      const user = users[0];
      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const valid = await bcrypt.compare(password, user.password_hash);
      if (!valid) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      await run('DELETE FROM session_tokens WHERE user_id = ?', [user.id]);

      const token = generateToken(user.id);
      await run('INSERT INTO session_tokens (token, user_id) VALUES (?, ?)', [
        token,
        user.id,
      ]);

      res.json({
        success: true,
        user: { id: user.id, name: user.name, email: user.email },
        token,
      });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Login failed' });
    }
  });

  app.post('/api/auth/verify', requireAuth, async (req, res) => {
    try {
      const users = await all(
        'SELECT id, name, email FROM users WHERE id = ?',
        [req.userId],
      );
      const user = users[0];
      res.json({ success: true, user });
    } catch (err) {
      res.status(500).json({ error: 'Verification failed' });
    }
  });

  app.post('/api/auth/logout', requireAuth, async (req, res) => {
    const token = req.headers.authorization?.replace('Bearer ', '');
    try {
      await run('DELETE FROM session_tokens WHERE token = ?', [token]);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: 'Logout failed' });
    }
  });

  app.get('/api/entries', requireAuth, async (req, res) => {
    const { journal_id, mood, tag, q } = req.query;
    const journalFilter = journal_id ? parseInt(journal_id) : null;
    const moodFilter = mood || null;
    const tagFilter = tag ? `%${tag}%` : null;
    const searchQuery = q ? `%${q}%` : null;

    let sql = `SELECT id, title, content, mood, tags, photos, date, created, updated, journal_id, format FROM entries WHERE user_id = ?`;
    const params = [req.userId];

    if (journalFilter) {
      sql += ' AND journal_id = ?';
      params.push(journalFilter);
    }
    if (moodFilter) {
      sql += ' AND mood = ?';
      params.push(moodFilter);
    }
    if (tagFilter) {
      sql += ' AND tags LIKE ?';
      params.push(tagFilter);
    }
    if (searchQuery) {
      sql += ' AND (title LIKE ? OR content LIKE ?)';
      params.push(searchQuery, searchQuery);
    }

    sql += ' ORDER BY date DESC';

    try {
      const entries = await all(sql, params);
      res.json({ success: true, entries });
    } catch (err) {
      console.error('Get entries error:', err);
      res.status(500).json({ error: 'Failed to fetch entries' });
    }
  });

  app.post('/api/entries', requireAuth, async (req, res) => {
    const { title, content, mood, tags, photos, journal_id, template_id, format } = req.body;
    let entryTitle = title;
    let entryContent = content;
    let entryMood = mood;
    let entryTags = tags;

    if (template_id && !entryTitle && !entryContent) {
      const template = await all('SELECT * FROM templates WHERE id = ?', [parseInt(template_id)]);
      if (template.length > 0) {
        const t = template[0];
        entryTitle = entryTitle || t.title || '';
        entryContent = entryContent || t.content || '';
        entryMood = entryMood || t.mood || 'reflective';
        entryTags = entryTags || t.tags || '';
      }
    }

    if (!entryTitle) {
      return res.status(400).json({ error: 'Title required' });
    }

    const photoString = photos
      ? Array.isArray(photos)
        ? photos.join('|')
        : String(photos)
      : '';
    const tagsString = entryTags
      ? Array.isArray(entryTags)
        ? entryTags.join(',')
        : String(entryTags)
      : '';
    const journalId = journal_id ? parseInt(journal_id) : 1;

    try {
      const result = await run(
        `INSERT INTO entries (user_id, journal_id, title, content, mood, tags, photos, date, created, updated, format) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'), datetime('now'), ?)`,
        [
          req.userId,
          journalId,
          entryTitle,
          entryContent || '',
          entryMood || 'reflective',
          tagsString,
          photoString,
          format || 'html',
        ],
      );

      res.status(201).json({ success: true, entryId: result.lastID });
    } catch (err) {
      console.error('Create entry error:', err);
      res.status(500).json({ error: 'Failed to create entry' });
    }
  });

  app.put('/api/entries/:id', requireAuth, async (req, res) => {
    const { id } = req.params;
    const { title, content, mood, tags, format } = req.body;

    try {
      const existing = await all(
        'SELECT id FROM entries WHERE id = ? AND user_id = ?',
        [parseInt(id), req.userId],
      );
      if (existing.length === 0) {
        return res.status(404).json({ error: 'Entry not found' });
      }

      const tagsString = tags
        ? Array.isArray(tags)
          ? tags.join(',')
          : String(tags)
        : '';

      await run(
        `UPDATE entries SET title = ?, content = ?, mood = ?, tags = ?, updated = datetime('now'), format = ? WHERE id = ? AND user_id = ?`,
        [title, content, mood, tagsString, parseInt(id), req.userId],
      );

      res.json({ success: true });
    } catch (err) {
      console.error('Update entry error:', err);
      res.status(500).json({ error: 'Failed to update entry' });
    }
  });

  app.delete('/api/entries/:id', requireAuth, async (req, res) => {
    const { id } = req.params;

    try {
      const result = await run(
        'DELETE FROM entries WHERE id = ? AND user_id = ?',
        [parseInt(id), req.userId],
      );
      if (result.changes === 0) {
        return res.status(404).json({ error: 'Entry not found' });
      }
      res.json({ success: true });
    } catch (err) {
      console.error('Delete entry error:', err);
      res.status(500).json({ error: 'Failed to delete entry' });
    }
  });

  app.get('/api/entries/search', requireAuth, async (req, res) => {
    const { query } = req.query;
    if (!query) return res.status(400).json({ error: 'query required' });

    try {
      const entries = await all(
        `SELECT id, title, content, mood, tags, photos, date, created, updated, journal_id, format FROM entries WHERE user_id = ? AND (title LIKE ? OR content LIKE ? OR tags LIKE ?)`,
        [req.userId, `%${query}%`, `%${query}%`, `%${query}%`],
      );
      res.json({ success: true, entries });
    } catch (err) {
      console.error('Search entries error:', err);
      res.status(500).json({ error: 'Failed to search entries' });
    }
  });

  app.get('/api/entries/stats', requireAuth, async (req, res) => {
    try {
      const rows = await all(
        'SELECT COUNT(*) as count FROM entries WHERE user_id = ?',
        [req.userId],
      );
      const entryCount = rows[0].count;

      let streak = 0;
      if (entryCount > 0) {
        const entries = await all(
          `SELECT date FROM entries WHERE user_id = ? ORDER BY date ASC`,
          [req.userId],
        );

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        let consecutiveDays = 0;

        for (let i = 0; i < 30; i++) {
          const checkDate = new Date(today);
          checkDate.setDate(today.getDate() - i);
          const dateStr = checkDate.toISOString().split('T')[0];

          const hasEntry = entries.some(e => e.date.startsWith(dateStr));
          if (hasEntry) consecutiveDays++;
          else break;
        }
        streak = consecutiveDays;
      }

      let moodScore = 0;
      if (entryCount > 0) {
        const moodRows = await all(
          'SELECT mood FROM entries WHERE user_id = ?',
          [req.userId],
        );

        const moodValues = {
          happy: 5,
          grateful: 4,
          motivated: 3,
          reflective: 2,
          sad: 1,
        };
        const totalScore = moodRows.reduce((sum, entry) => {
          return sum + (moodValues[entry.mood] || 2);
        }, 0);
        moodScore = Math.round((totalScore / entryCount) * 10) / 10;
      }

      res.json({ success: true, entryCount, daysStreak: streak, moodScore });
    } catch (err) {
      console.error('Stats error:', err);
      res.status(500).json({ error: 'Failed to fetch stats' });
    }
  });

  app.get('/api/entries/export', requireAuth, async (req, res) => {
    try {
      const entries = await all(
        `SELECT id, title, content, mood, tags, photos, date, created, updated, journal_id, format FROM entries WHERE user_id = ? ORDER BY date DESC`,
        [req.userId],
      );
      res.json({ success: true, entries });
    } catch (err) {
      console.error('Export error:', err);
      res.status(500).json({ error: 'Failed to export entries' });
    }
  });

  app.get('/api/templates', async (req, res) => {
    try {
      const templates = await all('SELECT id, name, category, title, content, tags, mood FROM templates ORDER BY category, name');
      res.json({ success: true, templates });
    } catch (err) {
      console.error('Get templates error:', err);
      res.status(500).json({ error: 'Failed to fetch templates' });
    }
  });

  app.get('/api/prompts/random', requireAuth, async (req, res) => {
    const { category } = req.query;
    try {
      let sql = 'SELECT id, text, category FROM prompts';
      const params = [];
      if (category) {
        sql += ' WHERE category = ?';
        params.push(category);
      }
      sql += ' ORDER BY RANDOM() LIMIT 1';
      const prompts = await all(sql, params);
      if (prompts.length === 0) {
        return res.json({
          success: true,
          prompt: {
            text: 'Write about whatever is on your mind.',
            category: category || 'reflection',
          },
        });
      }
      res.json({ success: true, prompt: prompts[0] });
    } catch (err) {
      console.error('Prompt error:', err);
      res.status(500).json({ error: 'Failed to fetch prompt' });
    }
  });

  app.get('/api/entries/on-this-day', requireAuth, async (req, res) => {
    try {
      const today = new Date();
      const month = today.getMonth() + 1;
      const day = today.getDate();

      const entries = await all(
        `SELECT id, title, content, mood, tags, photos, date, created, updated, journal_id, format FROM entries WHERE user_id = ? AND strftime('%m', date) = ? AND strftime('%d', date) = ? AND date NOT LIKE ? ORDER BY date ASC`,
        [
          req.userId,
          String(month).padStart(2, '0'),
          String(day).padStart(2, '0'),
          `${today.getFullYear()}%`,
        ],
      );

      res.json({ success: true, entries });
    } catch (err) {
      console.error('On this day error:', err);
      res.status(500).json({ error: 'Failed to fetch memories' });
    }
  });

  app.get('/api/journals', requireAuth, async (req, res) => {
    try {
      const journals = await all(
        'SELECT id, name, created_at FROM journals WHERE user_id = ? ORDER BY created_at ASC',
        [req.userId],
      );
      res.json({ success: true, journals });
    } catch (err) {
      console.error('Get journals error:', err);
      res.status(500).json({ error: 'Failed to fetch journals' });
    }
  });

  app.post('/api/journals', requireAuth, async (req, res) => {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Journal name required' });
    }

    try {
      const result = await run(
        'INSERT INTO journals (user_id, name) VALUES (?, ?)',
        [req.userId, name.trim()],
      );
      const journals = await all(
        'SELECT id, name, created_at FROM journals WHERE id = ?',
        [result.lastID],
      );
      res.status(201).json({ success: true, journal: journals[0] });
    } catch (err) {
      console.error('Create journal error:', err);
      res.status(500).json({ error: 'Failed to create journal' });
    }
  });

  app.put('/api/journals/:id', requireAuth, async (req, res) => {
    const { id } = req.params;
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Journal name required' });
    }

    try {
      const existing = await all(
        'SELECT id FROM journals WHERE id = ? AND user_id = ?',
        [parseInt(id), req.userId],
      );
      if (existing.length === 0) {
        return res.status(404).json({ error: 'Journal not found' });
      }

      await run('UPDATE journals SET name = ? WHERE id = ? AND user_id = ?', [
        name.trim(),
        parseInt(id),
        req.userId,
      ]);
      const journals = await all(
        'SELECT id, name, created_at FROM journals WHERE id = ?',
        [parseInt(id)],
      );
      res.json({ success: true, journal: journals[0] });
    } catch (err) {
      console.error('Update journal error:', err);
      res.status(500).json({ error: 'Failed to update journal' });
    }
  });

  app.delete('/api/journals/:id', requireAuth, async (req, res) => {
    const { id } = req.params;

    try {
      const existing = await all(
        'SELECT id FROM journals WHERE id = ? AND user_id = ?',
        [parseInt(id), req.userId],
      );
      if (existing.length === 0) {
        return res.status(404).json({ error: 'Journal not found' });
      }

      const journalCount = await all(
        'SELECT COUNT(*) as c FROM journals WHERE user_id = ?',
        [req.userId],
      );
      if (journalCount[0].c <= 1) {
        return res
          .status(400)
          .json({ error: 'Cannot delete your only journal' });
      }

      await run('DELETE FROM entries WHERE journal_id = ? AND user_id = ?', [
        parseInt(id),
        req.userId,
      ]);
      await run('DELETE FROM journals WHERE id = ? AND user_id = ?', [
        parseInt(id),
        req.userId,
      ]);

      res.json({ success: true });
    } catch (err) {
      console.error('Delete journal error:', err);
      res.status(500).json({ error: 'Failed to delete journal' });
    }
  });

  app.get('/api/entries/export/pdf', requireAuth, async (req, res) => {
    try {
      const entries = await all(
        `SELECT id, title, content, mood, tags, photos, date, created, updated, journal_id, format FROM entries WHERE user_id = ? ORDER BY date DESC`,
        [req.userId],
      );

      const html = `<!DOCTYPE html>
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
    <div class="content">${e.format === 'markdown' ? simpleMarkdownToHtml(e.content || '') : esc(e.content || '')}</div>
  </div>`,
    )
    .join('')}
</body>
</html>`;

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename=journal-export.html',
      );
      res.send(html);
    } catch (err) {
      console.error('PDF export error:', err);
      res.status(500).json({ error: 'Failed to export PDF' });
    }
  });

  app.get('/api/blog/posts', async (req, res) => {
    try {
      const posts = await all(
        'SELECT id, title, slug, excerpt, content, published_at FROM blog_posts ORDER BY published_at DESC',
      );
      res.json({ success: true, posts });
    } catch (err) {
      console.error('Blog error:', err);
      res.status(500).json({ error: 'Failed to fetch blog posts' });
    }
  });

  app.get('/api/pages/:slug', async (req, res) => {
    try {
      const page = await all(
        'SELECT id, slug, title, content FROM pages WHERE slug = ?',
        [req.params.slug],
      );
      if (page.length === 0) {
        return res.status(404).json({ error: 'Page not found' });
      }
      res.json({ success: true, page: page[0] });
    } catch (err) {
      console.error('Page error:', err);
      res.status(500).json({ error: 'Failed to fetch page' });
    }
  });

  app.get('/sitemap.xml', async (req, res) => {
    try {
      const base = `${req.protocol}://${req.get('host')}`;
      const urls = [
        {
          loc: base + '/',
          lastmod: new Date().toISOString().split('T')[0],
          changefreq: 'daily',
          priority: '1.0',
        },
        {
          loc: base + '/#home',
          lastmod: new Date().toISOString().split('T')[0],
          changefreq: 'daily',
          priority: '0.9',
        },
        {
          loc: base + '/#entries',
          lastmod: new Date().toISOString().split('T')[0],
          changefreq: 'daily',
          priority: '0.8',
        },
        {
          loc: base + '/#calendar',
          lastmod: new Date().toISOString().split('T')[0],
          changefreq: 'weekly',
          priority: '0.7',
        },
        {
          loc: base + '/#blog',
          lastmod: new Date().toISOString().split('T')[0],
          changefreq: 'weekly',
          priority: '0.8',
        },
        {
          loc: base + '/#privacy-policy',
          lastmod: new Date().toISOString().split('T')[0],
          changefreq: 'monthly',
          priority: '0.3',
        },
        {
          loc: base + '/#about',
          lastmod: new Date().toISOString().split('T')[0],
          changefreq: 'monthly',
          priority: '0.3',
        },
        {
          loc: base + '/#contact',
          lastmod: new Date().toISOString().split('T')[0],
          changefreq: 'monthly',
          priority: '0.3',
        },
      ];
      const posts = await all('SELECT slug, published_at FROM blog_posts');
      posts.forEach(p => {
        urls.push({
          loc: base + '/#blog/' + p.slug,
          lastmod: p.published_at ? new Date(p.published_at).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
          changefreq: 'monthly',
          priority: '0.6',
        });
      });
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`).join('\n')}\n</urlset>`;
      res.setHeader('Content-Type', 'application/xml');
      res.send(xml);
    } catch (err) {
      res.status(500).send('<?xml version="1.0" encoding="UTF-8"?><urlset/>');
    }
  });

  app.get('/robots.txt', (req, res) => {
    res.type('text/plain');
    res.send(
      `User-agent: *\nAllow: /\nSitemap: ${req.protocol}://${req.get('host')}/sitemap.xml\n`,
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

  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log('Online Journal Backend with SQLite Database');
  });
});


