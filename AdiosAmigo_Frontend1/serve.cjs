// Serves the built site in ./dist on http://localhost:8080. No packages needed: node serve.js
const http = require('http'), fs = require('fs'), path = require('path')
const root = path.join(__dirname, 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.ico': 'image/x-icon' }
http.createServer((req, res) => {
  let p = path.normalize(path.join(root, decodeURIComponent(req.url.split('?')[0])))
  if (!p.startsWith(root)) { res.writeHead(403); return res.end() }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html')
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end('Not found') } res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); res.end(d) })
}).listen(8080, () => console.log('AdiosAmigo running at http://localhost:8080  (Ctrl+C to stop)'))
