import { useEffect, useState } from 'react';
import AnimatedContent from './bits/AnimatedContent.jsx';
import BlurText from './bits/BlurText.jsx';
import ClickSpark from './bits/ClickSpark.jsx';
import LogoLoop from './bits/LogoLoop.jsx';
import Magnet from './bits/Magnet.jsx';
import RotatingText from './bits/RotatingText.jsx';
import ScrollVelocity from './bits/ScrollVelocity.jsx';
import ShinyText from './bits/ShinyText.jsx';
import SpotlightCard from './bits/SpotlightCard.jsx';
import Waves from './bits/Waves.jsx';
import Committee from './Committee.jsx';
import RaceGame from './race/RaceGame.jsx';

const SITE = 'https://edu.ieee.org/in-sairamtems/';
const JOIN = 'https://www.ieee.org/membership-catalog/productdetail/showProductDetailPage.html?product=MEMTEM014';

const COMMITTEE = '#/committee-2026-2027';

const NAV = [
  ['Home', '#top'],
  ['Race', '#race'],
  ['About', `${SITE}home-2/`],
  ['Committee', [
    ['2026-2027', COMMITTEE],
    ['2025-2026', `${SITE}committee-2025-2026/`],
    ['2024-2025', `${SITE}officers/`],
  ]],
  ['Scope', `${SITE}scope/`],
  ['Activities', [
    ['Events 2025', `${SITE}events-2025/`],
    ['Events 2024', `${SITE}events-2024/`],
    ['Events 2023', `${SITE}events-2023-2/`],
    ['Events 2022', `${SITE}events-2022/`],
    ['Events 2021', `${SITE}events-2021-2/`],
  ]],
  ['Newsletter', `${SITE}news/`],
  ['Achievements', `${SITE}achievements/`],
  ['Star Performer', `${SITE}star-performer/`],
  ['Contact', `${SITE}contact/`],
];

const LOGOS = [
  [10, 'Sri Sairam Engineering College'],
  [11, 'IEEE'],
  [13, 'IEEE TEMS SEC Student Branch Chapter'],
  [15, 'IEEE SEC Student Branch'],
  [12, 'IEEE Collabratec'],
  [14, 'IEEE Xplore Digital Library'],
].map(([n, alt]) => ({ src: `./assets/gallery-${n}.webp`, alt }));

const WHY = [
  ['Skill Development', 'Access workshops and certifications to improve leadership and management in tech.'],
  ['Research Access', 'Get exclusive access to journals and publications on tech and engineering management.'],
  ['Global Networking', 'Connect with professionals, experts, and peers through conferences and events.'],
  ['Exclusive Events', 'Attend seminars and conferences to stay updated on innovations in tech management.'],
  ['Leadership Growth', 'Benefit from mentorship programs and grow into leadership roles within TEMS.'],
  ['Project Support', 'Collaborate on real-world research projects between academia and industry.'],
];

function Header() {
  const [menu, setMenu] = useState(false);
  const [open, setOpen] = useState(null);
  return (
    <header className="header">
      <div className="pill">
        <a href="#top" className="brand">
          <img src="./assets/chapter-logo.webp" width="340" height="90" alt="Sri Sairam Engineering College, IEEE TEMS SEC Student Branch Chapter" />
        </a>
        <button type="button" className="menu-btn" aria-expanded={menu} aria-controls="nav" onClick={() => setMenu(!menu)}>
          Menu
        </button>
        <nav
          id="nav"
          className={menu ? 'open' : ''}
          aria-label="Main"
          onClick={(event) => {
            if (!event.target.closest('a')) return;
            setMenu(false);
            setOpen(null);
            document.activeElement.blur();
          }}
        >
          <ul>
            {NAV.map(([label, target]) =>
              typeof target === 'string' ? (
                <li key={label}><a href={target}>{label}</a></li>
              ) : (
                <li key={label} className={open === label ? 'drop open' : 'drop'}>
                  <button type="button" aria-expanded={open === label} onClick={() => setOpen(open === label ? null : label)}>
                    {label} &#9662;
                  </button>
                  <ul>
                    {target.map(([name, href]) => <li key={name}><a href={href}>{name}</a></li>)}
                  </ul>
                </li>
              )
            )}
          </ul>
        </nav>
      </div>
    </header>
  );
}

const Reveal = ({ children, ...props }) => (
  <AnimatedContent distance={60} duration={0.7} {...props}>{children}</AnimatedContent>
);

