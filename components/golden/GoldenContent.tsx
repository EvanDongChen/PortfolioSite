import React, { useRef } from 'react';
import { education, experiences, skills } from '../../data/portfolio';
import { Project } from '../../types';
import { GitHubIcon, LinkedInIcon, MailIcon } from '../Icons';
import GoldenHeader from './GoldenHeader';
import GoldenHero from './GoldenHero';
import { Ink, NamePlate, SceneTitle } from './Lettering';
import Scene from './Scene';
import SceneCanvas from './SceneCanvas';
import TvListings from './TvListings';

/** Each job's colours: its band, and a darker one for its lettering's rim. */
const JOB_COLOURS = ['#ff7a00', '#7fd400', '#ff4ff0', '#19c8ff'];

const Experience: React.FC = () => (
  <>
    <SceneCanvas look="black" edge="up" seed={5} />
    <div className="ui-content g-wrap">
      <SceneTitle title="Experience" tape="The story so far" />
      <ol className="g-jobs">
        {experiences.map((job, i) => {
          const [from, to] = job.period.split(' - ');
          return (
            <li key={job.company} style={{ '--job': JOB_COLOURS[i % JOB_COLOURS.length], '--i': i } as React.CSSProperties}>
              <p className="g-dates"><b>{from}</b><i aria-hidden="true" /><span className="sr-only"> to </span><b>{to}</b></p>
              <h3><NamePlate text={job.role} /></h3>
              <div className="g-panel g-job">
                {to === 'Present' && <span className="g-now" aria-hidden="true"><b>Now!</b></span>}
                <p className="g-job-company">{job.company}</p>
                {job.description.length > 0 && <ul>{job.description.map(line => <li key={line}>{line}</li>)}</ul>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  </>
);

const Education: React.FC = () => {
  const disc = useRef<HTMLDivElement>(null);
  const [grade, unit] = education.gpa.split(' ');
  return (
    <>
      <SceneCanvas look="red" edge="down" seed={8} anchor={disc} anchorShare={0.5} rings />
      <div className="ui-content g-wrap">
        <SceneTitle title="Education" tape="After school" />
        <div className="g-school">
          <div ref={disc} className="g-grade"><Ink text={grade} face="title" /><span>{unit}</span></div>
          <div className="g-school-card">
            <h3><NamePlate text={education.university.split(',')[0]} /></h3>
            <div className="g-panel g-degree">
              <p className="g-degree-name">{education.degree}</p>
              <p className="g-degree-program">{education.program}</p>
              <p className="g-degree-foot"><span>{education.university.split(',').slice(1).join(',').trim()}</span><span>{education.period}</span></p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

const Board: React.FC<{ title: string; items: string[]; side: 'left' | 'right' }> = ({ title, items, side }) => (
  <div className={`g-board g-board-${side}`}>
    <h3>{title}</h3>
    <ul>{items.map((item, i) => <li key={item} style={{ '--i': i } as React.CSSProperties}><span>{item}</span></li>)}</ul>
  </div>
);

const Skills: React.FC = () => (
  <>
    <SceneCanvas look="blue" edge="up" seed={11} />
    <div className="ui-content g-wrap">
      <SceneTitle title="Skills" tape="Technical skills" />
      <div className="g-boards">
        <Board title="Languages" items={skills.languages} side="left" />
        <Board title="Frameworks & Tools" items={skills.frameworksAndTools} side="right" />
      </div>
    </div>
  </>
);

const TAPES = [
  { role: 'Email', name: 'evanchen0609@gmail.com', href: 'mailto:evanchen0609@gmail.com', Icon: MailIcon },
  { role: 'GitHub', name: 'EvanDongChen', href: 'https://github.com/evandongchen', Icon: GitHubIcon },
  { role: 'LinkedIn', name: 'evandongchen', href: 'https://www.linkedin.com/in/evandongchen/', Icon: LinkedInIcon },
];

/** The credits: rain, wires, and the ways to get in touch on strips of tape. */
const Contact: React.FC = () => (
  <>
    <SceneCanvas look="night" edge="down" seed={3} />
    <div className="ui-content g-credits">
      <div className="g-wrap">
        <SceneTitle title="Get In Touch" tape="To be continued" />
        <p className="g-credits-note">I'm always open to new opportunities and collaborations. Feel free to reach out!</p>
      </div>
      <div className="g-tapes">
        {TAPES.map(({ role, name, href, Icon }, i) => (
          <a
            key={role}
            href={href}
            style={{ '--i': i } as React.CSSProperties}
            {...(href.startsWith('mailto') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
          >
            <span><Icon className="g-tape-icon" /><small>{role}</small><em aria-hidden="true">/</em>{name}</span>
          </a>
        ))}
      </div>
      <footer>&copy; 2026 Evan Chen. All rights reserved.</footer>
    </div>
  </>
);

interface Props {
  /** Whether the page has been uncovered, so the title screen can make its entrance. */
  live: boolean;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  filteredProjects: Project[];
}

/** The portfolio, staged as a game's opening: a title screen, then a scene in its own colours for each section. */
const GoldenContent: React.FC<Props> = ({ live, ...listings }) => (
  <>
    <GoldenHeader />
    <main>
      <Scene id="home"><GoldenHero live={live} /></Scene>
      <Scene id="projects"><TvListings {...listings} /></Scene>
      <Scene id="experience"><Experience /></Scene>
      <Scene id="education"><Education /></Scene>
      <Scene id="skills"><Skills /></Scene>
      <Scene id="contact"><Contact /></Scene>
    </main>
  </>
);

export default React.memo(GoldenContent);
