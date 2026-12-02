import fs from 'fs';

let css = fs.readFileSync('src/styles/hackathon-editorial.css', 'utf8');

// Extract @import lines
const importLines = [];
css = css.replace(/@import\s+url\([^)]+\);?/g, (m) => {
  importLines.push(m.endsWith(';') ? m : m + ';');
  return '';
});

// Extract @keyframes blocks cleanly
const keyframesBlocks = [];
let out = '';
let i = 0;
while (i < css.length) {
  if (css.startsWith('@keyframes ', i)) {
    const start = i;
    const braceStart = css.indexOf('{', i);
    let depth = 0;
    let j = braceStart;
    while (j < css.length) {
      if (css[j] === '{') depth++;
      else if (css[j] === '}') {
        depth--;
        if (depth === 0) {
          j++;
          break;
        }
      }
      j++;
    }
    keyframesBlocks.push(css.slice(start, j));
    i = j;
  } else {
    out += css[i];
    i++;
  }
}

// Replace global selectors inside the scoped block
out = out
  .replace(/:root\s*\{/g, '& {')
  .replace(/\*\s*\{box-sizing:border-box\}/g, '')
  .replace(/html\s*\{scroll-behavior:smooth\}/g, '')
  .replace(/body\s*\{margin:0\}/g, '')
  .replace(/\.site\s*\{/g, '& {');

const finalCss = `${importLines.join('\n')}\n\n${keyframesBlocks.join('\n')}\n\n.tk-hackathon-site {\n${out}\n}\n`;

fs.writeFileSync('src/styles/hackathon-editorial.css', finalCss);
console.log('Successfully scoped hackathon-editorial.css inside .tk-hackathon-site');
