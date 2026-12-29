import { describe, expect, it } from 'vitest';
import { errorDeSubida } from './image-upload';

describe('errorDeSubida', () => {
  it.each([
    ['The object exceeded the maximum allowed size', /pesa demasiado/],
    ['mime type image/heic is not supported', /JPG, PNG o WebP/],
    ['new row violates row-level security policy', /sesión/],
    ['Failed to fetch', /conexión/],
  ])('«%s» se dice en español', (deSupabase, enPantalla) => {
    expect(errorDeSubida(deSupabase)).toMatch(enPantalla);
  });
});
