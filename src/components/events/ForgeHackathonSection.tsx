import React from 'react';
import '../../styles/forge-section.css';

export const ForgeHackathonSection: React.FC = () => {
  return (
    <section className="forge-hk" id="forge-hackathon" aria-labelledby="forge-hk-title">
      <div className="hk-in">
        <div className="hk-left">
          <p className="hk-kicker">FORGE 2027 · National Technology Hackathon</p>
          <h2 id="forge-hk-title">
            Build. Break. <span>Innovate.</span>
          </h2>
          <p className="hk-lead">
            FORGE is a 24-hour offline hackathon by Teklozy. Teams turn ambitious ideas into
            real-world solutions: you build it, test it and show what you made.
          </p>
          <ul className="hk-facts">
            <li>24 hours non-stop</li>
            <li>Offline</li>
            <li>Teams of 2–5</li>
          </ul>
          <p className="hk-soon">
            <i aria-hidden="true" />
            Coming soon
          </p>
        </div>

        <article className="hk-track">
          <span className="hk-num" aria-hidden="true">01</span>
          <p className="hk-kicker">Track</p>
          <h3>Open Innovation</h3>
          <p>
            Pick any real problem and build a solution for it. Any domain and any technology is
            welcome.
          </p>
        </article>
      </div>
    </section>
  );
};

export default ForgeHackathonSection;
