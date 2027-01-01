import { describe, expect, it } from 'vitest';
import { sayable } from './sayable.ts';

describe('sayable', () => {
  it.each([
    ['Bank adds $15 free', 'Bank adds 15 dollars free'],
    ['You save $1.', 'You save 1 dollar.'],
    ['$4.99', '4 dollars and 99 cents'],
    ['$12.05 each', '12 dollars and 5 cents each'],
    ['$8.00', '8 dollars'],
    ['the $14,000 standard deduction', 'the 14000 dollar standard deduction'],
    ['She earned $14,000, then $300.', 'She earned 14000 dollars, then 300 dollars.'],
    ['$2 pack', '2 dollar pack'],
  ])('puts the unit after an amount of money: %j', (speech, said) => {
    expect(sayable(speech)).toBe(said);
  });

  it('says emergency numbers one digit at a time', () => {
    expect(sayable('In the United States, call 911 or text 988.')).toBe(
      'In the United States, call 9 1 1 or text 9 8 8.',
    );
  });

  it.each([
    ['Overtime pays 1.5 times the rate.', 'Overtime pays 1 point 5 times the rate.'],
    ['About 12,500 birds', 'About 12500 birds'],
    ['Bus delayed, arriving at 3:15', 'Bus delayed, arriving at 3 15'],
    ['Meet at 8:00 or 9:05', "Meet at 8 o'clock or 9 oh 5"],
    ['Published in 1829.', 'Published in 18 29.'],
    ['In 1903, they flew.', 'In 19 oh 3, they flew.'],
    ['weekly (2025-2026)', 'weekly (2025 to 2026)'],
  ])('reads %j the way a person would', (speech, said) => {
    expect(sayable(speech)).toBe(said);
  });

  it.each([
    ['View A says solar panels are quiet.', 'View eigh says solar panels are quiet.'],
    ['A lower-APR loan', 'A lower-eigh P R loan'],
  ])('says the letter A by its name in %j', (speech, said) => {
    expect(sayable(speech)).toBe(said);
  });

  it('pauses before a button label that starts with "I"', () => {
    expect(sayable('Pick every bug, then press I found them all.')).toBe(
      'Pick every bug, then press, I found them all.',
    );
  });

  it.each([
    'A fox digs a burrow. A bird builds a nest.',
    'Hold Control and press A.',
    'Put the letters in A, B, C order.',
    '150 degrees',
    'Numbers from 0 to 255.',
    'There are 20 sunny days, 4 more than last month.',
    'press I',
  ])('leaves %j alone', (speech) => {
    expect(sayable(speech)).toBe(speech);
  });
});
