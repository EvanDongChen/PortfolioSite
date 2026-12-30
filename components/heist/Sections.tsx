import React from 'react';
import { education, experiences, skills } from '../../data/portfolio';
import { GitHubIcon, LinkedInIcon, MailIcon } from '../Icons';
import { starPoints } from './Paper';
import Ransom from './Ransom';
import Thread from './Thread';

/* --- the jobs, as a group chat ----------------------------------------------------------------------- */

/** A picture for each sender, newest job first: a ship, a robot with its ball, and a white box. */
const PICTURES = [
  <>
    <path className="h-p-cyan" d="M0 0 H100 V100 H0 Z" />
    <path className="h-p-white" d="M50 46 L-10 -20 L40 -20 Z M54 42 L120 -14 L120 24 Z" />
    <path className="h-p-ink" d="M8 60 L92 54 L80 84 L18 84 Z M34 56 V38 H66 V54 Z M46 38 L50 14 L54 38 Z M36 24 L64 20 L64 26 L36 30 Z" />
    <path className="h-p-white" d="M40 43 H46 V49 H40 Z M52 43 H58 V49 H52 Z M0 82 L12 76 L26 84 L42 76 L58 84 L74 76 L88 84 L100 77 V100 H0 Z" />
    <path className="h-p-red" d="M14 66 L88 60 L86 66 L16 72 Z" />
  </>,
  <>
    <path className="h-p-yellow" d="M0 0 H100 V100 H0 Z" />
    <path className="h-p-ink" d="M18 24 L78 18 L84 62 L22 68 Z M44 20 L46 4 L52 4 L52 19 Z M30 72 L72 68 L78 100 L26 100 Z" />
    <path className="h-p-white" d="M27 33 L72 29 L76 54 L31 58 Z" />
    <path className="h-p-red" d="M34 40 L46 38 L48 49 L36 51 Z M56 38 L68 36 L70 47 L58 49 Z" />
    <circle className="h-p-white" cx="76" cy="80" r="17" stroke="#0a0a0b" strokeWidth="5" />
    <path className="h-p-ink" d="M76 71 L85 77 L82 88 L70 88 L67 77 Z" />
  </>,
  <>
    <path className="h-p-red" d="M0 0 H100 V100 H0 Z" />
    <path className="h-p-ink" d="M50 10 L92 32 L90 74 L50 94 L10 74 L8 32 Z" />
    <path className="h-p-white" d="M50 17 L82 33 L50 49 L18 33 Z M15 40 L46 56 V85 L16 70 Z" />
    <path className="h-p-grey" d="M85 40 L54 56 V85 L84 70 Z" />
  </>,
];

export const Experience: React.FC = () => (
  <div className="ui-content h-wrap h-chat">
    <h2 className="h-title"><Ransom text="Experience" seed={3} /></h2>
    <Thread>
      <ol>
        {experiences.map((job, i) => {
          const side = i === 1 ? 'right' : 'left';
          return (
            <li key={job.company} className={`h-job is-${side}`} style={{ '--i': i } as React.CSSProperties}>
              <span className="h-sender" data-stop="middle" aria-hidden="true"><svg viewBox="0 0 100 100">{PICTURES[i % PICTURES.length]}</svg></span>
              <div className="h-job-head">
                {/* Each word whole: “Co-op” would break at its hyphen. */}
                <h3>{job.role.split(' ').map((word, k) => <React.Fragment key={k}>{k > 0 && ' '}<span>{word}</span></React.Fragment>)}</h3>
                <p>{job.company}</p>
                <p className="h-job-dates">{job.period}</p>
              </div>
              {job.description.length > 0 && <ul>{job.description.map((line, k) => <li key={line} data-stop={side} style={{ '--k': k } as React.CSSProperties}>{line}</li>)}</ul>}
            </li>
          );
        })}
      </ol>
    </Thread>
  </div>
);

/* --- school, in chains -------------------------------------------------------------------------------- */

