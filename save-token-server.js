import http from 'http';
import fs from 'fs';

http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/save-token') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      fs.writeFileSync('/data/data/com.termux/files/home/lu-connect-admin-/token.txt', body);
      res.end('ok');
    });
  } else {
    res.end('not found');
  }
}).listen(5175, () => console.log('Token server running on port 5175'));
