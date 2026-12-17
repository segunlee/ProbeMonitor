export function trackingCamera(camera, controls, state) {
  let animation;
  const offset = () => camera.position.clone().sub(controls.target);
  function zoom(factor) {
    animation = null;
    const v = offset();
    camera.position
      .copy(controls.target)
      .add(v.setLength(Math.max(0.4, v.length() / factor)));
    controls.update();
  }
  function focus(target) {
    animation = target
      ? {
          start: performance.now(),
          from: controls.target.clone(),
          offset: offset(),
        }
      : null;
  }
  function tick(target) {
    if (!target || !state.follow) {
      animation = null;
      return;
    }
    if (animation) {
      const a = animation,
        t = state.reduce ? 1 : Math.min(1, (performance.now() - a.start) / 900);
      const ease = 1 - (1 - t) ** 3;
      controls.target.copy(a.from).lerp(target, ease);
      const dist = a.offset.length();
      camera.position
        .copy(controls.target)
        .add(a.offset.clone().setLength(dist + (3.4 - dist) * ease));
      if (t === 1) animation = null;
    } else {
      const v = offset();
      controls.target.copy(target);
      camera.position.copy(target).add(v);
    }
  }
  controls.addEventListener("start", () => focus(null));
  return { zoom, focus, tick };
}
