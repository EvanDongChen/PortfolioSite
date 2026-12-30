import React, { useCallback, useEffect, useState } from 'react';
import Scene from '../Scene';
import Backdrop from './Backdrop';
import CutIn from './CutIn';
import HeistHeader from './HeistHeader';
import HeistHero from './HeistHero';
import { Tear } from './Paper';
import Projects from './Projects';
import { Contact, Education, Experience, Skills } from './Sections';

/** With the third eye open the page goes dark, but for what can be pressed. */
const useThirdEye = () => {
  const [eye, setEye] = useState(false);
  const [blinks, setBlinks] = useState(0);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('third-eye', eye);
    return () => root.classList.remove('third-eye');
  }, [eye]);
  return { eye, blinks, toggle: useCallback(() => { setEye(e => !e); setBlinks(n => n + 1); }, []) };
};

/** The portfolio, laid out like a heist: red, black and white, all of it cut out with scissors. */
const HeistContent: React.FC<{ live: boolean }> = ({ live }) => {
  const { eye, blinks, toggle } = useThirdEye();
  return (
    <>
      <HeistHeader eye={eye} onEye={toggle} />
      {blinks > 0 && <i key={blinks} className="h-blink" aria-hidden="true" />}
      <main>
        <Scene id="home" className="h-section h-home">
          <Backdrop set="home" behind=".h-ink" eye={eye} />
          <HeistHero live={live} />
        </Scene>
        <Scene id="projects" className="h-section h-projects"><Backdrop set="projects" behind=".h-pile" eye={eye} /><Tear /><Projects /></Scene>
        <Scene id="experience" className="h-section h-experience"><Backdrop set="experience" eye={eye} /><Tear /><Experience /></Scene>
        <Scene id="education" className="h-section h-education"><Backdrop set="education" behind=".h-rank" eye={eye} /><Tear /><Education /></Scene>
        <Scene id="skills" className="h-section h-skills"><Backdrop set="skills" behind=".h-skill-star" eye={eye} /><Tear /><Skills /></Scene>
        <Scene id="contact" className="h-section h-contact"><Backdrop set="contact" eye={eye} /><Tear /><Contact /></Scene>
      </main>
      <CutIn />
    </>
  );
};

export default React.memo(HeistContent);
