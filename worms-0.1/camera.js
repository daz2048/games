(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WormsCamera = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function follow(camera, subject, worldWidth, worldHeight, elapsed, targetZoom) {
    const blend = 1 - Math.exp(-elapsed * 5);
    camera.zoom += (targetZoom - camera.zoom) * blend;
    const width = worldWidth / camera.zoom;
    const height = worldHeight / camera.zoom;
    const targetX = clamp(subject.x - width / 2, 0, worldWidth - width);
    const targetY = clamp(subject.y - height * 0.53, 0, worldHeight - height);
    const marginX = Math.min(60, width / 4);
    const marginY = Math.min(45, height / 4);
    const subjectX = clamp(subject.x, marginX, worldWidth - marginX);
    const subjectY = clamp(subject.y, marginY, worldHeight - marginY);
    camera.x = clamp(camera.x + (targetX - camera.x) * blend,
      Math.max(0, subjectX - width + marginX), Math.min(worldWidth - width, subjectX - marginX));
    camera.y = clamp(camera.y + (targetY - camera.y) * blend,
      Math.max(0, subjectY - height + marginY), Math.min(worldHeight - height, subjectY - marginY));
  }

  return { follow };
});