export default function App() {
  const [hash, setHash] = useState(window.location.hash);
  const onCommittee = hash === COMMITTEE;

  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  // Sections only exist after the right page has rendered, so scroll then.
  useEffect(() => {
    const target = hash && !onCommittee ? document.getElementById(hash.slice(1)) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [hash, onCommittee]);

  return (
    <ClickSpark sparkColor="#0A48AD" sparkRadius={22} sparkCount={8}>
      <div id="top">
        <Header />
        <main>
          {onCommittee ? (
            <Committee />
          ) : (
            <>
                <section className="hero">
                <div className="hero-waves" aria-hidden="true">
                  <Waves lineColor="#0A48AD" spacing={16} amplitude={26} speed={0.6} opacity={0.22} lightMode />
                </div>
                <div className="hero-inner">
                  <p className="chip">Sri Sairam Engineering College</p>
                  <h1>
                    <span>Where</span>
                    <RotatingText
                      texts={['business', 'strategy', 'leadership', 'innovation']}
                      mainClassName="rotator"
                      staggerFrom="last"
                      staggerDuration={0.02}
                      rotationInterval={2400}
                    />
                    <span className="line">meets technology.</span>
                  </h1>
                  <BlurText
                    className="sub"
                    delay={40}
                    text="The IEEE Technology and Engineering Management Society, SEC Student Branch Chapter."
                  />
                  <div className="actions">
                    <Magnet padding={40} magnetStrength={4}>
                      <a className="btn primary" href={JOIN}>Join our society &rarr;</a>
                    </Magnet>
                    <a className="btn" href="#about">About us</a>
                  </div>
                </div>
              </section>

              <div className="ticker">
                <ScrollVelocity texts={['Explore ✦ Expand ✦ Enlighten ✦ ']} velocity={50} />
              </div>

              <section className="logos" aria-label="Affiliations and resources">
                <LogoLoop logos={LOGOS} speed={60} logoHeight={64} gap={72} fadeOut fadeOutColor="#ffffff" hoverSpeed={0} />
              </section>

              <section id="about" className="section split wrap">
                <Reveal direction="horizontal" reverse>
                  <figure className="polaroid">
                    <img src="./assets/welcome.jpg" width="1548" height="1032" alt="Chapter members and faculty at an IEEE TEMS event" />
                    <figcaption>Team TEMS</figcaption>
                  </figure>
                </Reveal>
                <Reveal>
                  <p className="chip">Welcome</p>
                  <h2>IEEE Technology &amp; Engineering Management Society SB Chapter</h2>
                  <p>The IEEE Technology and Engineering Management Society provides information and services to practitioners and researchers engaged in management sciences and practices required for defining, implementing, and managing engineering and technology. Innovation management.</p>
                  <p>The Engineering Management Society (EMS) was founded in 1951, becoming the Technology Management Council (TMC) in 2007. In 2015 we transitioned to the Technology and Engineering Management Society.</p>
                  <a className="btn" href={`${SITE}officers/`}>Know more &rarr;</a>
                </Reveal>
              </section>

              <section className="why">
                <div className="section wrap">
                  <p className="chip">Why TEMS?</p>
                  <h2 className="wide">IEEE TEMS empowers members with leadership resources, networking, mentorship, and access to exclusive events, research, and collaborative projects in technology management.</h2>
                  <div className="cards">
                    {WHY.map(([title, text], i) => (
                      <Reveal key={title} delay={(i % 3) * 0.12}>
                        <SpotlightCard className={`card tone-${i % 3}`} theme="light" spotlightColor="#0A48AD">
                          <span className="num">0{i + 1}</span>
                          <h3>{title}</h3>
                          <p>{text}</p>
                        </SpotlightCard>
                      </Reveal>
                    ))}
                  </div>
                </div>
              </section>

              <section className="section wrap">
                <Reveal scale={0.94}>
                  <div className="join">
                    <h2><ShinyText text="Become a Member" color="#ffffff" shineColor="#D0D5E8" speed={3} delay={1} /></h2>
                    <p>As a member of this distinguished, global community, whether an undergraduate student, graduate student or an experienced professional, you will receive exclusive personal, career, and business benefits and enjoy access to top-quality communications technology resources.</p>
                    <p>Sign up today to get involved in the TEMS Chapter.</p>
                    <Magnet padding={50} magnetStrength={3}>
                      <a className="btn sand" href={JOIN}>Join our society &rarr;</a>
                    </Magnet>
                  </div>
                </Reveal>
              </section>
            </>
          )}
        </main>

        <footer className="footer">
          <div className="wrap">
            <div className="foot-top">
              <div>
                <h2>Come say hi.</h2>
                <p>Follow along, then come to the next event.</p>
                <ul className="socials">
                  <li><a href="https://www.instagram.com/sec_ieeetems/">Instagram</a></li>
                  <li><a href="https://www.linkedin.com/company/sec-ieee-tems-sbc/">LinkedIn</a></li>
                  <li><a href="https://x.com/SsecTems">X</a></li>
                  <li><a href="https://ieee-collabratec.ieee.org/">Collabratec</a></li>
                </ul>
              </div>
            </div>
            <RaceGame />
            <ul className="legal">
              <li><a href="https://www.ieee.org/accessibility-statement.html">Accessibility</a></li>
              <li><a href="https://www.ieee.org/about/corporate/governance/p9-26.html">Nondiscrimination Policy</a></li>
              <li><a href="https://secure.ethicspoint.com/domain/media/en/gui/20410/index.html">IEEE Ethics Reporting</a></li>
              <li><a href="https://www.ieee.org/security_privacy.html">Privacy Policy</a></li>
              <li><a href="https://www.ieee.org/site_terms_conditions.html">Terms</a></li>
            </ul>
            <p className="copy">&copy; 2026 IEEE. A public charity, IEEE is the world&rsquo;s largest technical professional organization dedicated to advancing technology for the benefit of humanity.</p>
          </div>
        </footer>
      </div>
    </ClickSpark>
  );
}
