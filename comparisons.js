'use strict';
(() => {
  const section = document.querySelector('#comparison');
  const pairs = [...section.querySelectorAll('.comparison-pair')];
  const scenes = [...section.querySelectorAll('.scene-button')];
  const scales = [...section.querySelectorAll('.scale-picker button')];
  let active;
  const format = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const states = pairs.map(pair => {
    const videos = [...pair.querySelectorAll('video')];
    const button = pair.querySelector('.pair-play');
    const seek = pair.querySelector('.pair-seek');
    const output = pair.querySelector('.pair-time');
    const status = pair.querySelector('.pair-status');
    let running = false, frame = 0, playRequest = 0;
    function load() {
      videos.forEach(v => { if (!v.getAttribute('src')) { v.src = v.dataset.src; v.preload = 'metadata'; v.load(); } });
    }
    function duration() { return Math.min(...videos.map(v => v.duration || Infinity)); }
    function stop() {
      running = false; playRequest++; cancelAnimationFrame(frame);
      videos.forEach(v => v.pause()); button.textContent = 'Play both';
      button.setAttribute('aria-label', `Play both videos: ${pair.querySelector('h3').textContent}`);
    }
    function tick() {
      if (!running) return;
      const t = videos[0].currentTime, end = duration();
      if (Number.isFinite(end)) seek.value = Math.round(t / end * 1000);
      output.value = format(t);
      if (t >= end - .08 || videos.some(v => v.ended)) { stop(); return; }
      // Pause the faster stream while its partner buffers; avoid advancing a comparison alone.
      if (videos.some(v => v.readyState < 3)) { videos.forEach(v => v.pause()); }
      else {
        if (Math.abs(videos[1].currentTime - t) > .12) videos[1].currentTime = t;
        videos.forEach(v => { if (v.paused) v.play().catch(() => stop()); });
      }
      frame = requestAnimationFrame(tick);
    }
    async function play() {
      if (running) { stop(); return; }
      states.forEach(s => { if (s.pair !== pair) s.stop(); });
      load(); status.textContent = '';
      if (videos.some(v => v.ended) || videos[0].currentTime >= duration() - .08) videos.forEach(v => v.currentTime = 0);
      videos[1].currentTime = videos[0].currentTime;
      const request = ++playRequest;
      button.textContent = 'Loading…';
      try {
        await Promise.all(videos.map(v => v.play()));
        if (request !== playRequest) { videos.forEach(v => v.pause()); return; }
        running = true; button.textContent = 'Pause both';
        button.setAttribute('aria-label', `Pause both videos: ${pair.querySelector('h3').textContent}`);
        frame = requestAnimationFrame(tick);
      } catch (e) { stop(); if (e.name !== 'AbortError') status.textContent = 'Playback could not start. Use the video controls or try again.'; }
    }
    button.addEventListener('click', play);
    pair.querySelector('.pair-restart').addEventListener('click', () => {
      stop(); load(); videos.forEach(v => v.currentTime = 0); seek.value = 0; output.value = '0:00';
    });
    seek.addEventListener('input', () => {
      stop(); load(); const end = duration();
      if (Number.isFinite(end)) { videos.forEach(v => v.currentTime = Number(seek.value) / 1000 * end); output.value = format(videos[0].currentTime); }
    });
    videos.forEach(v => {
      v.addEventListener('error', () => { stop(); status.textContent = 'This video could not load. Please retry after checking your connection.'; });
      v.addEventListener('ended', stop);
    });
    return {pair, stop, load};
  });
  function selectScene(id) {
    states.forEach(s => { s.stop(); s.pair.hidden = s.pair.id !== id; });
    scenes.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.scene === id)));
    active = states.find(s => s.pair.id === id); active.load();
  }
  function selectScale(scale) {
    scales.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.scale === scale)));
    scenes.forEach(b => b.hidden = b.dataset.scale !== scale);
    selectScene(scenes.find(b => b.dataset.scale === scale).dataset.scene);
  }
  scales.forEach(b => b.addEventListener('click', () => selectScale(b.dataset.scale)));
  scenes.forEach(b => b.addEventListener('click', () => selectScene(b.dataset.scene)));
  document.addEventListener('visibilitychange', () => { if (document.hidden) states.forEach(s => s.stop()); });
  new IntersectionObserver(entries => { if (!entries[0].isIntersecting) states.forEach(s => s.stop()); }, {threshold:0}).observe(section);
  selectScale('1.3B');
})();
