const sliderMotion = window.matchMedia('(prefers-reduced-motion: no-preference)');

// Use the same direction-sensitive glass movement on the rulers and timing switch.
function glassMotion(surface) {
  let previous, stretch;
  return {
    hold() {
      previous = stretch = 0;
      surface.classList.add('held');
    },
    move(position) {
      if (!sliderMotion.matches) return;
      const delta = position - previous;
      if (!delta) return;
      previous = position;
      stretch += (Math.sign(delta) - stretch) * (1 - Math.exp(-4 * Math.abs(delta)));
      surface.style.setProperty('--pull', stretch);
    },
    release() {
      surface.classList.remove('held');
      surface.style.removeProperty('--pull');
    }
  };
}

function setupSlider(field, slider) {
  const control = slider.parentElement;
  const track = slider.nextElementSibling;
  const glass = glassMotion(track);
  const increment = Number(slider.dataset.increment);
  const neutral = 24;
  let offset = 0;
  let drag = null;

  function startingValue() {
    const value = field.valueAsNumber;
    return value >= 0 ? value : Number(field.defaultValue);
  }

  function adjust(steps) {
    const sum = Math.max(0, startingValue() + steps * increment);
    // Preserve manually entered fractions while avoiding accumulated decimal noise.
    const next = field.step === '1' ? Math.round(sum) : Number(sum.toPrecision(15));
    if (next === field.valueAsNumber) return;
    field.value = next;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function tick(time) {
    if (!drag?.speed) return;
    // Carry fractional steps across frames, including on high-refresh-rate displays.
    const elapsed = Math.min(100, Math.max(0, time - drag.lastTime)) / 1000;
    drag.lastTime = time;
    drag.pending += elapsed * drag.speed;
    const steps = Math.trunc(drag.pending);
    drag.pending -= steps;
    if (steps) adjust(steps);
    if (drag.speed < 0 && field.valueAsNumber <= 0) return;

    if (sliderMotion.matches) {
      offset = (offset - elapsed * drag.tickSpeed) % 5;
      track.style.setProperty('--tick-offset', offset);
    }
    drag.frame = requestAnimationFrame(tick);
  }

  function stop() {
    if (!drag) return;
    const { id, frame } = drag;
    drag = null;
    cancelAnimationFrame(frame);
    if (control.hasPointerCapture(id)) control.releasePointerCapture(id);
    glass.release();
    track.style.removeProperty('--travel');
  }

  control.addEventListener('pointerdown', event => {
    if (drag || !event.isPrimary || event.button !== 0) return;
    const touch = event.pointerType === 'touch';
    if (!touch) event.preventDefault();
    slider.focus({ preventScroll: true, focusVisible: false });
    control.setPointerCapture(event.pointerId);
    drag = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      pendingAxis: touch,
      radius: control.clientWidth / 2,
      pull: 0,
      speed: 0
    };
    glass.hold();
  });

  control.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const dx = event.clientX - drag.startX;
    // A fast vertical swipe can cross the neutral zone before the browser cancels it.
    if (drag.pendingAxis) {
      const dy = event.clientY - drag.startY;
      if (Math.abs(dy) >= Math.abs(dx)) return;
      if (Math.abs(dx) > neutral) drag.pendingAxis = false;
    }
    const pull = Math.max(-1, Math.min(1, dx / drag.radius));
    if (drag.pull === pull) return;
    drag.pull = pull;
    track.style.setProperty('--travel', Math.tanh(.7 * pull));
    glass.move(pull);

    // Displacement from the press controls speed, from 1 to 100 steps per second.
    const distance = Math.max(0, Math.abs(dx) - neutral);
    const amount = Math.min(1, distance / Math.max(1, drag.radius - neutral));
    const direction = distance ? Math.sign(dx) : 0;
    const previousDirection = Math.sign(drag.speed);
    drag.speed = direction * (1 + 99 * amount ** 3);
    drag.tickSpeed = direction * Math.sqrt(Math.abs(drag.speed));
    if (direction === previousDirection) return;

    cancelAnimationFrame(drag.frame);
    if (direction) {
      adjust(direction);
      drag.pending = 0;
      drag.lastTime = performance.now();
      drag.frame = requestAnimationFrame(tick);
    }
  });

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    control.addEventListener(type, event => {
      if (event.pointerId === drag?.id) stop();
    });
  }
  // Native changes still adjust by one step, regardless of the size of the range.
  slider.addEventListener('input', event => {
    event.stopPropagation();
    const start = startingValue();
    const direction = Math.sign(slider.valueAsNumber - start);
    slider.value = start;
    if (direction && !drag) adjust(direction);
  });
  slider.addEventListener('blur', stop);
  window.addEventListener('blur', stop);
  document.addEventListener('visibilitychange', stop);
  field.form.addEventListener('reset', () => {
    stop();
    offset = 0;
    track.style.removeProperty('--tick-offset');
  });

  // Expose the actual value to screen readers and leave room for the next increase.
  return function syncSlider(valueText) {
    const value = startingValue();
    slider.max = Math.max(100, value + 1);
    slider.value = value;
    slider.setAttribute('aria-valuetext', valueText);
  };
}

function setupTimingSlider(control) {
  const options = control.querySelectorAll('input');
  const glass = glassMotion(control);
  let drag = null;

  // A whole step is the distance between the centers of adjacent choices.
  function position(x) {
    const index = (x - drag.left) / drag.width - .5;
    return Math.max(0, Math.min(options.length - 1, index));
  }

  function stop() {
    if (!drag) return;
    const { id } = drag;
    drag = null;
    if (control.hasPointerCapture(id)) control.releasePointerCapture(id);
    glass.release();
    control.classList.remove('dragging');
    control.style.removeProperty('--drag');
  }

  control.addEventListener('pointerdown', event => {
    if (drag || !event.isPrimary || event.button !== 0) return;
    const { left, width } = options[0].parentElement.getBoundingClientRect();
    drag = { id: event.pointerId, startX: event.clientX, left, width };
    control.setPointerCapture(drag.id);
    glass.hold();
  });
  control.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const distance = event.clientX - drag.startX;
    if (Math.abs(distance) < 4 && !control.classList.contains('dragging')) return;
    control.classList.add('dragging');
    control.style.setProperty('--drag', position(event.clientX));
    glass.move(distance / drag.width);
  });
  control.addEventListener('pointerup', event => {
    if (event.pointerId !== drag?.id) return;
    const option = options[Math.round(position(event.clientX))];
    option.focus({ preventScroll: true, focusVisible: false });
    option.click();
    stop();
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    control.addEventListener(type, event => {
      if (event.pointerId === drag?.id) stop();
    });
  }
  window.addEventListener('blur', stop);
  document.addEventListener('visibilitychange', stop);
  options[0].form.addEventListener('reset', stop);
}
