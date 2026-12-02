const MAX_THUMBNAIL_REQUESTS = 3;
const THUMBNAIL_SETTLE_MS = 150;

/* Nur sichtbare Vorschaubilder laden; Wiedergabestart kann die Warteschlange pausieren. */
export function observeThumbnails(images, load, paused) {
  const requests = new Map();
  const queued = new Set();
  let settleTimer;
  let disposed = false;

  const loadQueued = () => {
    if (disposed || paused || settleTimer) return;
    for (const image of queued) {
      if (requests.size >= MAX_THUMBNAIL_REQUESTS) return;
      if (requests.has(image)) continue;
      queued.delete(image);
      const controller = new AbortController();
      requests.set(image, controller);
      load(image, controller.signal).finally(() => {
        requests.delete(image);
        loadQueued();
      });
    }
  };

  const schedule = () => {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      settleTimer = null;
      loadQueued();
    }, THUMBNAIL_SETTLE_MS);
  };

  const observer = new IntersectionObserver((entries) => {
    if (disposed) return;
    for (const { target, isIntersecting } of entries) {
      const request = requests.get(target);
      if (!isIntersecting) {
        queued.delete(target);
        request?.abort();
      } else if (!target.hasAttribute('src') && (!request || request.signal.aborted)) {
        queued.add(target);
      }
    }
    schedule();
  });
  images.forEach((image) => observer.observe(image));

  return {
    pause() {
      paused = true;
      for (const [image, request] of requests) {
        if (!request.signal.aborted) queued.add(image);
        request.abort();
      }
    },
    resume() {
      paused = false;
      schedule();
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      clearTimeout(settleTimer);
      requests.forEach((request) => request.abort());
    },
  };
}
