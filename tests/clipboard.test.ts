import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyToClipboard } from '../src/state/clipboard';

const fieldStub = () =>
  ({ value: 'http://example/#p=abc', focus: vi.fn(), select: vi.fn() }) as unknown as HTMLTextAreaElement;

describe('copy to clipboard with fallback', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('uses navigator.clipboard when it resolves', async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const field = fieldStub();
    await expect(copyToClipboard(() => field)).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith('http://example/#p=abc');
  });

  it('falls back to execCommand when clipboard is rejected (window not focused)', async () => {
    const writeText = vi.fn(async () => {
      throw new Error('NotAllowedError: Document is not focused');
    });
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const execCommand = vi.fn(() => true);
    vi.stubGlobal('document', { execCommand });
    const field = fieldStub();
    await expect(copyToClipboard(() => field)).resolves.toBe(true);
    expect(execCommand).toHaveBeenCalledWith('copy');
    expect(field.select).toHaveBeenCalled();
  });

  it('returns false when both paths fail or the field is missing', async () => {
    vi.stubGlobal('navigator', {});
    vi.stubGlobal('document', { execCommand: () => false });
    await expect(copyToClipboard(() => fieldStub())).resolves.toBe(false);
    await expect(copyToClipboard(() => null)).resolves.toBe(false);
  });
});
