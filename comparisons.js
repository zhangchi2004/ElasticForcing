'use strict';
(() => {
  const section = document.querySelector('#comparison');
  if (!section) return;
  const toggleAll = section.querySelector('.comparisons-toggle');
  let globallyPaused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const format = time => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`;
  function updateGlobalControl() {
    toggleAll.textContent = globallyPaused ? 'Play all' : 'Pause all';
    toggleAll.setAttribute('aria-pressed', String(globallyPaused));
  }
  const states = [...section.querySelectorAll('.comparison-pair')].map(pair => {
    const videos = [...pair.querySelectorAll('video')];
    const button = pair.querySelector('.pair-play');
    const seek = pair.querySelector('.pair-seek');
    const output = pair.querySelector('.pair-time');
    const status = pair.querySelector('.pair-status');
    const title = pair.querySelector('h4').textContent;
    let visible = false, userPaused = false, running = false, resuming = false;
    let frame = 0, request = 0;
    // A shared timeline keeps the pair aligned; individual native controls would bypass it.
    videos.forEach(video => { video.controls = false; video.loop = false; video.muted = true; });
    function load() {
      videos.forEach(video => {
        if (!video.getAttribute('src')) {
          video.src = video.dataset.src;
          video.preload = 'auto';
          video.load();
        }
      });
    }
    function duration() {
      return Math.min(...videos.map(video => Number.isFinite(video.duration) ? video.duration : Infinity));
    }
    function updateControl() {
      button.textContent = running ? 'Pause both' : 'Play both';
      button.setAttribute('aria-label', `${running ? 'Pause' : 'Play'} both videos: ${title}`);
      button.setAttribute('aria-pressed', String(running));
    }
    function updateTimeline() {
      const time = videos[0].currentTime;
      const end = duration();
      seek.value = Number.isFinite(end) && end > 0 ? Math.round(time / end * 1000) : 0;
      output.value = format(time);
    }
    function pause() {
      running = false; resuming = false; request++;
      cancelAnimationFrame(frame);
      videos.forEach(video => video.pause());
      updateControl();
    }
    async function resumeStreams() {
      if (resuming || !running) return;
      resuming = true;
      const token = request;
      try {
        await Promise.all(videos.map(video => video.play()));
      } catch (error) {
        if (token === request && error.name !== 'AbortError') {
          pause(); userPaused = true;
          status.textContent = 'Playback could not start. Select Play both to retry.';
        }
      } finally {
        if (token === request) resuming = false;
        if (!running) videos.forEach(video => video.pause());
      }
    }
    function tick() {
      if (!running) return;
      const time = videos[0].currentTime, end = duration();
      if (Number.isFinite(end) && (time >= end - .04 || videos.some(video => video.ended))) {
        videos.forEach(video => { video.pause(); video.currentTime = 0; });
      } else if (videos.some(video => video.readyState < 3)) {
        // Buffer as a pair, so neither method gains a head start on a slow connection.
        videos.forEach(video => video.pause());
      } else {
        if (Math.abs(videos[1].currentTime - time) > .12) videos[1].currentTime = time;
        if (videos.some(video => video.paused)) void resumeStreams();
      }
      updateTimeline();
      frame = requestAnimationFrame(tick);
    }
    function play() {
      if (running) return;
      load(); status.textContent = ''; running = true; request++;
      if (videos.some(video => video.ended) || videos[0].currentTime >= duration() - .04) {
        videos.forEach(video => { video.currentTime = 0; });
      }
      updateControl();
      void resumeStreams();
      frame = requestAnimationFrame(tick);
    }
    function reconcile() {
      if (visible && !userPaused && !globallyPaused && !document.hidden) play();
      else pause();
    }
    function restart() {
      const wasRunning = running;
      pause();
      videos.forEach(video => { if (video.getAttribute('src')) video.currentTime = 0; });
      updateTimeline();
      if (wasRunning) play();
    }
    button.addEventListener('click', () => {
      if (running) { userPaused = true; pause(); }
      else { userPaused = false; play(); }
    });
    pair.querySelector('.pair-restart').addEventListener('click', restart);
    seek.addEventListener('input', () => {
      const time = Number(seek.value) / 1000 * duration();
      userPaused = true; pause(); load();
      if (Number.isFinite(time)) videos.forEach(video => { video.currentTime = time; });
      updateTimeline();
    });
    videos.forEach(video => video.addEventListener('error', () => {
      pause(); userPaused = true;
      status.textContent = 'This video could not load. Please check your connection and reload the page.';
    }));
    updateControl();
    return { pair, reconcile, restart, pause,
      setVisible(value) { visible = value; reconcile(); },
      resetUserPause() { userPaused = false; }
    };
  });
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => states.find(state => state.pair === entry.target).setVisible(entry.isIntersecting));
  }, { rootMargin: '100px 0px', threshold: 0 });
  states.forEach(state => observer.observe(state.pair));
  toggleAll.addEventListener('click', () => {
    globallyPaused = !globallyPaused;
    states.forEach(state => { state.resetUserPause(); state.reconcile(); });
    updateGlobalControl();
  });
  section.querySelector('.comparisons-restart').addEventListener('click', () => states.forEach(state => state.restart()));
  document.addEventListener('visibilitychange', () => states.forEach(state => state.reconcile()));
  updateGlobalControl();
})();
