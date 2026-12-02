import fs from 'fs';

let css = fs.readFileSync('src/styles/hackathon-editorial.css', 'utf8').replace(/\r\n/g, '\n');

const target = `.hero-proof svg {
  width: 16px !important;
  height: 16px !important;
  color: #F3B76D !important;
}`;

const replace = `.hero-proof svg {
  width: 16px !important;
  height: 16px !important;
  color: #F3B76D !important;
}

.tk-hero-prize-pill {
  display: inline-flex;
  align-items: center;
  gap: 14px;
  margin-top: 16px;
  padding: 10px 22px;
  border-radius: 9999px;
  background: rgba(7, 26, 48, 0.72);
  border: 1px solid rgba(243, 183, 109, 0.58);
  box-shadow: 0 0 24px rgba(243, 183, 109, 0.16);
}

.tk-hero-prize-icon {
  color: #F3B76D;
  flex-shrink: 0;
}

.tk-hero-prize-divider {
  display: block;
  width: 1px;
  height: 28px;
  background: rgba(243, 183, 109, 0.45);
}

.tk-hero-prize-text {
  display: flex;
  flex-direction: column;
  line-height: 1.1;
}

.tk-hero-prize-text b {
  font-family: 'DM Sans', sans-serif;
  font-size: 18px;
  font-weight: 800;
  color: #F7D098;
}

.tk-hero-prize-text > span {
  font-family: 'DM Sans', sans-serif;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 1.6px;
  color: #CBD5E1;
  margin-top: 2px;
}`;

if (!css.includes(target)) throw new Error('target not found');
css = css.replace(target, replace);

const mobileTarget = `  .tk-hack-hero .hero-proof span {
    padding: 7px 10px !important;
    font-size: 11.5px !important;
    justify-content: center;
    text-align: left;
  }`;

const mobileReplace = `  .tk-hack-hero .hero-proof span {
    padding: 7px 10px !important;
    font-size: 11.5px !important;
    justify-content: center;
    text-align: left;
  }

  .tk-hack-hero .tk-hero-prize-pill {
    display: flex;
    width: fit-content;
    margin: 14px auto 0;
  }`;

if (!css.includes(mobileTarget)) throw new Error('mobileTarget not found');
css = css.replace(mobileTarget, mobileReplace);

fs.writeFileSync('src/styles/hackathon-editorial.css', css);
console.log('Added .tk-hero-prize-pill CSS cleanly!');
