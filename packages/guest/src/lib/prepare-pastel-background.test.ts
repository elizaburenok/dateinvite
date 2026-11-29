import { afterEach, describe, expect, it, vi } from 'vitest';
import { preparePastelBackground } from './prepare-pastel-background.js';

function setup() {
  vi.useFakeTimers();
  let resolveDecode!: () => void;
  const image = { decode: () => new Promise<void>(resolve => { resolveDecode = resolve; }) } as HTMLImageElement;
  let firstFrame!: () => void;
  let contextLost!: () => void;
  const stop = vi.fn();
  const startPastelAnimation = vi.fn((_canvas, _image, ready, lost) => {
    firstFrame = ready;
    contextLost = lost;
    return stop;
  });
  const load = vi.fn(async () => ({ startPastelAnimation }));
  const reveal = vi.fn();
  const start = (animate = true) => preparePastelBackground(image, {} as HTMLCanvasElement, animate, reveal, load);
  const decode = async () => { resolveDecode(); await vi.advanceTimersByTimeAsync(0); };
  return { start, decode, reveal, load, stop, frame: () => firstFrame(), lose: () => contextLost() };
}

afterEach(() => vi.useRealTimers());

describe('complete background reveal', () => {
  it('reveals nothing before decoding and the first shader frame', async () => {
    const env = setup();
    const cleanup = env.start();
    expect(env.reveal).not.toHaveBeenCalled();
    expect(env.load).not.toHaveBeenCalled();
    await env.decode();
    expect(env.reveal).not.toHaveBeenCalled();
    env.frame();
    expect(env.reveal).toHaveBeenCalledExactlyOnceWith(true, true);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(env.reveal).toHaveBeenCalledTimes(1);
    cleanup();
  });

  it('waits for decoding even when animation is disabled', async () => {
    const env = setup();
    env.start(false);
    expect(env.reveal).not.toHaveBeenCalled();
    await env.decode();
    expect(env.load).not.toHaveBeenCalled();
    expect(env.reveal).toHaveBeenCalledExactlyOnceWith(false, true);
  });

  it('keeps the static fallback if the shader frame arrives too late', async () => {
    const env = setup();
    env.start();
    await env.decode();
    await vi.advanceTimersByTimeAsync(2000);
    expect(env.reveal).toHaveBeenCalledExactlyOnceWith(false, true);
    expect(env.stop).toHaveBeenCalledOnce();
    env.frame();
    expect(env.reveal).toHaveBeenCalledTimes(1);
  });

  it('unblocks the invitation on an image timeout without exposing partial pixels', async () => {
    const env = setup();
    env.start();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(env.reveal).toHaveBeenCalledExactlyOnceWith(false, false);
    await env.decode();
    expect(env.load).not.toHaveBeenCalled();
    expect(env.reveal).toHaveBeenCalledTimes(1);
  });

  it('does not reveal or start animation after unmount', async () => {
    const env = setup();
    env.start()();
    await env.decode();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(env.load).not.toHaveBeenCalled();
    expect(env.reveal).not.toHaveBeenCalled();
  });

  it('falls back to the fully decoded poster after context loss', async () => {
    const env = setup();
    env.start();
    await env.decode();
    env.frame();
    env.lose();
    expect(env.reveal).toHaveBeenLastCalledWith(false, true);
    expect(env.stop).toHaveBeenCalledOnce();
  });
});
