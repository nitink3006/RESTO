const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      results = results.concat(walk(file));
    } else if (file.endsWith('.jsx')) {
      results.push(file);
    }
  });
  return results;
}

const files = walk('src');
let count = 0;
files.forEach(file => {
  const content = fs.readFileSync(file, 'utf8');
  let newContent = content.replace(/<div className="animate-spin" style={{ width: 40, height: 40, border: '3px solid var\(--glass-border\)', borderTop: '3px solid var\(--accent\)', borderRadius: '50%' }} \/>/g, '<div className="resto-loader"></div>');
  newContent = newContent.replace(/<div className="animate-spin" style={{ width: 36, height: 36, border: '3px solid var\(--glass-border\)', borderTop: '3px solid var\(--accent\)', borderRadius: '50%' }} \/>/g, '<div className="resto-loader"></div>');
  newContent = newContent.replace(/<div className="animate-spin" style={{ width: 36, height: 36, border: '3px solid #ddd', borderTop: '3px solid #ff6b35', borderRadius: '50%' }} \/>/g, '<div className="resto-loader"></div>');
  newContent = newContent.replace(/<span className="animate-spin" style={{ width: 20, height: 20, border: '2px solid rgba\(255,255,255,0.3\)', borderTop: '2px solid #fff', borderRadius: '50%', display: 'inline-block' }} \/>/g, '<span className="resto-loader-sm"></span>');
  
  if (content !== newContent) {
    fs.writeFileSync(file, newContent, 'utf8');
    count++;
  }
});
console.log('Replaced in ' + count + ' files.');
