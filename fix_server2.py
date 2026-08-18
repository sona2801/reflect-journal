import re

with open('server.js', 'r', encoding='utf-8') as f:
    content = f.read()

# 4. Update sitemap.xml to include blog posts and static pages
old_sitemap = '''  app.get('/sitemap.xml', async (req, res) => {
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
      ];
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\\n${urls.map(u => `  <url>\\n    <loc>${u.loc}</loc>\\n    <lastmod>${u.lastmod}</lastmod>\\n    <changefreq>${u.changefreq}</changefreq>\\n    <priority>${u.priority}</priority>\\n  </url>`).join('\\n')}\\n</urlset>`;
      res.setHeader('Content-Type', 'application/xml');
      res.send(xml);
    } catch (err) {
      res.status(500).send('<?xml version="1.0" encoding="UTF-8"?><urlset/>');
    }
  });'''

new_sitemap = '''  app.get('/sitemap.xml', async (req, res) => {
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
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\\n${urls.map(u => `  <url>\\n    <loc>${u.loc}</loc>\\n    <lastmod>${u.lastmod}</lastmod>\\n    <changefreq>${u.changefreq}</changefreq>\\n    <priority>${u.priority}</priority>\\n  </url>`).join('\\n')}\\n</urlset>`;
      res.setHeader('Content-Type', 'application/xml');
      res.send(xml);
    } catch (err) {
      res.status(500).send('<?xml version="1.0" encoding="UTF-8"?><urlset/>');
    }
  });'''

content = content.replace(old_sitemap, new_sitemap)

# 5. Add pages table to initializeDatabase
old_pages_table = '''      db.run(`CREATE TABLE IF NOT EXISTS blog_posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        slug TEXT UNIQUE NOT NULL,
        excerpt TEXT,
        content TEXT,
        published_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);
    });
    resolve();
  });
}'''

new_pages_table = '''      db.run(`CREATE TABLE IF NOT EXISTS blog_posts (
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
    });
    resolve();
  });
}'''

content = content.replace(old_pages_table, new_pages_table)

with open('server.js', 'w', encoding='utf-8') as f:
    f.write(content)

print('Part 2 done')
