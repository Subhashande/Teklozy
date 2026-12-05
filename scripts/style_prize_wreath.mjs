import fs from 'fs';

let css = fs.readFileSync('src/styles/hackathon-editorial.css', 'utf8').replace(/\r\n/g, '\n');

const target = `.tk-hero-prize-pill {
  display: inline-flex;
  align-items: center;
  gap: 14px;
  margin-top: 0;
  padding: 9px 20px;
  border-radius: 9999px;
  background: rgba(7, 26, 48, 0.72);
  border: 1px solid rgba(243, 183, 109, 0.58);
  box-shadow: 0 0 24px rgba(243, 183, 109, 0.16);
}`;

const replace = `.tk-hero-prize-wrap {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.tk-hero-laurel {
  width: 24px;
  height: 44px;
  flex-shrink: 0;
  filter: drop-shadow(0 0 6px rgba(243, 183, 109, 0.35));
}

.tk-hero-laurel.right {
  transform: scaleX(-1);
}

.tk-hero-prize-pill {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  margin-top: 0;
  padding: 9px 20px;
  border-radius: 16px;
  background: rgba(7, 26, 48, 0.78);
  border: 1.5px solid rgba(243, 183, 109, 0.7);
  box-shadow: 0 0 22px rgba(243, 183, 109, 0.22);
}`;

if (!css.includes(target)) throw new Error('target not found');
css = css.replace(target, replace);

// Update subtitle style inside .tk-hero-prize-text > span to match Title Case "Prize Pool"
css = css.replace(
  `  font-size: 9.5px;\n  font-weight: 700;\n  letter-spacing: 1.6px;\n  color: #CBD5E1;`,
  `  font-size: 11px;\n  font-weight: 600;\n  letter-spacing: 0.4px;\n  color: #E2E8F0;`
);

// Update mobile centering to center .tk-hero-prize-wrap
css = css.replace(
  `  .tk-hack-hero .tk-hero-prize-pill {\n    display: flex;\n    width: fit-content;\n    margin: 0 auto;\n  }`,
  `  .tk-hack-hero .tk-hero-prize-wrap {\n    display: flex;\n    width: fit-content;\n    margin: 0 auto;\n  }`
);

fs.writeFileSync('src/styles/hackathon-editorial.css', css);
console.log('Styled laurel wreath prize pill cleanly!');
