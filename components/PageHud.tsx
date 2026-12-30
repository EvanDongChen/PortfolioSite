import React, { useCallback, useState } from 'react';
import BackToTopButton from './BackToTopButton';
import HideUiButton from './HideUiButton';
import PerformanceButton from './PerformanceButton';
import PerformancePanel from './PerformancePanel';
import ThemeSwitch from './ThemeSwitch';

/** The fixed buttons down the right of a flat page, and the settings they open. */
const PageHud: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const toggle = useCallback(() => setIsOpen(open => !open), []);
  const close = useCallback(() => setIsOpen(false), []);
  return (
    <>
      <BackToTopButton />
      <PerformanceButton isOpen={isOpen} onToggle={toggle} />
      <PerformancePanel isOpen={isOpen} onClose={close} />
      <HideUiButton />
      <ThemeSwitch />
    </>
  );
};

export default React.memo(PageHud);
