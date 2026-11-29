import { afterEach, describe, expect, it, vi } from 'vitest';
import { startPastelAnimation } from './pastel-renderer.js';

function environment({ webgl = true, linked = true } = {}) {
  const frames = new Map<number, FrameRequestCallback>();
  let nextFrame = 0;
  const document = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal('document', document);
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++nextFrame, callback);
    return nextFrame;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  const disconnect = vi.fn();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect = disconnect; });
  const calls = new Map<PropertyKey, ReturnType<typeof vi.fn>>();
  const gl = new Proxy({}, {
    get: (_, key) => {
      if (typeof key === 'string' && key === key.toUpperCase()) return key;
      if (!calls.has(key)) calls.set(key, vi.fn(() => {
        if (key === 'getProgramParameter') return linked;
        if (key === 'getError') return 'NO_ERROR';
        return {};
      }));
      return calls.get(key);
    },
  });
  const canvas = Object.assign(new EventTarget(), {
    width: 0, height: 0,
    getContext: vi.fn(() => webgl ? gl : null),
    getBoundingClientRect: () => ({ width: 3840, height: 2160 }),
  });
  const image = { naturalWidth: 1920, naturalHeight: 1491 } as HTMLImageElement;
  const ready = vi.fn();
  const unavailable = vi.fn();
  const start = () => startPastelAnimation(canvas as unknown as HTMLCanvasElement, image, ready, unavailable);
  const step = (now: number) => {
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach(callback => callback(now));
  };
  return { start, canvas, image, document, frames, step, calls, ready, unavailable, disconnect };
}

afterEach(() => vi.unstubAllGlobals());

describe('optional pastel animation', () => {
  it('keeps the poster when WebGL is unavailable', () => {
    const env = environment({ webgl: false });
    expect(env.start()).toBeUndefined();
    expect(env.frames.size).toBe(0);
    expect(env.ready).not.toHaveBeenCalled();
  });

  it('releases failed shaders without revealing the canvas', () => {
    const env = environment({ linked: false });
    expect(env.start()).toBeUndefined();
    expect(env.calls.get('deleteShader')).toHaveBeenCalledTimes(2);
    expect(env.calls.get('deleteProgram')).toHaveBeenCalledOnce();
    expect(env.ready).not.toHaveBeenCalled();
  });

  it('reuses the poster, bounds GPU resolution, pauses while hidden and cleans up', () => {
    const env = environment();
    const stop = env.start();
    expect([env.canvas.width, env.canvas.height]).toEqual([1280, 720]);
    expect(env.calls.get('texImage2D')?.mock.calls[0]?.at(-1)).toBe(env.image);
    expect(env.ready).not.toHaveBeenCalled();
    env.step(100);
    expect(env.ready).toHaveBeenCalledOnce();
    env.step(116);
    expect(env.calls.get('drawArrays')).toHaveBeenCalledOnce();
    env.document.hidden = true;
    env.document.dispatchEvent(new Event('visibilitychange'));
    expect(env.frames.size).toBe(0);
    env.document.hidden = false;
    env.document.dispatchEvent(new Event('visibilitychange'));
    expect(env.frames.size).toBe(1);
    stop?.();
    expect(env.frames.size).toBe(0);
    expect(env.disconnect).toHaveBeenCalledOnce();
    expect(env.calls.get('deleteTexture')).toHaveBeenCalledOnce();
    env.document.dispatchEvent(new Event('visibilitychange'));
    expect(env.frames.size).toBe(0);
  });

  it('returns to the poster and stops scheduling after context loss', () => {
    const env = environment();
    const stop = env.start();
    env.step(100);
    env.canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    expect(env.unavailable).toHaveBeenCalledOnce();
    expect(env.frames.size).toBe(0);
    env.document.dispatchEvent(new Event('visibilitychange'));
    expect(env.frames.size).toBe(0);
    stop?.();
  });
});
