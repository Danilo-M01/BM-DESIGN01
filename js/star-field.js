(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Set();
  const update = () => {
    const dialog = document.querySelector('dialog[open]');
    document.querySelectorAll('.star-field').forEach(video => {
      if (document.hidden || motion.matches || (dialog && !dialog.contains(video)) || !visible.has(video.parentElement)) {
        video.pause();
        return;
      }
      if (!video.hasAttribute('src')) video.src = 'media/stars-smooth.mp4';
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
  const dialogs = new MutationObserver(update);
  document.querySelectorAll('dialog').forEach(d => dialogs.observe(d, {attributeFilter:['open']}));
  motion.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
})();
