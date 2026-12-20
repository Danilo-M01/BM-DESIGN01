(() => {
  const films = [...document.querySelectorAll('#work .work-films video')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0, visible = false;
  function update() {
    films.forEach((film, i) => {
      const active = i === current && visible && !document.hidden && !reduce.matches;
      film.classList.toggle('active', active);
      if (active) {
        film.muted = true;
        film.play().catch(() => {});
      } else film.pause();
    });
  }
  films.forEach((film, i) => film.addEventListener('ended', () => {
    if (i !== current) return;
    current = (i + 1) % films.length;
    update();
  }));
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(document.getElementById('work'));
  document.addEventListener('visibilitychange', update);
  reduce.addEventListener('change', update);
})();
