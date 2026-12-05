import fs from 'fs';

let css = fs.readFileSync('src/styles/hackathon-editorial.css', 'utf8');

// Replace .hero selector (exact class .hero followed by space, {, or :) with .tk-hack-hero
// without touching .hero-art, .hero-vignette, .hero-content, .hero-ctas, .hero-proof, .hero-orbit, .hero-side-note, .hero-bottom-glow, .hero-pretitle
css = css.replace(/\.hero(?=[\s{,:])/g, '.tk-hack-hero');

// Append mobile hero & sticky bottom bar rules right before the closing brace of .tk-hackathon-site
const mobileAddons = `
/* Mobile Hero & Sticky Bottom Registration Bar */
.tk-mobile-sticky-bar {
  display: none;
}

@media (max-width: 760px) {
  & {
    padding-bottom: 72px;
  }

  .tk-hack-hero {
    flex-direction: column;
    align-items: stretch;
    min-height: auto !important;
    height: auto !important;
    padding-top: 82px !important;
    padding-bottom: 0 !important;
    background: #071A30 !important;
  }

  .tk-hack-hero .hero-content {
    padding: 16px 22px 8px !important;
    max-width: 100% !important;
  }

  .tk-hack-hero .hero-content > p {
    color: #E4EAF0 !important;
    font-size: 15px !important;
    line-height: 1.6 !important;
    max-width: 100% !important;
  }

  .tk-hack-hero .hero-ctas {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .tk-hack-hero .hero-art {
    position: relative !important;
    inset: auto !important;
    left: auto !important;
    width: 100% !important;
    height: 340px !important;
    margin-top: 20px;
    background: linear-gradient(180deg, #071A30 0%, rgba(7, 26, 48, 0) 24%), url('/hackathon-hero.png') no-repeat center top / cover !important;
    opacity: 1 !important;
    mix-blend-mode: normal !important;
    z-index: 1 !important;
  }

  .tk-hack-hero .hero-vignette,
  .tk-hack-hero .hero-bottom-glow {
    display: none !important;
  }

  .tk-mobile-sticky-bar {
    display: flex;
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    z-index: 40;
    background: #FFFDF9;
    border-top: 1px solid #EADDCF;
    box-shadow: 0 -8px 24px rgba(7, 26, 48, 0.12);
    padding: 12px 16px;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .tk-mobile-sticky-info {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .tk-mobile-sticky-info b {
    font-family: 'DM Sans', sans-serif;
    font-size: 14px;
    font-weight: 800;
    color: #071A30;
  }

  .tk-mobile-sticky-info span {
    font-family: 'DM Sans', sans-serif;
    font-size: 11.5px;
    font-weight: 600;
    color: #6B7280;
  }

  .tk-mobile-sticky-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 11px 20px;
    border-radius: 10px;
    border: none;
    background: #071A30;
    color: #FFFFFF;
    font-family: 'DM Sans', sans-serif;
    font-size: 13.5px;
    font-weight: 700;
    white-space: nowrap;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(7, 26, 48, 0.18);
  }
}
`;

const lastBrace = css.lastIndexOf('}');
css = css.slice(0, lastBrace) + mobileAddons + '\n}\n';

fs.writeFileSync('src/styles/hackathon-editorial.css', css);
console.log('Successfully updated mobile hero and sticky bottom bar CSS!');
