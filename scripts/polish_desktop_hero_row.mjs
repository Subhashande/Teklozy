import fs from 'fs';

let css = fs.readFileSync('src/styles/hackathon-editorial.css', 'utf8').replace(/\r\n/g, '\n');

const target = `/* Highlight Hero Proof Badges */
.hero-proof {
  display: flex;
  flex-wrap: wrap;
  gap: 12px !important;
  margin-top: 28px !important;
}`;

const replace = `/* Hero Event Pill Label */
.tk-hack-hero .event-label {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 7px 15px;
  border-radius: 9999px;
  border: 1px solid rgba(56, 189, 248, 0.42);
  background: rgba(7, 26, 48, 0.72);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.8px;
  color: #E2E8F0;
  box-shadow: 0 0 18px rgba(56, 189, 248, 0.14);
}

.tk-hero-bottom-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  margin-top: 26px;
}

/* Highlight Hero Proof Badges */
.hero-proof {
  display: flex;
  flex-wrap: wrap;
  gap: 10px !important;
  margin-top: 0 !important;
}`;

if (!css.includes(target)) throw new Error('target not found');
css = css.replace(target, replace);

// Update .tk-hero-prize-pill margin-top on desktop to 0 inside .tk-hero-bottom-row
css = css.replace(
  `  gap: 14px;\n  margin-top: 16px;\n  padding: 10px 22px;`,
  `  gap: 14px;\n  margin-top: 0;\n  padding: 9px 20px;`
);

// Update mobile .tk-hero-bottom-row inside @media (max-width: 760px)
const mobileTarget = `  .tk-hack-hero .hero-proof {
    display: grid !important;
    grid-template-columns: 1fr 1fr;
    gap: 8px !important;
    margin-top: 14px !important;
  }`;

const mobileReplace = `  .tk-hero-bottom-row {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
    margin-top: 14px;
  }

  .tk-hack-hero .hero-proof {
    display: grid !important;
    grid-template-columns: 1fr 1fr;
    gap: 8px !important;
    margin-top: 0 !important;
  }`;

if (!css.includes(mobileTarget)) throw new Error('mobileTarget not found');
css = css.replace(mobileTarget, mobileReplace);

// Make mobile prize pill margin 0 auto
css = css.replace(
  `  .tk-hack-hero .tk-hero-prize-pill {\n    display: flex;\n    width: fit-content;\n    margin: 14px auto 0;\n  }`,
  `  .tk-hack-hero .tk-hero-prize-pill {\n    display: flex;\n    width: fit-content;\n    margin: 0 auto;\n  }`
);

fs.writeFileSync('src/styles/hackathon-editorial.css', css);
console.log('Polished desktop hero bottom row cleanly!');
