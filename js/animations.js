// SKAI Animations — Typewriter, particles, transitions

function typeWriter(element, text, speed = 18) {
  return new Promise(resolve => {
    let i = 0;
    element.textContent = '';
    element.style.visibility = 'visible';
    const interval = setInterval(() => {
      if (i < text.length) {
        element.textContent += text.charAt(i);
        i++;
        element.scrollTop = element.scrollHeight;
        const feed = element.closest('.agent-feed');
        if (feed) feed.scrollTop = feed.scrollHeight;
      } else {
        clearInterval(interval);
        resolve();
      }
    }, speed);
  });
}

function pulseElement(el, color, duration = 1500) {
  el.style.transition = `box-shadow ${duration}ms ease`;
  el.style.boxShadow = `0 0 30px ${color}44, 0 0 60px ${color}22`;
  setTimeout(() => { el.style.boxShadow = ''; }, duration);
}

function fadeIn(el, duration = 400) {
  el.style.opacity = '0';
  el.style.transform = 'translateY(12px)';
  el.style.display = '';
  requestAnimationFrame(() => {
    el.style.transition = `opacity ${duration}ms ease, transform ${duration}ms ease`;
    el.style.opacity = '1';
    el.style.transform = 'translateY(0)';
  });
}

function slideIn(el, direction = 'left', duration = 500) {
  const dir = direction === 'left' ? '-30px' : '30px';
  el.style.opacity = '0';
  el.style.transform = `translateX(${dir})`;
  el.style.display = '';
  requestAnimationFrame(() => {
    el.style.transition = `opacity ${duration}ms ease, transform ${duration}ms ease`;
    el.style.opacity = '1';
    el.style.transform = 'translateX(0)';
  });
}

function shakeElement(el) {
  el.classList.add('shake');
  setTimeout(() => el.classList.remove('shake'), 600);
}

function criticalAlert(el) {
  el.classList.add('critical-found');
  setTimeout(() => el.classList.remove('critical-found'), 2000);
}

function animateCounter(el, from, to, duration = 1000) {
  const start = performance.now();
  const step = (now) => {
    const pct = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - pct, 3);
    el.textContent = Math.round(from + (to - from) * eased);
    if (pct < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function animateProgress(el, from, to, duration = 800) {
  const start = performance.now();
  const step = (now) => {
    const pct = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - pct, 3);
    const val = from + (to - from) * eased;
    el.style.width = val + '%';
    if (pct < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function initParticles(canvas) {
  const ctx = canvas.getContext('2d');
  const particles = [];
  const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
  resize();
  window.addEventListener('resize', resize);

  for (let i = 0; i < 50; i++) {
    particles.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      r: Math.random() * 1.5 + 0.5,
      a: Math.random() * 0.3 + 0.1
    });
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0) p.x = canvas.width;
      if (p.x > canvas.width) p.x = 0;
      if (p.y < 0) p.y = canvas.height;
      if (p.y > canvas.height) p.y = 0;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0, 212, 255, ${p.a})`;
      ctx.fill();
    });
    // Draw connections
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 120) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = `rgba(0, 212, 255, ${0.08 * (1 - dist / 120)})`;
          ctx.stroke();
        }
      }
    }
    requestAnimationFrame(draw);
  }
  draw();
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

export { typeWriter, pulseElement, fadeIn, slideIn, shakeElement, criticalAlert, animateCounter, animateProgress, initParticles, sleep };
