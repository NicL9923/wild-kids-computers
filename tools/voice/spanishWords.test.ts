import { describe, expect, it } from 'vitest';
import { suspectsIn, wordsMatch } from './transcripts.ts';

describe('Spanish words', () => {
  it.each([
    ['Haz clic en la vaca.', 'as clic en la baca'],
    ['Mantén Control y presiona C.', 'Mantén Ctrl y presiona C.'],
    ['Toca Comando y luego toca Z.', 'Toca comando y luego toca seta.'],
    ['Calcula cuánto es 9 por 3', 'Calcula cuanto es nueve por tres.'],
    ['Suma 16 y 45', 'suma dieciséis y cuarenta y cinco'],
    ['mil monedas', '1,000 monedas'],
    ['¿Tú o él?', 'Tu o el.'],
    ['jirafa', 'Girafa.'],
    ['El búho', 'El búo.'],
    ['la guitarra', 'La guitarra'],
    ['enchufe', 'enchufe, enchufe'],
    ['El plátano y el arcoíris', 'El platano y el arco iris'],
    ['Pingüinos', 'Pinguinos'],
    ['El casco de constructor', 'El casco de constructor.'],
    ['r', 'Erre.'],
    ['w', 'Doble U.'],
    ['Toca Control y la ye.', 'Toca Control y la Y.'],
    ['Mantén Control y presiona V.', 'Mantén Control y presiona uve.'],
    ['yoyó', 'Yo-yo.'],
  ])('hears %j in %j', (expected, heard) => {
    expect(wordsMatch(expected, heard, 'es')).toBe(true);
  });

  it.each([
    ['Hablo con mamá.', 'Habló con mamá.'],
    ['El año', 'El ano'],
    ['Está aquí', 'Esta aquí'],
    ['Toca la pera.', 'Toca la perra.'],
    ['ocho', 'oco'],
    ['Presiona C.', 'Presiona X.'],
    ['Presiona V.', 'Presiona B.'],
    ['Cuenta y grafica', 'Cuenta y gráfica'],
    ['La gráfica', 'La grafica'],
    ['Toca Control y Z', 'Toca Control ye Z'],
    ['y', '2 ye 3'],
    ['e', 'Y'],
    ['e', 'i'],
    ['Suma 14 y 27', 'Suma 14 y 26'],
    ['Pega la guía', 'Pega la gía'],
    ['Haz clic', ''],
  ])('finds the difference between %j and %j', (expected, heard) => {
    // "guía" and "gía" differ: the first is a hard g, the second a j.
    expect(wordsMatch(expected, heard, 'es')).toBe(false);
  });

  it('blames only the clip whose words were not heard', () => {
    expect(suspectsIn(['Canción', 'Elige un juego.', 'jabón'], 'Canción. Elige un fuego. Jabón.', 'es')).toEqual([1]);
  });
});
