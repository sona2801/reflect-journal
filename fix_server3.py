with open('server.js', 'r', encoding='utf-8') as f:
    content = f.read()

# 6. Expand seedBlogPosts from 3 to 10 posts, add seedPages, and update init chain
old_seed = '''async function seedBlogPosts() {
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
  ];

  const stmt = db.prepare(
    'INSERT INTO blog_posts (title, slug, excerpt, content) VALUES (?, ?, ?, ?)',
  );
  posts.forEach(p => stmt.run(p.title, p.slug, p.excerpt, p.content));
  stmt.finalize();
}

initializeDatabase().then(async () => {
  await seedPrompts();
  await seedBlogPosts();'''

new_seed = '''async function seedBlogPosts() {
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

initializeDatabase().then(async () => {
  await seedPrompts();
  await seedBlogPosts();
  await seedPages();'''

content = content.replace(old_seed, new_seed)

# 7. Add /api/pages/:slug route after blog posts route
old_blog = '''  app.get('/api/blog/posts', async (req, res) => {
    try {
      const posts = await all(
        'SELECT id, title, slug, excerpt, content, published_at FROM blog_posts ORDER BY published_at DESC',
      );
      res.json({ success: true, posts });
    } catch (err) {
      console.error('Blog error:', err);
      res.status(500).json({ error: 'Failed to fetch blog posts' });
    }
  });'''

new_blog = '''  app.get('/api/blog/posts', async (req, res) => {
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
  });'''

content = content.replace(old_blog, new_blog)

with open('server.js', 'w', encoding='utf-8') as f:
    f.write(content)

print('Part 3 done')
