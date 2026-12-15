import test from 'node:test';
import assert from 'node:assert/strict';
import { createRound, isCorrect, originChoices, questions } from '../src/lib/names-quiz.ts';

test('the editable bank has distinct, sourced questions with complete origins', () => {
  assert.ok(questions.length > 0);
  assert.equal(new Set(questions.map((q) => q.id)).size, questions.length);
  for (const question of questions) {
    for (const field of ['id', 'name', 'context', 'explanation', 'sourceTitle']) {
      assert.ok(question[field]?.trim(), `${question.id}: missing ${field}`);
    }
    assert.equal(new URL(question.sourceUrl).protocol, 'https:');
    assert.equal(typeof question.isEponym, 'boolean');
    for (const origin of [question.personOrigin, question.otherOrigin]) {
      assert.ok(origin.title.trim(), `${question.id}: missing origin title`);
      assert.ok(origin.description.trim(), `${question.id}: missing origin description`);
    }
    assert.notEqual(question.personOrigin.title, question.otherOrigin.title);
    assert.ok(Number.isInteger(question.difficulty) && question.difficulty >= 1 && question.difficulty <= 5);
  }
  for (let level = 1; level <= 5; level++) {
    const tier = questions.filter((q) => q.difficulty === level);
    assert.ok(tier.length > 0);
    assert.ok(tier.some((q) => q.isEponym));
    assert.ok(tier.some((q) => !q.isEponym));
  }
});

test('origin choices can change sides without changing which story is correct', () => {
  for (const question of questions) {
    const first = originChoices(question, () => 0);
    const reversed = originChoices(question, () => 0.9);
    assert.deepEqual(first, [...reversed].reverse());
    for (const choices of [first, reversed]) {
      assert.equal(choices.length, 2);
      const correct = choices.filter((choice) => isCorrect({ question, choice: choice.isPerson }));
      assert.equal(correct.length, 1);
      assert.equal(correct[0].title, (question.isEponym ? question.personOrigin : question.otherOrigin).title);
    }
  }
});

test('full rounds and retries preserve the supplied JSON order regardless of difficulty', () => {
  const original = JSON.stringify(questions);
  assert.deepEqual(createRound(questions.length), questions);
  assert.deepEqual(createRound(100), questions);
  const customOrder = [questions.at(-1), questions[0], questions[20]];
  assert.deepEqual(createRound(customOrder.length, customOrder), customOrder);
  assert.equal(JSON.stringify(questions), original);
});

test('the short round uses explicit JSON flags and preserves their array order', () => {
  const short = questions.filter((q) => q.shortRound);
  assert.equal(short.length, 10);
  assert.deepEqual(createRound(10), short);
  const reversed = [...questions].reverse();
  assert.deepEqual(createRound(10, reversed), [...short].reverse());
});

test('short selections fill from the array when flags are absent or incomplete', () => {
  const bank = questions.slice(0, 4).map((question, index) => ({ ...question, shortRound: index === 3 }));
  assert.deepEqual(createRound(2, bank), [bank[0], bank[3]]);
  const unmarked = bank.map((question) => ({ ...question, shortRound: false }));
  assert.deepEqual(createRound(2, unmarked), unmarked.slice(0, 2));
  assert.deepEqual(createRound(10, []), []);
  assert.deepEqual(createRound(0), []);
  assert.deepEqual(createRound(-5), []);
  assert.equal(createRound(2.9).length, 2);
});

test('a skipped question never scores, including questions whose answer is no', () => {
  for (const question of questions) {
    assert.equal(isCorrect({ question, choice: question.isEponym }), true);
    assert.equal(isCorrect({ question, choice: !question.isEponym }), false);
    assert.equal(isCorrect({ question, choice: null }), false);
  }
});

