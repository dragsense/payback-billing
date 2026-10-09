/**
 * Scroll the page's own scroller (`<main>`) to a section.
 *
 * Not `scrollIntoView`: that also shifts the clipped layout boxes around the
 * page, which squeezes the whole shell.
 */
export function scrollToSection(from: Element, sectionId: string): void {
  const scroller = from.closest("main");
  const target = document.getElementById(sectionId);
  if (!scroller || !target) return;
  scroller.scrollTo({
    top:
      scroller.scrollTop +
      target.getBoundingClientRect().top -
      scroller.getBoundingClientRect().top -
      16,
    behavior: "smooth",
  });
}
