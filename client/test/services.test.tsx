import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useServices } from '../src/services';

describe('useServices', () => {
  it('fails loudly when used outside the services provider', () => {
    // React logs the thrown error; silence it so the test output stays clean.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(() => renderHook(() => useServices())).toThrow(
      'useServices must be used inside <ServicesContext.Provider>',
    );
  });
});
