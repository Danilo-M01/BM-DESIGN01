(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Set();
  const update = () => {
    document.querySelectorAll('.star-field').forEach(video => {
      if (document.hidden || motion.matches || !visible.has(video.parentElement)) {
        video.pause();
        return;
      }
      if (!video.hasAttribute('src')) video.src = 'media/stars.mp4';
      video.muted = true;
      if (video.paused) video.play().catch(() => {});
    });
  };
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    update();
  });
  document.querySelectorAll('.star-field').forEach(v => observer.observe(v.parentElement));
  motion.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
})();
