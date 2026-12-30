import { describe, expect, it } from 'vitest';
import { DEFAULT_SOUND_SETTINGS, leerAjustes } from './sounds';

describe('leerAjustes', () => {
  it('sin nada guardado, los tres avisos insisten', () => {
    expect(leerAjustes(null)).toEqual(DEFAULT_SOUND_SETTINGS);
    expect(leerAjustes('{mal')).toEqual(DEFAULT_SOUND_SETTINGS);
  });

  it('de los tres volúmenes de antes se queda con el más alto', () => {
    const viejo = JSON.stringify({ orderVolume: 0.4, waiterVolume: 0.9, kitchenVolume: 0.2, orderRepeat: 3, orderNag: false });
    expect(leerAjustes(viejo)).toEqual({ volume: 0.9, orderNag: false, waiterNag: true, kitchenNag: true });
  });

  it('el volumen nuevo manda, también en cero', () => {
    expect(leerAjustes(JSON.stringify({ volume: 0, orderVolume: 1, kitchenNag: false }))).toEqual({
      volume: 0, orderNag: true, waiterNag: true, kitchenNag: false,
    });
  });
});
