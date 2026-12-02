import fs from 'fs';

let css = fs.readFileSync('src/styles/hackathon-editorial.css', 'utf8').replace(/\r\n/g, '\n');

const target = `.tk-hack-hero{min-height:100vh;height:auto;padding-top:64px;padding-bottom:48px;display:flex;align-items:center;position:relative;overflow:hidden;background:radial-gradient(ellipse at 69% 48%,#1b3a59 0,#0d2845 36%,#071a30 74%);color:white;isolation:isolate}.hero-art{position:absolute;inset:0 0 0 25%;background:url('/hackathon-hero.png') no-repeat center center/cover;z-index:-3;mix-blend-mode:screen;opacity:1;animation:heroReveal 1.2s ease both}.hero-vignette{position:absolute;inset:0;background:linear-gradient(90deg,#071a30 0%,#071a30 27%,rgba(7,26,48,.9) 40%,rgba(7,26,48,.1) 68%,rgba(7,26,48,.03) 100%),linear-gradient(0deg,rgba(5,20,37,.4),transparent 36%);z-index:-2}`;

const replace = `.tk-hack-hero{min-height:100vh;height:auto;padding-top:64px;padding-bottom:48px;display:flex;align-items:center;position:relative;overflow:hidden;background:radial-gradient(ellipse at 70% 45%,#1d4b7a 0%,#0c2a4d 42%,#05162a 84%);color:white;isolation:isolate}.hero-art{position:absolute;inset:0 0 0 25%;background:url('/hackathon-hero.png') no-repeat center center/cover;z-index:-3;mix-blend-mode:normal;filter:brightness(1.12) contrast(1.08) saturate(1.16);opacity:1;animation:heroReveal 1.2s ease both}.hero-vignette{position:absolute;inset:0;background:linear-gradient(90deg,#05162a 0%,#05162a 24%,rgba(5,22,42,.82) 38%,rgba(5,22,42,0) 58%);z-index:-2}`;

if (!css.includes(target)) throw new Error('target not found');
css = css.replace(target, replace);

// Brighter gold headline accent, body copy, and orbital rings
css = css
  .replace(
    `.tk-hack-hero h1 em,.event-content h2 em,.cta-content h2 em,.section-heading h2 em,.intro-copy h2 em,.why-title h2 em,.faq-heading h2 em{font-style:normal;color:#f4b86d}`,
    `.tk-hack-hero h1 em,.event-content h2 em,.cta-content h2 em,.section-heading h2 em,.intro-copy h2 em,.why-title h2 em,.faq-heading h2 em{font-style:normal;color:#f7c478;text-shadow:0 2px 24px rgba(247,196,120,.22)}`
  )
  .replace(
    `.hero-content>p{font-size:18px;line-height:1.65;color:#e4eaf0;margin:0 0 30px;max-width:440px}`,
    `.hero-content>p{font-size:18px;line-height:1.65;color:#f1f5f9;margin:0 0 30px;max-width:460px}`
  )
  .replace(
    `.hero-orbit{position:absolute;border:1px solid #e8ad6a55;border-radius:50%;pointer-events:none;z-index:-1}`,
    `.hero-orbit{position:absolute;border:1px solid rgba(243,183,109,.55);box-shadow:0 0 20px rgba(243,183,109,.16);border-radius:50%;pointer-events:none;z-index:-1}`
  );

fs.writeFileSync('src/styles/hackathon-editorial.css', css);
console.log('Successfully brightened Hero section!');
