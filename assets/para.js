'use strict';

function condensation() {
  const panel = one('.window'), canvas = panel.querySelector('canvas');
  const fog = new Image();
  fog.src = 'assets/foto/mlha.webp';
  const ctx = canvas.getContext('2d');
  const mist = document.createElement('canvas'), surface = mist.getContext('2d');
  const trails = document.createElement('canvas'), mask = trails.getContext('2d');
  let drops, unit, w, h, active = false;
  const band = document.createElement('canvas'), cloth = band.getContext('2d');
  let intro = reduce.matches ? 1 : 0;
  let stroke, timer = 0, last = 0, untouched = 0, visibility = 1;

  // Make a single bead with a shaded rim, reflected window and a lower caustic.
  const bead = document.createElement('canvas');
  bead.width = 48;
  bead.height = 56;
  const g = bead.getContext('2d');
  g.translate(24,28);
  g.scale(1,1.14);
  const lens = g.createRadialGradient(0,6,2,0,1,21);
  lens.addColorStop(0,'#ffffff0d');
  lens.addColorStop(.63,'#7c89931b');
  lens.addColorStop(.9,'#06101c62');
  lens.addColorStop(1,'#16233108');
  g.fillStyle = lens;
  g.beginPath();
  g.arc(0,0,22,0,Math.PI*2);
  g.fill();
  g.fillStyle = '#ffffffab';
  g.beginPath();
  g.ellipse(-7,-12,6,2.7,-.55,0,Math.PI*2);
  g.fill();
  g.beginPath();
  g.ellipse(4,13,9,3,-.24,0,Math.PI*2);
  g.fill();
  const dot = (context,x,y,r) => context.drawImage(bead,x-r,y-1.16*r,2*r,2.32*r);
  function prepare() {
    if (!fog.naturalWidth || !panel.clientWidth) return;
    const scale = Math.min(1.5, 1050 / panel.clientWidth, devicePixelRatio);
    w = Math.round(panel.clientWidth * scale);
    h = Math.round(panel.clientHeight * scale);
    unit = Math.min(w,h) / 600;
    for (const layer of [canvas,mist,trails,band]) {
      layer.width = w;
      layer.height = h;
    }
    const ratio = Math.max(w/fog.width,h/fog.height);
    const dw = fog.width*ratio, dh = fog.height*ratio;
    surface.drawImage(fog,(w-dw)*.58,(h-dh)*.35,dw,dh);
    // Vary the density over several scales. The still layer is built only on resize.
    const texture = document.createElement('canvas');
    const t = texture.getContext('2d');
    for (const size of [18,76,290,w]) {
      texture.width = size;
      texture.height = Math.round(size*h/w);
      const pixels = t.createImageData(texture.width,texture.height);
      for (let i=0; i<pixels.data.length; i+=4) {
        const value = Math.random() * 255;
        pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = value;
        pixels.data[i+3] = 255;
      }
      surface.globalAlpha = size === 18 ? .16 : .085;
      surface.drawImage(texture,0,0,w,h);
    }
    surface.globalAlpha = .8;
    for (let i=0; i<w*h/165; i++) {
      dot(surface,Math.random()*w,Math.random()*h,(.7+Math.pow(Math.random(),6)*4.5)*unit);
    }
    surface.globalAlpha = 1;
    drops = Array.from({length:26}, () => drop(Math.random()*h));
    initialPass(0,intro);
    render();
  }

  // A single, broad stroke stays visible behind the visitor’s own fading trails.
  function initialPass(from,to) {
    if (from>=to) return;
    const steps=120;
    const x=t=> w*(t*1.25-.125);
    const y=t=> h*((h>w ? .79 : .71)-.106*Math.sin(t*3.4-.18)+.009*Math.sin(t*12));
    cloth.lineCap='round';
    for (let i=Math.floor(from*steps);i<Math.ceil(to*steps);i++) {
      const t=i/steps;
      const radius=Math.min(.172*h,.268*w)*(1-.095*Math.cos(7*t));
      for (const [scale,alpha] of [[2.52,.005],[2.36,.009],[2.22,.018],[2.04,.032],[1.92,.1],[1.74,1]]) {
        cloth.strokeStyle='rgba(0,0,0,'+alpha+')';
        cloth.lineWidth=scale*radius;
        cloth.beginPath();
        cloth.moveTo(x(t),y(t));
        cloth.lineTo(x(t+1/steps),y(t+1/steps));
        cloth.stroke();
      }
    }
  }
  function drop(y) {
    return { x:Math.random()*w, y, r:(4+Math.random()*6)*unit, speed:0, wait:Math.random()*10 };
  }
  function render() {
    ctx.clearRect(0,0,w,h);
    ctx.drawImage(mist,0,0);
    for (const d of drops) dot(ctx,d.x,d.y,d.r);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(band,0,0);
    ctx.globalAlpha = visibility;
    ctx.drawImage(trails,0,0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  function schedule() {
    if (!timer && !document.hidden && active && !reduce.matches) timer = requestAnimationFrame(frame);
  }
  function frame(now) {
    timer = 0;
    if (document.hidden || !active || reduce.matches) return;
    const dt = Math.min(.05, (now-last)/1000);
    last = now;
    if (intro < 1 && clear) {
      const next = Math.min(1,intro+dt/1.26);
      initialPass(intro,next);
      intro=next;
    }
    if (!stroke) untouched += dt;
    if (untouched > 3) visibility = Math.max(0,visibility-dt/10);
    if (!visibility) {
      mask.clearRect(0,0,w,h);
      visibility = 1;
      untouched = 0;
    }
    for (const d of drops) {
      d.wait -= dt;
      if (d.wait > 0) continue;
      d.speed = Math.min(155*unit,d.speed+dt*110*unit);
      d.y += d.speed*dt;
      d.x += Math.sin(d.y/(13*unit))*dt*4*unit;
      if (Math.random()<dt*1.6) {
        d.wait = 1+Math.random()*6;
        d.speed = 0;
      }
      if (d.y > h+d.r) Object.assign(d,drop(-d.r));
    }
    render();
    schedule();
  }
  function wipeAt(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX-rect.left)*w/rect.width, y = (e.clientY-rect.top)*h/rect.height;
    const start = stroke || { x,y };
    if (visibility < 1) {
      mask.globalCompositeOperation = 'destination-in';
      mask.fillStyle = 'rgba(0,0,0,'+visibility+')';
      mask.fillRect(0,0,w,h);
      mask.globalCompositeOperation = 'source-over';
      visibility = 1;
    }
    mask.lineCap = 'round';
    const radius = Math.max(39,unit*56);
    for (const [width,alpha] of [[2.3,.14],[2.12,.33],[1.98,.65],[1.82,1]]) {
      mask.strokeStyle = 'rgba(0,0,0,'+alpha+')';
      mask.lineWidth = radius*width;
      mask.beginPath();
      mask.moveTo(start.x,start.y);
      mask.lineTo(x+.01,y);
      mask.stroke();
    }
    stroke = { x,y,id:e.pointerId };
    untouched = 0;
    if (!timer) render();
  }
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    if (intro < 1) {
      initialPass(intro,1);
      intro=1;
    }
    canvas.setPointerCapture(e.pointerId);
    wipeAt(e);
  });
  canvas.addEventListener('pointermove', e => { if (stroke?.id === e.pointerId) wipeAt(e); });
  canvas.addEventListener('lostpointercapture', () => { stroke = null; });
  function motion() {
    if (reduce.matches && intro<1) {
      initialPass(intro,1);
      intro=1;
      render();
    }
    schedule();
  }
  const photo = panel.querySelector('img');
  let clear = false; // Sklo se začne odkrývat, až když je za ním fotka.
  fog.decode().then(() => {
    panel.classList.add('fogged');
    canvas.hidden = false;
    prepare();
    photo.decode().catch(() => {}).then(() => { clear = true; });
    new ResizeObserver(prepare).observe(panel);
    new IntersectionObserver(([entry]) => { active = entry.isIntersecting; schedule(); }).observe(panel);
    document.addEventListener('visibilitychange',schedule);
    reduce.addEventListener('change',motion);
    motion();
  }, () => panel.classList.add('fogged')); // Bez obrázku páry zůstane čistá výloha.
}
condensation();
