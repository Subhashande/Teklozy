import fs from 'fs';

let css = fs.readFileSync('src/styles/hackathon-editorial.css', 'utf8').replace(/\r\n/g, '\n');

const target = `.tk-hack-hero{min-height:100vh;height:auto;padding-top:64px;padding-bottom:48px;display:flex;align-items:center;position:relative;background:radial-gradient(ellipse at 69% 48%,#1b3a59 0,#0d2845 36%,#071a30 74%);color:white;isolation:isolate}.hero-art{position:absolute;inset:0 0 0 29%;background:url('/hackathon-hero.png') no-repeat center center/cover;z-index:-3;mix-blend-mode:screen;opacity:1;animation:heroReveal 1.2s ease both}`;

const replace = `.tk-hack-hero{min-height:100vh;height:auto;padding-top:64px;padding-bottom:48px;display:flex;align-items:center;position:relative;overflow:hidden;background:radial-gradient(ellipse at 69% 48%,#1b3a59 0,#0d2845 36%,#071a30 74%);color:white;isolation:isolate}.hero-art{position:absolute;inset:0 0 0 25%;background:url('/hackathon-hero.png') no-repeat center center/cover;z-index:-3;mix-blend-mode:screen;opacity:1;animation:heroReveal 1.2s ease both}`;

if (!css.includes(target)) throw new Error('target not found');
css = css.replace(target, replace);

fs.writeFileSync('src/styles/hackathon-editorial.css', css);
console.log('Fixed .tk-hack-hero overflow:hidden and .hero-art framing!');
