/**
 * How far below its resting place the opening section is just now: it slides up a
 * little as it fades in (see Section.tsx). Worlds keep clear of its words, so they
 * take this off to measure where the words will be rather than where they are.
 */
export const heroSlide = () => {
  const home = document.getElementById('home');
  const transform = home ? getComputedStyle(home).transform : 'none';
  return transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42;
};