test('the new picks have their intended origins and Burma follows Bolivia', () => {
  const byId = Object.fromEntries(questions.map((question) => [question.id, question]));
  assert.equal(byId['eddy-currents'].isEponym, false);
  assert.equal(byId.pilates.personOrigin.title, 'Joseph Pilates');
  assert.equal(byId.bolivia.personOrigin.title, 'Simón Bolívar');
  assert.match(byId.bolivia.otherOrigin.description, /plant/);
  assert.equal(byId.mewing.isEponym, true);
  assert.match(byId.mewing.personOrigin.title, /Mew/);
  const country = questions.findIndex((question) => question.id === 'bolivia');
  assert.equal(questions[country + 1]?.id, 'burma');
  assert.equal(byId.burma.isEponym, false);
  assert.equal(byId.belize, undefined);
});

test('the selected contrasts stay distinct and the familiar examples start early', () => {
  const byId = Object.fromEntries(questions.map((q) => [q.id, q]));
  assert.equal(byId['chocolate-cake'].isEponym, false);
  assert.equal(byId['german-chocolate-cake'].isEponym, true);
  assert.equal(byId['black-forest-cake'].isEponym, false);
  assert.equal(byId['snow-crystal'], undefined);
  assert.equal(byId.origami, undefined);
  assert.equal(byId.tsunami, undefined);
  assert.ok(byId.karaoke);
  assert.equal(byId['show-low-arizona'].isEponym, false);
  assert.equal(byId['a-logging'].personOrigin.title, 'Anthony LoGatto');
  assert.equal(byId['snowflake-arizona'].isEponym, true);
  assert.equal(byId.bluetooth.difficulty, 1);
  assert.equal(byId.quisling.difficulty, 1);
  assert.ok(byId.pagerank.difficulty > byId.bluetooth.difficulty);
  assert.ok(byId['a-logging'].note);
});

test('Show Low immediately follows Snowflake in full and short rounds', () => {
  for (const round of [createRound(questions.length), createRound(10)]) {
    const town = round.findIndex((question) => question.id === 'snowflake-arizona');
    assert.ok(town >= 0);
    assert.equal(round[town + 1]?.id, 'show-low-arizona');
  }
});

test('every origin has a line drawing that is a plain stroke-only SVG', async () => {
  const { readFileSync, existsSync, readdirSync } = await import('node:fs');
  const dir = new URL('../public/curiosities/names/art/', import.meta.url);
  const used = new Set();
  for (const question of questions) {
    for (const origin of [question.personOrigin, question.otherOrigin]) {
      assert.ok(origin.image, `${question.id}: missing image`);
      const file = new URL(origin.image, dir);
      assert.ok(existsSync(file), `${question.id}: ${origin.image} does not exist`);
      const svg = readFileSync(file, 'utf8');
      assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 240 240"/);
      assert.doesNotMatch(svg, /<(text|image|script|style|foreignObject)\b|href=|on\w+=/i, origin.image);
      assert.equal((svg.match(/<svg\b/g) ?? []).length, 1);
      assert.equal((svg.match(/<\/svg>/g) ?? []).length, 1);
      used.add(origin.image);
    }
  }
  const orphans = readdirSync(dir).filter((name) => !used.has(name));
  assert.deepEqual(orphans, [], 'drawings not referenced by the bank');
});

test('the review additions keep their intended answers and pairings', () => {
  const byId = Object.fromEntries(questions.map((q) => [q.id, q]));
  const next = (id) => questions[questions.findIndex((q) => q.id === id) + 1]?.id;
  assert.equal(byId.platonic.isEponym, true);
  assert.equal(byId.python.isEponym, false);
  assert.match(byId.python.personOrigin.title, /Pijton/);
  assert.equal(next('dobermann'), 'rottweiler');
  assert.equal(next('tony-awards'), 'emmy-awards');
  assert.equal(next('german-chocolate-cake'), 'black-forest-cake');
  for (const id of ['sideburns', 'salmonella', 'derrick', 'ferris-wheel']) assert.equal(byId[id].isEponym, true, id);
  for (const id of ['jeans', 'limousine', 'coach', 'rottweiler', 'emmy-awards']) assert.equal(byId[id].isEponym, false, id);
});
