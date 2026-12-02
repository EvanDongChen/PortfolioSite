import React, { useCallback, useMemo, useRef, useState } from 'react';
import Header from './Header';
import Section from './Section';
import ProjectCard from './ProjectCard';
import ProjectTile from './ProjectTile';
import ProjectModal from './ProjectModal';
import SandDune from './SandDune';
import ProfilePhoto from './ProfilePhoto';
import { GitHubIcon, LinkedInIcon, MailIcon, SearchIcon } from './Icons';
import { Project, Experience, Education } from '../types';
import { track } from '../lib/analytics';

interface PortfolioContentProps {
  theme: string;
  colors: any;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  filteredProjects: Project[];
  experiences: Experience[];
  education: Education;
  skills: { languages: string[]; frameworksAndTools: string[] };
  showSandDune?: boolean;
  /** Extra hero content shown above the social links. */
  heroExtra?: React.ReactNode;
}

const PortfolioContent: React.FC<PortfolioContentProps> = ({
  theme, colors, searchTerm, setSearchTerm, filteredProjects, experiences, education, skills, showSandDune = true, heroExtra
}) => {
  const featuredProjects = useMemo(() => filteredProjects.filter(p => p.featured), [filteredProjects]);
  const otherProjects = useMemo(() => filteredProjects.filter(p => !p.featured), [filteredProjects]);

  const [openTitle, setOpenTitle] = useState<string | null>(null);
  const modalTriggerRef = useRef<HTMLButtonElement | null>(null);
  const openIndex = openTitle === null ? -1 : otherProjects.findIndex(p => p.title === openTitle);

  const openProject = useCallback((title: string, trigger: HTMLButtonElement) => {
    modalTriggerRef.current = trigger;
    setOpenTitle(title);
    track(`project/${title}`, `Opened project: ${title}`);
  }, []);

  const closeProject = useCallback(() => {
    setOpenTitle(null);
    modalTriggerRef.current?.focus();
  }, []);

  const isSearching = searchTerm.trim().length > 0;

  return (
    <div className="ui-content relative z-10">
      <Header />
      {/* Extra left padding below lg clears the fixed left-side button
          stack (tank/grab/census/love/food), which sits at the same
          bottom-left screen position regardless of scroll -- desktop
          already has enough natural side margin to clear it. */}
      <main className="container mx-auto pl-24 pr-6 md:pl-28 md:pr-10 lg:px-10">
        <Section id="home" className="min-h-screen flex flex-col justify-center items-center text-center">
          <ProfilePhoto />
          <h1 className={`hero-name text-5xl md:text-7xl lg:text-8xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r ${colors.heroGradient} animate-fade-in-down`}>
            Evan Chen
          </h1>
          <p className={`hero-tagline mt-4 text-xl md:text-2xl lg:text-3xl ${colors.highlightStrong} max-w-3xl animate-fade-in-up`}>
            Computer Science Student & Developer
          </p>
          <p className={`mt-6 text-lg ${colors.textLighter} max-w-3xl animate-fade-in-up delay-200`}>
            A passionate CS student with experience in full-stack development, object-oriented programming, and game development. Check out my projects to see how I'm growing as a developer! I also love drawing, check out{' '}
            <a
              href="https://www.instagram.com/hangyodonevantures/"
              target="_blank"
              rel="noopener noreferrer"
              className={`font-semibold underline underline-offset-2 hover:text-white transition-colors ${colors.highlight}`}
            >
              my art
            </a>
            .
          </p>
          {heroExtra}
          <div className={`hero-links mt-8 flex flex-wrap justify-center items-center gap-x-6 gap-y-4 ${colors.highlightStrong}`}>
            <a href="https://github.com/evandongchen" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-white transition-colors">
              <GitHubIcon className="w-6 h-6" /> GitHub
            </a>
            <span className={`${theme === 'underwater' ? 'text-cyan-400/50' : 'text-emerald-400/40'}`}>•</span>
            <a href="https://www.linkedin.com/in/evandongchen/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-white transition-colors">
              <LinkedInIcon className="w-6 h-6" /> LinkedIn
            </a>
            <span className={`${theme === 'underwater' ? 'text-cyan-400/50' : 'text-emerald-400/40'}`}>•</span>
            <a href="mailto:evanchen0609@gmail.com" className="flex items-center gap-2 hover:text-white transition-colors">
              <MailIcon className="w-6 h-6" /> evanchen0609@gmail.com
            </a>
          </div>
        </Section>

        <Section id="experience" className="py-20">
          <h2 className="section-title text-4xl font-bold text-center mb-12">Experience</h2>
          <div className="relative max-w-3xl mx-auto px-4">
            <div className={`timeline-line absolute h-full w-1 ${colors.timeline} left-4 transform -translate-x-1/2`}></div>
            {experiences.map((exp, index) => (
              <div key={index} className="mb-12 pl-10 relative">
                <div className={`timeline-dot absolute -left-2 top-1 w-5 h-5 ${colors.timelineDot} rounded-full border-4 ${colors.timelineDotBorder}`}></div>
                <div className={`content-card ${colors.cardBg} backdrop-blur-md rounded-xl shadow-lg border ${colors.border} p-6`}>
                  <p className={`period-badge absolute -top-4 left-12 ${colors.periodBg} px-3 py-1 text-sm font-semibold ${colors.highlightStrong} rounded-full`}>{exp.period}</p>
                  <h3 className={`text-xl font-bold ${colors.highlightStrong} mb-1`}>{exp.role}</h3>
                  <p className={`font-semibold ${colors.highlight} mb-3`}>{exp.company}</p>
                  <ul className={`list-disc list-inside ${colors.textLighter} space-y-1`}>
                    {exp.description.map((desc, i) => (
                      <li key={i} className="text-sm leading-relaxed">{desc}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section id="education" className="py-20">
          <h2 className="section-title text-4xl font-bold text-center mb-12">Education</h2>
          <div className={`content-card ${colors.cardBg} backdrop-blur-md rounded-xl shadow-lg border ${colors.border} p-8 text-center max-w-3xl mx-auto`}>
            <h3 className={`text-2xl font-bold ${colors.highlightStrong}`}>{education.degree}</h3>
            <p className={`text-xl ${colors.highlight} mt-1`}>{education.program}</p>
            <p className={`text-lg ${colors.textLighter} mt-4`}>{education.university}</p>
            <div className={`flex justify-center items-center gap-6 mt-4 ${colors.highlightStrong}/80`}>
              <span>{education.period}</span>
              <span className={`${theme === 'underwater' ? 'text-cyan-400/50' : 'text-emerald-400/40'}`}>•</span>
              <span>{education.gpa}</span>
            </div>
          </div>
        </Section>

        <Section id="skills" className="py-20">
          <h2 className="section-title text-4xl font-bold text-center mb-12">Technical Skills</h2>
          <div className={`content-card ${colors.cardBg} backdrop-blur-md rounded-xl shadow-lg border ${colors.border} p-8 max-w-4xl mx-auto`}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-10">
              <div>
                <h3 className={`card-heading text-xl font-semibold ${colors.highlightStrong} mb-4 text-center border-b ${colors.border} pb-2`}>Languages</h3>
                <div className="flex flex-wrap justify-center gap-3">
                  {skills.languages.map(lang => (
                    <span key={lang} className={`skill-tag ${colors.tagBg} ${colors.highlightStrong} font-medium px-3 py-1 text-sm rounded-full transition-all duration-300 ${colors.tagHoverBg} hover:scale-105`}>
                      {lang}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <h3 className={`card-heading text-xl font-semibold ${colors.highlightStrong} mb-4 text-center border-b ${colors.border} pb-2`}>Frameworks & Tools</h3>
                <div className="flex flex-wrap justify-center gap-3">
                  {skills.frameworksAndTools.map(tool => (
                    <span key={tool} className={`skill-tag ${colors.toolTagBg} ${colors.highlightStrong} font-medium px-3 py-1 text-sm rounded-full transition-all duration-300 ${colors.toolTagHoverBg} hover:scale-105`}>
                      {tool}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Section>

        <Section id="projects" className="py-20">
          <h2 className="section-title text-4xl font-bold text-center mb-12">Projects</h2>
          <div className="max-w-xl mx-auto mb-10 px-4">
            <div className="relative">
              <input
                type="text"
                placeholder="Search projects by title, tag, or technology..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className={`search-input w-full ${colors.searchBg} border ${colors.searchBorder} rounded-full py-3 pl-5 pr-12 text-white ${colors.searchPlaceholder} focus:outline-none focus:ring-2 ${colors.searchRing} transition-all`}
                aria-label="Search projects"
              />
              <div className="absolute inset-y-0 right-0 flex items-center pr-5 pointer-events-none">
                <SearchIcon className={`w-5 h-5 ${colors.highlightStrong}/70`} />
              </div>
            </div>
          </div>
          {filteredProjects.length === 0 ? (
            <div className="text-center">
              <p className={`${colors.highlightStrong} mb-4`}>No projects found matching "{searchTerm}".</p>
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className={`text-sm underline underline-offset-4 ${colors.highlightStrong} hover:text-white transition-colors`}
              >
                Clear search
              </button>
            </div>
          ) : (
            <>
              {featuredProjects.length > 0 && (
                <div className="mb-14">
                  {!isSearching && (
                    <h3 className={`eyebrow text-sm font-semibold uppercase tracking-[0.2em] mb-5 ${colors.highlightStrong}`}>
                      Featured
                    </h3>
                  )}
                  <div className="featured-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {featuredProjects.map(project => (
                      <ProjectCard key={project.title} project={project} />
                    ))}
                  </div>
                </div>
              )}

              {otherProjects.length > 0 && (
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
                    <h3 className={`eyebrow text-sm font-semibold uppercase tracking-[0.2em] ${colors.highlightStrong}`}>
                      {isSearching ? 'Results' : 'More Projects'}
                      <span className="ml-2 opacity-60 normal-case tracking-normal">({otherProjects.length})</span>
                    </h3>
                    <p className={`text-sm ${colors.text} opacity-70`}>Click any project for details</p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5">
                    {otherProjects.map(project => (
                      <ProjectTile
                        key={project.title}
                        project={project}
                        onOpen={(trigger) => openProject(project.title, trigger)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </Section>

        {openIndex >= 0 && (
          <ProjectModal
            projects={otherProjects}
            index={openIndex}
            onClose={closeProject}
            onNavigate={(i) => setOpenTitle(otherProjects[i].title)}
          />
        )}

        <Section id="contact" className="py-20 text-center">
          <h2 className="section-title text-4xl font-bold mb-4">Get In Touch</h2>
          <p className={`text-xl ${colors.text} mb-8 max-w-2xl mx-auto`}>
            I'm always open to new opportunities and collaborations. Feel free to reach out!
          </p>
          <div className="flex justify-center items-center space-x-8">
            <a href="mailto:evanchen0609@gmail.com" className={`contact-icon ${colors.contactIcon} hover:text-white transition-colors duration-300 transform hover:scale-110`}>
              <MailIcon className="w-10 h-10" />
            </a>
            <a href="https://github.com/evandongchen" target="_blank" rel="noopener noreferrer" className={`contact-icon ${colors.contactIcon} hover:text-white transition-colors duration-300 transform hover:scale-110`}>
              <GitHubIcon className="w-10 h-10" />
            </a>
            <a href="https://www.linkedin.com/in/evandongchen/" target="_blank" rel="noopener noreferrer" className={`contact-icon ${colors.contactIcon} hover:text-white transition-colors duration-300 transform hover:scale-110`}>
              <LinkedInIcon className="w-10 h-10" />
            </a>
          </div>
        </Section>
      </main>

      <footer className="relative text-center pt-20 pb-6 overflow-hidden">
        {theme === 'underwater' && showSandDune && <SandDune />}
        <div className="relative z-10">
          <p className="footer-note text-white">&copy; 2026 Evan Chen. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default React.memo(PortfolioContent);
