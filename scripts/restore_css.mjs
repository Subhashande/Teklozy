import fs from 'fs';

const originalCss = fs.readFileSync('teklozy-hackathon-landing/src/styles.css', 'utf8');
const rupeeCss = `
.rupee {
  font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
  font-style: normal !important;
  display: inline-block;
}
`;

fs.writeFileSync('src/styles/hackathon-editorial.css', originalCss + rupeeCss);
console.log('Restored original CSS.');
