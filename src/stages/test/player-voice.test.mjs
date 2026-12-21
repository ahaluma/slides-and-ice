// The sex in the child's profile sets the voice of the player's character.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { voiceOf, playerVoice, choosePlayerVoice, PLAYER_PITCH, OWN_PITCH } from '../src/stage/voices.js';
import { Speaker } from '../src/stage/speech.js';
import { PICKABLE } from '../content/characters.js';

test("the player's character speaks high for a girl, low for a boy, with its own rate; without a sex, its own voice", () => {
  for (const c of PICKABLE) {
    assert.deepEqual(playerVoice(c, null), voiceOf(c));
    assert.equal(playerVoice(c, 'girl').pitch, PLAYER_PITCH.girl);
    assert.equal(playerVoice(c, 'boy').pitch, PLAYER_PITCH.boy);
    assert.equal(playerVoice(c, 'girl').rate, voiceOf(c).rate);
    assert.equal(playerVoice(c, 'boy', true).pitch, OWN_PITCH.boy);
  }
});

test('a female or male device voice is found by its name; "female" is never a boy', () => {
  const voices = [
    { name: 'Google UK English Female', lang: 'en-GB', localService: false },
    { name: 'Google UK English Male', lang: 'en-GB', localService: false },
    { name: 'Daniel', lang: 'en-GB', localService: true },
    { name: 'Samantha', lang: 'en-US', localService: true },
    { name: 'Anna', lang: 'de-DE', localService: true },
  ];
  assert.equal(choosePlayerVoice(voices, 'girl').name, 'Samantha');
  assert.equal(choosePlayerVoice(voices, 'boy').name, 'Daniel');
  assert.equal(
    choosePlayerVoice(
      voices.filter((v) => !v.localService),
      'boy',
    ).name,
    'Google UK English Male',
  );
  assert.equal(choosePlayerVoice(voices, null), null);
  assert.equal(choosePlayerVoice([{ name: 'Google UK English Female', lang: 'en-GB' }], 'boy'), null);
});

test("the speaker uses the child's voice only for the player's character", async () => {
  const s = new Speaker({ tempo: 0.001, mute: true, player: 'fox', sex: 'girl', synth: { getVoices: () => [] } });
  await s.speak('fox', 'Hello.');
  await s.speak('bear', 'Hello.');
  assert.equal(s.log[0].pitch, PLAYER_PITCH.girl);
  assert.equal(s.log[1].pitch, voiceOf('bear').pitch);
  const none = new Speaker({ tempo: 0.001, mute: true, player: 'fox', synth: { getVoices: () => [] } });
  await none.speak('fox', 'Hello.');
  assert.equal(none.log[0].pitch, voiceOf('fox').pitch);
});
