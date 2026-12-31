import React, { useRef } from 'react';
import { education, experiences, skills } from '../../data/portfolio';
import { litPath } from '../../lib/moon/phase';
import { GitHubIcon, LinkedInIcon, MailIcon } from '../Icons';
import { MoonTitle, StarRing } from './Lettering';

/** How full the moon over each job is, from the latest back. */
const PHASES = [0.5, 0.4, 0.27, 0.14];

/** The jobs, hung from one slanting line of the calendar, each under its moon. */
export const Experience: React.FC = () => (
  <>
    <i className="ui-scrim m-band" aria-hidden="true" />
    <div className="ui-content m-wrap m-calendar">
      <MoonTitle title="Experience" />
      <ol className="m-jobs">
        {experiences.map((job, i) => {
          const [from, to] = job.period.split(' - ');
          const now = to === 'Present';
          return (
            <li key={job.company} style={{ '--i': i } as React.CSSProperties}>
              <svg className={`m-job-moon ${now ? 'is-now' : ''}`} viewBox="-34 -34 68 68" aria-hidden="true">
                <circle r="25" className="m-phase-dark" />
                <path d={litPath(PHASES[i % PHASES.length], 25)} className="m-phase-lit" />
                {now && <path className="m-job-today" d="M-14 -29 A32 32 0 1 0 14 -29" />}
              </svg>
              <p className="m-job-dates"><b>{from}</b><span>to {to}</span></p>
              <div className="m-job">
                {/* Each word whole: “Co-op” would break at its hyphen. */}
                <h3>{job.role.split(' ').map((word, k) => <React.Fragment key={k}>{k > 0 && ' '}<span>{word}</span></React.Fragment>)}</h3>
                <p className="m-job-company">{job.company}</p>
                {job.description.length > 0 && <ul>{job.description.map(line => <li key={line}>{line}</li>)}</ul>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  </>
);

const RAYS = Array.from({ length: 28 }, (_, i) => i * (360 / 28));

/** The card for school: a book open under the moon, in the tarot's manner. */
const ScholarCard: React.FC = () => (
  <svg className="m-scholar" viewBox="0 0 300 470" aria-hidden="true">
    <rect width="300" height="470" fill="#fff" />
    <rect x="9" y="9" width="282" height="452" className="m-sc-navy" />
    <svg x="16" y="16" width="268" height="438" viewBox="0 0 268 438">
      <rect width="268" height="438" className="m-sc-deep" />
      <g transform="translate(134 158)">
        {RAYS.map((a, i) => <path key={a} transform={`rotate(${a})`} d="M0 0 L-22 -420 L22 -420 Z" className={i % 2 ? 'm-sc-blue' : 'm-sc-deep'} />)}
        <circle r="92" className="m-sc-navy" /><circle r="84" className="m-sc-cyan" /><circle r="78" className="m-sc-navy" />
        <path d={litPath(0.84, 60)} className="m-sc-moon" transform="rotate(-24)" />
        <path d="M24 -30 L29 -15 L45 -15 L32 -5 L37 11 L24 1.500 L11 11 L16 -5 L3 -15 L19 -15 Z" fill="#fff" />
      </g>
      <path d="M0 330 Q34 316 67 330 T134 330 T201 330 T268 330 V438 H0 Z" className="m-sc-navy" />
      <path d="M0 372 Q34 358 67 372 T134 372 T201 372 T268 372 V438 H0 Z" className="m-sc-blue" />
      <path d="M0 410 Q34 398 67 410 T134 410 T201 410 T268 410 V438 H0 Z" className="m-sc-cyan" />
      <path d="M134 286 L34 262 L28 360 L134 388 L240 360 L234 262 Z" className="m-sc-navy" />
      <path d="M134 280 Q92 250 40 258 L38 348 Q92 342 134 372 Z" fill="#fff" />
      <path d="M134 280 Q176 250 228 258 L230 348 Q176 342 134 372 Z" className="m-sc-pale" />
      {[0, 1, 2, 3].map(i => <path key={i} d={`M54 ${276 + i * 17} Q92 ${272 + i * 17} 120 ${290 + i * 17}`} className="m-sc-line" />)}
      {[0, 1, 2, 3].map(i => <path key={i} d={`M214 ${276 + i * 17} Q176 ${272 + i * 17} 148 ${290 + i * 17}`} className="m-sc-line" />)}
    </svg>
    <rect x="16" y="16" width="268" height="438" fill="none" stroke="#fff" strokeWidth="2.5" />
  </svg>
);

/** Going up a rank: the card in its ring of stars, and the mark over it. */
export const Education: React.FC = () => {
  const [grade, unit] = education.gpa.split(' ');
  const [name, ...where] = education.university.split(',');
  return (
    <div className="ui-content m-wrap m-school">
      <MoonTitle title="Education" />
      <div className="m-school-card">
        <StarRing />
        <ScholarCard />
        <p className="m-grade"><b>{grade}</b><span>{unit}</span></p>
      </div>
      <div className="m-school-text">
        <h3>{name}</h3>
        <p className="m-degree">{education.degree}</p>
        <dl>
          <div><dt className="sr-only">Program</dt><dd>{education.program}</dd></div>
          <div><dt className="sr-only">Where</dt><dd>{where.join(',').trim()}</dd></div>
          <div><dt className="sr-only">When</dt><dd>{education.period}</dd></div>
        </dl>
      </div>
    </div>
  );
};

/** One pool of skills. Passing over it sends a ripple out from the cursor. */
const Pool: React.FC<{ title: string; items: string[]; side: 'left' | 'right' }> = ({ title, items, side }) => {
  const drop = useRef<HTMLElement>(null);
  const onEnter = (e: React.PointerEvent) => {
    const el = drop.current;
    if (!el?.animate || e.pointerType === 'touch' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const at = `translate(${e.clientX - box.left}px, ${e.clientY - box.top}px)`;
    el.animate([{ transform: `${at} scale(0.05)`, opacity: 0.9 }, { transform: `${at} scale(1)`, opacity: 0 }], { duration: 1100, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  };
  return (
    <div className={`m-pool m-pool-${side}`} onPointerEnter={onEnter}>
      <span className="m-rings" aria-hidden="true"><i /><i /><i /><i /></span>
      <span className="m-drop" aria-hidden="true"><i ref={drop} /></span>
      <h3>{title}</h3>
      <ul>{items.map((item, i) => <li key={item} style={{ '--i': i } as React.CSSProperties}><span>{item}</span></li>)}</ul>
    </div>
  );
};

export const Skills: React.FC = () => (
  <div className="ui-content m-wrap m-skills">
    <MoonTitle title="Skills" />
    <div className="m-pools">
      <Pool title="Languages" items={skills.languages} side="left" />
      <Pool title="Frameworks & Tools" items={skills.frameworksAndTools} side="right" />
    </div>
  </div>
);

const SIGNED = [
  { role: 'Email', name: 'evanchen0609@gmail.com', href: 'mailto:evanchen0609@gmail.com', Icon: MailIcon },
  { role: 'GitHub', name: 'EvanDongChen', href: 'https://github.com/evandongchen', Icon: GitHubIcon },
  { role: 'LinkedIn', name: 'evandongchen', href: 'https://www.linkedin.com/in/evandongchen/', Icon: LinkedInIcon },
];

/** The sea bed: a contract glowing over the crossing, with the ways to get in touch signed on its lines. */
export const Contact: React.FC = () => (
  <div className="ui-content m-wrap m-contact">
    <div className="m-contract">
      <h2><span>Get In</span> <span>Touch</span></h2>
      <p>I'm always open to new opportunities and collaborations. Feel free to reach out!</p>
      <div className="m-lines">
        {SIGNED.map(({ role, name, href, Icon }) => (
          <a key={role} href={href} {...(href.startsWith('mailto') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>
            <small>{role}</small><Icon className="m-line-icon" /><b>{name}</b>
          </a>
        ))}
      </div>
    </div>
    <footer>&copy; 2026 Evan Chen. All rights reserved.</footer>
  </div>
);
