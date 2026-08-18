with open('js/app.js', 'r', encoding='utf-8') as f:
    content = f.read()

old = '  document.getElementById("viewContent").innerHTML = contentHtml;'

new = '  document.getElementById("viewContent").innerHTML = sanitizeHtml(contentHtml);'

content = content.replace(old, new)

with open('js/app.js', 'w', encoding='utf-8') as f:
    f.write(content)

print('Applied sanitizeHtml in viewEntry')
