import assert from 'node:assert/strict';
import test from 'node:test';

import {
  computeImageResizeAction,
  formatFileSize,
  formatMediaDuration,
  normalizePickerDurationSeconds,
  resolveMediaFileName,
  resolveMediaMimeType,
  validateSelectedMedia,
} from '../src/services/phase4-helpers.ts';

test('formatFileSize formats bytes, KB and MB cleanly in pt-BR', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(320 * 1024), '320 KB');
  assert.equal(formatFileSize(2.5 * 1024 * 1024), '2,5 MB');
  assert.equal(formatFileSize(null), '0 KB');
});

test('formatMediaDuration formats seconds as M:SS', () => {
  assert.equal(formatMediaDuration(0), '0:00');
  assert.equal(formatMediaDuration(7), '0:07');
  assert.equal(formatMediaDuration(95), '1:35');
  assert.equal(formatMediaDuration(180), '3:00');
});

test('normalizePickerDurationSeconds converts picker milliseconds to whole seconds', () => {
  assert.equal(normalizePickerDurationSeconds(95400), 95);
  assert.equal(normalizePickerDurationSeconds(400), 1);
  assert.equal(normalizePickerDurationSeconds(0), null);
  assert.equal(normalizePickerDurationSeconds(null), null);
});

test('computeImageResizeAction respects max 1920px on longest edge', () => {
  assert.deepEqual(computeImageResizeAction(4000, 3000), { width: 1920 });
  assert.deepEqual(computeImageResizeAction(2000, 3600), { height: 1920 });
  assert.equal(computeImageResizeAction(1600, 1200), null);
});

test('validateSelectedMedia enforces image 5MB and video 50MB limits with 3min warning', () => {
  assert.equal(
    validateSelectedMedia({ mediaType: 'IMAGE', fileSizeBytes: 400 * 1024 }).valid,
    true,
  );
  assert.equal(
    validateSelectedMedia({ mediaType: 'IMAGE', fileSizeBytes: 6 * 1024 * 1024 }).valid,
    false,
  );
  assert.equal(
    validateSelectedMedia({ mediaType: 'VIDEO', fileSizeBytes: 51 * 1024 * 1024 }).valid,
    false,
  );

  const longVideo = validateSelectedMedia({
    mediaType: 'VIDEO',
    fileSizeBytes: 25 * 1024 * 1024,
    durationSeconds: 215,
  });
  assert.equal(longVideo.valid, true);
  assert.ok(longVideo.warning);
});

test('resolveMediaMimeType and resolveMediaFileName handle mobile picker fallbacks', () => {
  assert.equal(resolveMediaMimeType('image/jpg', 'photo.jpg', 'IMAGE'), 'image/jpeg');
  assert.equal(
    resolveMediaMimeType('application/octet-stream', 'file:///tmp/technique.mov', 'VIDEO'),
    'video/quicktime',
  );
  assert.equal(
    resolveMediaFileName('file:///cache/abc123', 'VIDEO', 'video/mp4'),
    'class-video.mp4',
  );
  assert.equal(
    resolveMediaFileName('file:///cache/equipe.jpg?v=1', 'IMAGE', 'image/jpeg'),
    'equipe.jpg',
  );
});