/** A mask in a mortarboard. */
const Scholar: React.FC = () => (
  <svg className="h-scholar" viewBox="0 0 300 440" aria-hidden="true">
    <path className="h-p-white" d="M6 14 L292 0 L300 428 L0 440 Z" />
    <path className="h-p-ink" d="M20 28 L279 16 L286 414 L14 425 Z" />
    {[1, 0.8, 0.62, 0.47].map((k, i) => <polygon key={k} className={i % 2 ? 'h-p-ink' : 'h-p-red'} points={starPoints(214 * k, 0.5)} transform="translate(150 214) rotate(8)" />)}
    {/* The mask: eyes cut out, corners up. */}
    <path className="h-p-white" stroke="#0a0a0b" strokeWidth="7" d="M28 208 L84 214 L150 232 L216 212 L274 200 L252 262 L220 300 L176 296 L150 270 L126 298 L82 306 L50 270 Z" />
    <path className="h-p-ink" d="M70 246 L128 254 L112 276 L86 274 Z M230 240 L174 252 L190 274 L216 270 Z" />
    <path className="h-p-red" d="M96 256 L112 258 L106 270 L98 268 Z M206 252 L190 254 L196 268 L204 266 Z" />
    {/* The cap, with its tassel. */}
    <path className="h-p-ink" stroke="#fff" strokeWidth="6" d="M92 172 L212 164 L214 210 L150 226 L94 214 Z" />
    <path className="h-p-ink" stroke="#fff" strokeWidth="6" d="M26 144 L158 88 L280 128 L146 192 Z" />
    <path className="h-p-yellow" d="M150 134 L258 156 L262 226 L272 256 L244 258 L250 226 L248 164 L148 142 Z" />
  </svg>
);

export const Education: React.FC = () => {
  const [grade, unit] = education.gpa.split(' ');
  const [name, ...where] = education.university.split(',');
  return (
    <>
      <span className="h-chains ui-content" aria-hidden="true"><i /><i /><i /></span>
      <div className="ui-content h-wrap h-school">
        <h2 className="h-title"><Ransom text="Education" seed={4} rim /></h2>
        <div className="h-rank">
          <Scholar />
          <p className="h-grade"><Ransom text={grade} seed={12} tone="gold" /><span>{unit}</span></p>
          <i className="h-chain" aria-hidden="true" /><i className="h-chain" aria-hidden="true" />
        </div>
        <div className="h-school-text">
          <h3><Ransom text={name} seed={2} rim tidy /></h3>
          <p className="h-degree">{education.degree}</p>
          <dl className="h-box">
            <div><dt className="sr-only">Program</dt><dd>{education.program}</dd></div>
            <div><dt className="sr-only">Where</dt><dd>{where.join(',').trim()}</dd></div>
            <div><dt className="sr-only">When</dt><dd>{education.period}</dd></div>
          </dl>
        </div>
      </div>
    </>
  );
};

/* --- what I know, cut out of magazines ------------------------------------------------------------------ */

/** The ways a word's been cut out, dealt round so no two together match. */
const CLIPS = ['ink', 'line', 'red', 'big', 'grey', 'ink-tall', 'line-black', 'red-tall', 'big-tall'];

const Clippings: React.FC<{ title: string; items: string[]; from: number }> = ({ title, items, from }) => (
  <div className="h-clippings">
    <h3><span>{title}</span></h3>
    <ul>
      {items.map((item, i) => {
        const n = i * 5 + from;
        return <li key={item} className={`h-clip is-${CLIPS[n % CLIPS.length]}`} style={{ '--i': i, '--turn': `${((n * 37) % 11) - 5}deg`, '--size': 1 + ((n * 29) % 7) / 14 } as React.CSSProperties}><span>{item}</span></li>;
      })}
    </ul>
  </div>
);

export const Skills: React.FC = () => (
  <div className="ui-content h-wrap h-skills-wrap">
    <h2 className="h-title"><Ransom text="Skills" seed={5} tone="dark" rim /></h2>
    <div className="h-clipboard">
      <Clippings title="Languages" items={skills.languages} from={0} />
      <i className="h-skill-star" aria-hidden="true" />
      <Clippings title="Frameworks & Tools" items={skills.frameworksAndTools} from={2} />
    </div>
  </div>
);

/* --- the last calling card -------------------------------------------------------------------------------- */

const LINES = [
  { role: 'Email', name: 'evanchen0609@gmail.com', href: 'mailto:evanchen0609@gmail.com', Icon: MailIcon },
  { role: 'GitHub', name: 'EvanDongChen', href: 'https://github.com/evandongchen', Icon: GitHubIcon },
  { role: 'LinkedIn', name: 'evandongchen', href: 'https://www.linkedin.com/in/evandongchen/', Icon: LinkedInIcon },
];

export const Contact: React.FC = () => (
  <div className="ui-content h-wrap h-contact-wrap">
    <div className="h-calling">
      <h2><Ransom text="Get In" seed={4} rim /> <Ransom text="Touch" seed={7} rim /></h2>
      <p>I'm always open to new opportunities and collaborations. Feel free to reach out!</p>
      <div className="h-lines">
        {LINES.map(({ role, name, href, Icon }) => (
          <a key={role} href={href} {...(href.startsWith('mailto') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>
            <Icon className="h-line-icon" /><small>{role}</small><b>{name}</b>
          </a>
        ))}
      </div>
    </div>
    <footer>&copy; 2026 Evan Chen. All rights reserved.</footer>
  </div>
);
