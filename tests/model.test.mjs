import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENES, fixtures, activeScenes, sortedMoments, relationshipDays, relationshipMinutes, getMusicTracks, escapeHtml } from '../model.js';

test('both demo modes have all scroll sections and a favorite place', () => {
  assert.equal(SCENES.length, 17);
  for (const config of Object.values(fixtures)) {
    assert.equal(activeScenes(config).length, 17);
    assert.ok(config.favoritePlace.name);
    assert.ok(config.favoritePlace.image);
    assert.equal(config.topPlaces.length, 5);
    assert.ok(config.photos.length >= 8);
    assert.ok(config.videos.length > 0 && config.videos.length <= 3);
    assert.equal(getMusicTracks(config)[0].title, 'About You');
    assert.ok(getMusicTracks(config).length > 1);
    assert.equal(config.access.password, '123');
    assert.equal(config.access.enabled, false);
    assert.equal(config.access.hint, 'Makanan kesukaan aku?');
    assert.ok(config.videos.every(video => video.src.startsWith('https://cdn.for-you-always.my.id/')));
    assert.equal(config.sectionCopy.summary.song, 'OUR SONG');
    assert.ok(relationshipDays(config) > 0);
    assert.ok(relationshipMinutes(config) >= relationshipDays(config) * 1440);
    assert.ok(relationshipMinutes(config) < (relationshipDays(config) + 1) * 1440);
  }
});

test('a gift without videos omits only the video scene', () => {
  const config = structuredClone(fixtures.couple);
  config.videos = [];
  assert.equal(activeScenes(config).length, 16);
  assert.ok(!activeScenes(config).some(scene => scene.id === 'video'));
});
test('top places can be disabled without hiding favorite place', () => {
  const config = structuredClone(fixtures.couple);
  config.enabledScenes.topPlaces = false;
  assert.ok(activeScenes(config).some(scene => scene.id === 'place'));
  assert.ok(!activeScenes(config).some(scene => scene.id === 'topPlaces'));
  config.enabledScenes.topPlaces = true;
  config.topPlaces = [];
  assert.ok(!activeScenes(config).some(scene => scene.id === 'topPlaces'));
  assert.ok(activeScenes(config).some(scene => scene.id === 'place'));
});
test('access and each section are optional in gift config', () => {
  const config = structuredClone(fixtures.couple);
  config.access.enabled = false;
  config.enabledScenes = Object.fromEntries(SCENES.map(scene => [scene.id, scene.id === 'summary']));
  assert.deepEqual(activeScenes(config).map(scene => scene.id), ['summary']);
  config.musicTracks = [];
  assert.deepEqual(getMusicTracks(config), []);
});
test('every section can be selected alone without changing its content', () => {
  const c = structuredClone(fixtures.couple);
  for (const selected of SCENES) {
    c.enabledScenes = Object.fromEntries(SCENES.map(scene => [scene.id, scene.id === selected.id]));
    assert.deepEqual(activeScenes(c).map(scene => scene.id), [selected.id]);
    assert.ok(c.sectionCopy[selected.id]?.label);
  }
  assert.equal(c.favoritePlace.name, fixtures.couple.favoritePlace.name);
});
test('moment order follows the editor without mutating the draft and text escapes', () => {
  const c = structuredClone(fixtures.couple);
  c.moments.reverse();
  assert.equal(sortedMoments(c)[0].title, 'That golden hour');
  assert.equal(c.moments[0].title, 'That golden hour');
  assert.equal(escapeHtml('<img onerror="x">'), '&lt;img onerror=&quot;x&quot;&gt;');
});
test('unfinished Studio dates do not create NaN statistics', () => {
  const config = { ...fixtures.couple, startDate: '' };
  assert.equal(relationshipDays(config), 0);
  assert.equal(relationshipMinutes(config), 0);
});
