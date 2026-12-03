/** A small, interruptible release spring shared by the demo controls. */
export async function springPress(button: HTMLButtonElement, strength: 'default' | 'soft' = 'default') {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  button.getAnimations().filter(animation => animation.id === 'press-spring').forEach(animation => animation.cancel());
  const soft = strength === 'soft';
  const animation = button.animate([
    { transform: soft ? 'scale(.985)' : 'scale(.96)', offset: 0 },
    { transform: soft ? 'scale(1.008)' : 'scale(1.025)', offset: .48 },
    { transform: soft ? 'scale(.998)' : 'scale(.994)', offset: .76 },
    { transform: 'scale(1)', offset: 1 },
  ], { duration: soft ? 320 : 360, easing: 'ease-out' });
  animation.id = 'press-spring';
  await animation.finished.catch(() => {});
}
