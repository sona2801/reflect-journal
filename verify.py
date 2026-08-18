with open('server.js', 'r', encoding='utf-8') as f:
    content = f.read()

start = content.find('const posts = [', content.find('seedBlogPosts'))
end = content.find('];', start)
posts_section = content[start:end]
count = posts_section.count('title:')
print('Blog posts count:', count)
print('Has pages table:', 'CREATE TABLE IF NOT EXISTS pages' in content)
print('Has /api/pages route:', '/api/pages/:slug' in content)
print('Has seedPages:', 'async function seedPages()' in content)
print('Has llms.txt:', '/llms.txt' in content)
