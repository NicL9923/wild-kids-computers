import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { IOS_MAX_EXPORT_PICTURES, IOS_MAX_TRANSFER_BYTES, MAX_PICTURE_BYTES } from '../src/core/platform/limits.ts';

const swift = readFileSync('ios/WildKids/HostMessage.swift', 'utf8');

/** A `static let` of whole numbers multiplied together, as HostMessage.swift writes them. */
function swiftNumber(name: string): number {
  const product = new RegExp(`static let ${name} = (\\d+(?: \\* \\d+)*)$`, 'm').exec(swift)?.[1];
  if (product === undefined) throw new Error(`HostMessage.swift has no number named ${name}.`);
  return product.split(' * ').reduce((total, factor) => total * Number(factor), 1);
}

// The page refuses what the app would, before it encodes it. The two must agree.
describe('the size limits of the iPhone and iPad app', () => {
  it.each([
    ['maxPictureBytes', MAX_PICTURE_BYTES],
    ['maxPictures', IOS_MAX_EXPORT_PICTURES],
    ['maxTransferBytes', IOS_MAX_TRANSFER_BYTES],
  ])('has the same %s in Swift and TypeScript', (name, expected) => {
    expect(swiftNumber(name)).toBe(expected);
  });
});
