import { describe, expect, it } from 'vitest';
import { regionDefinitions, taskDefinitions } from '../../src/content';
import { fieldwork } from '../../src/content/fieldwork';
import { taskPictures } from '../../src/ui/FieldworkArt';
import { ChannelBoard, EchoPhrase } from '../../src/world/Fieldwork';

describe('restoration activities', () => {
  it('gives every task a distinct picture in the guide and on the walk', () => {
    const pictures = taskDefinitions.map(task => taskPictures[task.id]);
    expect(pictures.every(Boolean)).toBe(true);
    expect(new Set(pictures).size).toBe(taskDefinitions.length);
  });

  it('gives every pocket world one puzzle, a trail and a playable call', () => {
    expect(Object.keys(fieldwork).sort()).toEqual(taskDefinitions.map((task) => task.id).sort());
    for (const region of new Set(taskDefinitions.map((task) => task.regionId))) {
      const tasks = taskDefinitions.filter((task) => task.regionId === region);
      const definition = regionDefinitions.find((item) => item.id === region);
      expect(definition?.tasks).toEqual(tasks.map((task) => task.id));
      const kinds = tasks.map((task) => fieldwork[task.id]?.kind);
      expect(kinds.sort()).toEqual(['channels', 'echo', 'trail']);
      const vitality = tasks.reduce((sum, task) => sum + task.vitalityReward, 0);
      expect(vitality).toBe(definition?.vitality.max);
    }
  });

  for (const [id, recipe] of Object.entries(fieldwork)) {
    if (recipe?.kind !== 'channels') continue;
    it(`can guide a player from every tile arrangement at ${id}, one turn at a time`, () => {
      for (let arrangement = 0; arrangement < 4 ** recipe.path.length; arrangement++) {
        const board = new ChannelBoard(recipe);
        recipe.path.forEach((cell, index) => {
          for (let turn = (arrangement >> (index * 2)) & 3; turn > 0; turn--) board.rotate(cell);
        });
        let remaining = 3 * recipe.path.length;
        while (!board.trace().complete && remaining--) {
          const tile = board.hint();
          if (tile === undefined || !board.tiles[tile]) throw new Error('Missing a turnable tile');
          board.rotate(tile);
        }
        if (!board.trace().complete || board.hint() !== undefined) throw new Error('Unsolved board ' + arrangement);
      }
    });

    it(`connects the inlet and outlet at ${id} only through a continuous path`, () => {
      const board = new ChannelBoard(recipe);
      expect(board.trace().complete).toBe(false);
      recipe.path.forEach((cell, index) => {
        for (let turn = 0; turn < (4 - recipe.turns[index]) % 4; turn++) board.rotate(cell);
      });
      expect(board.trace()).toEqual({ complete: true, lit: new Set(recipe.path), reversed: new Set() });
      for (const cell of recipe.path) {
        board.rotate(cell);
        expect(board.trace().complete).toBe(false);
        for (let i = 0; i < 3; i++) board.rotate(cell);
      }
    });
  }

  it('flows from the inlet even when a straight tile has been rotated halfway', () => {
    const recipe = fieldwork.repair_irrigation;
    if (recipe?.kind !== 'channels') throw new Error('Expected an irrigation puzzle');
    const board = new ChannelBoard(recipe);
    board.rotate(0);
    board.rotate(0);
    expect(board.trace().reversed).toEqual(new Set([0]));
    expect(board.hint()).not.toBe(0);
  });

  it('holds onto every note already played in tune', () => {
    const phrase = new EchoPhrase([2, 1, 2, 0]);
    expect(phrase.answer(2)).toBe('match');
    expect(phrase.answer(0)).toBe('again');
    expect(phrase.matched).toBe(1);
    expect([1, 1, 2, 0].map((note) => phrase.answer(note))).toEqual(['match', 'again', 'match', 'complete']);
    expect(phrase.answer(2)).toBe('complete');
    expect(phrase.matched).toBe(4);
  });
});
