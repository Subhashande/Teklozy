import fs from 'fs';

let css = fs.readFileSync('src/styles/hackathon-editorial.css', 'utf8').replace(/\r\n/g, '\n');

const target = `  .tk-hack-hero .hero-content {
    order: 1;
    padding: 8px 18px 0 !important;
    max-width: 100% !important;
  }`;

const replace = `  .tk-hack-hero .hero-content {
    order: 1;
    padding: 8px 18px 0 !important;
    max-width: 100% !important;
  }

  .tk-hack-hero .event-label {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 6px 14px;
    border-radius: 9999px;
    border: 1px solid rgba(56, 189, 248, 0.4);
    background: rgba(7, 26, 48, 0.72);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.8px;
    color: #E2E8F0;
  }`;

if (!css.includes(target)) throw new Error('target not found');
css = css.replace(target, replace);

const artTarget = `    min-height: 220px !important;
    height: auto !important;
    margin-top: 10px;
    background: linear-gradient(180deg, #071A30 0%, rgba(7, 26, 48, 0) 22%), url('/hackathon-hero.png') no-repeat center top / cover !important;`;

const artReplace = `    min-height: 250px !important;
    height: auto !important;
    margin-top: 10px;
    background: linear-gradient(180deg, #071A30 0%, rgba(7, 26, 48, 0) 24%), url('/hackathon-hero.png') no-repeat 65% top / cover !important;`;

if (!css.includes(artTarget)) throw new Error('artTarget not found');
css = css.replace(artTarget, artReplace);

fs.writeFileSync('src/styles/hackathon-editorial.css', css);
console.log('Polished mobile hero to match reference!');
