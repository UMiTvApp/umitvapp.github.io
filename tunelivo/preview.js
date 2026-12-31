const video = document.querySelector('video');
const play = document.querySelector('#play');
const error = document.querySelector('[role=alert]');
const promptDialog = document.querySelector('#download');
for (const link of document.querySelectorAll('[data-store]')) {
  const url = landing[link.dataset.store]?.trim() || link.getAttribute('href');
  if (url) link.href = url;
  else {
    link.setAttribute('aria-disabled','true');
    link.querySelector('small').hidden = false;
  }
}

video.poster = landing.poster;
video.src = landing.video;
let active = false;
let frame, timeout;
const progress = document.querySelector('section progress');
function buffering(waiting) {
  clearTimeout(timeout);
  progress.hidden = !waiting;
  if (waiting) {
    timeout = setTimeout(() => {
      if (active && !document.hidden && video.readyState < 3) stopPreview(true);
    }, 45000);
  }
}
video.onprogress = () => {
  if (active && !progress.hidden) buffering(true);
};
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && active && !progress.hidden) buffering(true);
});
video.onwaiting = () => { if (active) buffering(true); };
video.onplaying = () => buffering(false);
video.addEventListener('timeupdate', () => {
  if (active && !video.paused && video.readyState >= 3) buffering(false);
});
video.onclick = () => {
  if (!active) play.click();
  else if (video.paused) video.play().catch(() => stopPreview(true));
};
function stopPreview(failed = false) {
  if (!active) return;
  active = false;
  buffering(false);
  cancelAnimationFrame(frame);
  video.pause();
  error.hidden = !failed;
  if (failed) resetPreview();
  else if (!promptDialog.open) promptDialog.showModal();
}
function checkTime() {
  if (video.currentTime >= 10) stopPreview();
  else if (active) frame = requestAnimationFrame(checkTime);
}
function resetPreview() {
  video.poster = landing.poster;
  video.load();
  play.hidden = false;
  play.focus({preventScroll:true});
}
promptDialog.onclose = resetPreview;
video.ontimeupdate = () => {
  if (video.currentTime >= 10) stopPreview();
};
video.onended = () => stopPreview();
video.onerror = () => stopPreview(true);
play.onclick = async () => {
  if (active) return;
  active = true;
  buffering(true);
  play.hidden = error.hidden = true;
  if (video.error) video.load();
  try {
    await video.play();
    if (!active) return;
    video.removeAttribute('poster');
    checkTime();
  } catch {
    stopPreview(true);
  }
};

document.querySelector('#film').textContent = landing.title;
const watch = document.querySelector('#watch');
watch.onclick = () => {
  if (!active) play.click();
};
video.addEventListener('playing', () => { watch.disabled = true; });
video.addEventListener('pause', () => { watch.disabled = false; });
