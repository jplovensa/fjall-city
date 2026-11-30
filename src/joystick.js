export function makeJoystick(base) {
  const knob = base.firstElementChild;
  const axes = { x: 0, y: 0, reset };
  let pointer = null;

  function reset() {
    const active = pointer;
    pointer = null;
    if (active !== null && base.hasPointerCapture(active)) base.releasePointerCapture(active);
    axes.x = axes.y = 0;
    knob.style.transform = "";
    delete base.dataset.active;
  }

  function position(event) {
    const rect = base.getBoundingClientRect();
    const radius = rect.width * .32;
    const dx = (event.clientX - rect.left - rect.width / 2) / radius;
    const dy = (event.clientY - rect.top - rect.height / 2) / radius;
    const length = Math.hypot(dx, dy);
    const strength = Math.max(0, (Math.min(1, length) - .12) / .88);
    axes.x = length ? dx / length * strength : 0;
    axes.y = length ? dy / length * strength : 0;
    knob.style.transform = `translate(${axes.x * radius}px, ${axes.y * radius}px)`;
  }

  base.addEventListener("pointerdown", event => {
    if (pointer !== null || event.button !== 0) return;
    event.preventDefault();
    pointer = event.pointerId;
    base.setPointerCapture(pointer);
    base.dataset.active = "true";
    position(event);
  });
  base.addEventListener("pointermove", event => {
    if (event.pointerId === pointer) position(event);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    base.addEventListener(type, event => {
      if (event.pointerId === pointer) reset();
    });
  }
  window.addEventListener("blur", reset);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) reset();
  });
  return axes;
}
