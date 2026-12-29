'use strict';

const portrait = matchMedia('(max-width:760px)');
const stage = one('.stage'), scene = one('.film'), reel = one('.reel');
const canvas = one('.reel canvas');
const poster = one('.reel img');
const pause = one('.stage .pause'), heading = one('.stage h1'), choices = one('.choices');
const links = all('.lane');
const clamp = (n,a=0,b=1) => Math.max(a,Math.min(b,n));
const lerp = (a,b,f) => a+(b-a)*f;
const ease = n => {const t=clamp(n);return t*t*(3-2*t)};
document.body.style.setProperty('--paper',film.background);

const variant=()=>portrait.matches ? film.portrait : film.wide;
let format=variant();

/* Sloup: kovové části stojí a mění se jen válec. Atlas drží každý ze tří pruhů v sedmi polohách,
   shader z nich pro libovolné natočení složí obraz. Pohyb tak není vázaný na počet snímků. */
const POLE = `
precision highp float;
uniform sampler2D atlas;
uniform vec2 size, corner, axis, leftEdge, rightEdge, along;
uniform float height, turn, phase[21];
float edge(float x) { return smoothstep(-.03, .03, x); }
vec4 tile(vec2 at, float stripe, float slot) {
  return texture2D(atlas, (clamp(at, vec2(.5), size - .5) / size + vec2(slot, mod(stripe + 3., 3.))) / vec2(7., 3.));
}
void main() {
  vec2 at = vec2(gl_FragCoord.x, height - gl_FragCoord.y) - corner;
  vec2 p = at - .5;
  float down = p.y * axis.x - p.x * axis.y, across = p.x * axis.x + p.y * axis.y;
  float l = leftEdge.x * down + leftEdge.y, r = rightEdge.x * down + rightEdge.y;
  float s = asin(clamp((2. * across - l - r) / (r - l) * .985, -1., 1.));
  float z = 2. * (down - along.x) / along.y - 1.;
  float q = 0.;
  PHASE
  float u = fract(turn + q - .2627) * 3., k = floor(u), f = u - k;
  vec2 pick = f < .13 ? vec2(0., (f - .05) / .08) : f < .28 ? vec2(1., (f - .13) / .15) :
    f < .5 ? vec2(2., (f - .28) / .22) : f < .72 ? vec2(3., (f - .5) / .22) :
    f < .87 ? vec2(4., (f - .72) / .15) : vec2(5., (f - .87) / .08);
  vec4 color = mix(tile(at, k, pick.x), tile(at, k, pick.x + 1.), clamp(pick.y, 0., 1.));
  if (f < .03) color = mix(tile(at, k - 1., 6.), color, edge(f));
  if (f > .97) color = mix(color, tile(at, k + 1., 0.), edge(f - 1.));
  float seam = ((f > .5 ? f - 1. : f) + .012) / .022;
  // Spára patří jen na válec, tedy tam, kde se obraz s barvou pruhu mění.
  float drum = smoothstep(.04, .14, distance(tile(at, k, 3.).rgb, tile(at, k + 1., 3.).rgb));
  color.rgb *= 1. - .2 * drum * exp(-seam * seam);
  gl_FragColor = color;
}`;
const SHOT = `
precision mediump float;
uniform sampler2D shot;
uniform vec2 size;
void main() { gl_FragColor = texture2D(shot, vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size); }`;

function projector() {
  const gl = canvas.getContext('webgl', {alpha: true, antialias: false, depth: false});
  if (!gl) return;
  function build(source) {
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, source]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'p');
    gl.linkProgram(program);
    return gl.getProgramParameter(program, gl.LINK_STATUS) && program;
  }
  // Polynom fáze se rozepíše, WebGL 1 neumí index pole spočítaný za běhu.
  let terms = '';
  for (let i = 0, n = 0; i < 6; i++) for (let j = 0; j < 6 - i; j++, n++) {
    terms += 'q += phase[' + n + ']' + ' * z'.repeat(i) + ' * s'.repeat(j) + ';\n';
  }
  const pole = build(POLE.replace('PHASE', terms)), shot = build(SHOT);
  if (!pole || !shot || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096) return;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const textures = [0, 1].map(unit => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const [name, value] of [['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE'], ['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR']])
      gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + name], gl[value]);
    return texture;
  });
  const at = (program, name) => gl.getUniformLocation(program, name);
  const turnAt = at(pole, 'turn');
  function upload(unit, bitmap) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
  }
  return {
    atlas(bitmap) {
      const f = format;
      canvas.width = f.width;
      canvas.height = f.height;
      gl.viewport(0, 0, f.width, f.height);
      upload(0, bitmap);
      gl.useProgram(pole);
      gl.uniform1i(at(pole, 'atlas'), 0);
      gl.uniform2f(at(pole, 'size'), f.tileW, f.tileH);
      gl.uniform2f(at(pole, 'corner'), f.left, f.top);
      gl.uniform1f(at(pole, 'height'), f.height);
      for (const name of ['axis', 'leftEdge', 'rightEdge', 'along']) gl.uniform2fv(at(pole, name), f[name]);
      gl.uniform1fv(at(pole, 'phase[0]'), f.phase);
      gl.useProgram(shot);
      gl.uniform1i(at(shot, 'shot'), 1);
      gl.uniform2f(at(shot, 'size'), f.width, f.height);
    },
    pole(turn) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(format.left, format.height - format.top - format.tileH, format.tileW, format.tileH);
      gl.useProgram(pole);
      gl.uniform1f(turnAt, turn);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
    },
    shot(bitmap) {
      if (bitmap) upload(1, bitmap);
      gl.useProgram(shot);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
}
let screen3d = projector();
canvas.addEventListener('webglcontextlost', () => { screen3d = null; reset(); });

const premultiplied = {premultiplyAlpha: 'premultiply'};
// Z blobu se obrázek dekóduje mimo hlavní vlákno. Bez fetch (otevření ze souboru) poslouží <img>.
async function picture(url) {
  try {
    const response = await fetch(url);
    if (response.ok) return await response.blob();
  } catch {}
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

// Snímky odvíjení: komprimované zůstávají v paměti, dekódovaných je vždy jen pár kolem aktuálního.
function footage() {
  const dir = film.folder + '/' + format.folder + '/posun-';
  const files = new Map(), decoded = new Map(), pending = new Set();
  let wanted = [], active = true;
  const file = i => {
    if (!files.has(i)) {
      const loading = picture(dir + String(i).padStart(3, '0') + '.webp');
      loading.catch(() => files.delete(i));
      files.set(i, loading);
    }
    return files.get(i);
  };
  function load() {
    while (active && wanted.length && pending.size < 4) {
      const i = wanted.shift();
      if (decoded.has(i) || pending.has(i)) continue;
      pending.add(i);
      file(i).then(source => createImageBitmap(source, premultiplied)).then(bitmap => {
        if (!active) return bitmap.close();
        decoded.set(i, bitmap);
        if (decoded.size > 24) {
          // Vyřadit snímek nejdál od přehrávaného, ne nejstarší: ten bývá na řadě hned teď.
          const far = [...decoded.keys()].reduce((a, b) => Math.abs(b - frame) > Math.abs(a - frame) ? b : a);
          decoded.get(far).close();
          decoded.delete(far);
        }
      }).catch(() => {}).finally(() => {
        pending.delete(i);
        if (active) { load(); schedule(); }
      });
    }
  }
  return {
    want(list) { wanted = list; load(); },
    nearest(i) {
      let best;
      for (const j of decoded.keys()) if (best === undefined || Math.abs(i - j) < Math.abs(i - best)) best = j;
      if (best === undefined) return;
      return [best, decoded.get(best)];
    },
    async warm() {
      // Nejdřív každý čtvrtý snímek, aby bylo co promítat i při rychlém posunu, potom zbytek.
      const order = Array.from({length: format.shots}, (_, i) => i).sort((a, b) => !!(a % 4) - !!(b % 4) || a - b);
      await Promise.all(Array.from({length: 4}, async () => {
        while (active && order.length) await file(order.shift()).catch(() => {});
      }));
    },
    stop() {
      active = false;
      for (const bitmap of decoded.values()) bitmap.close();
      decoded.clear();
    }
  };
}

let travel, ready=false, frame=0, turn=0, playing=true, budget=0;
let visible=false, enabled=false, seek=true, lastTime=0, raf=0, shown=null, displayed=-1;
let width,height,bar,starts,topHeight,offset,first,layoutFrame=0;
function schedule(){
  if (enabled && visible && !document.hidden && !raf) raf=requestAnimationFrame(tick);
}
function measure(){
  document.body.classList.add('laid');
  stage.classList.remove('flying');
  choices.style.height='';
  for (const link of links) link.removeAttribute('style');
  const box=stage.getBoundingClientRect();
  width=box.width; height=box.height; bar=reel.offsetTop;
  topHeight=height-bar;
  starts=links.map(link=>{
    const rect=link.getBoundingClientRect();
    const span=link.firstElementChild.getBoundingClientRect();
    return {y:rect.top-box.top,h:rect.height,x:rect.left,sw:span.width,sh:span.height};
  });
  const titleY=heading.getBoundingClientRect().top-box.top;
  const available=portrait.matches ? titleY-bar-10 : topHeight;
  const ratio=portrait.matches ? .8 : 16/9;
  const h=Math.min(available,width/ratio);
  const w=h*ratio;
  first={w,h,x:width*(portrait.matches ? .50 : .715)-w*.706,y:(available-h)/2};
  offset=box.height;
  enabled=!!screen3d && !reduce.matches && titleY>=bar && (!portrait.matches || available>120) && choices.offsetHeight<height*.83;
  if (!enabled) {
    poster.removeAttribute('style');
    return;
  }
  // The alpha poster and the first decoded frame occupy the same rectangle.
  poster.style.width=w+'px';
  poster.style.height=h+'px';
  poster.style.transform='translate('+first.x+'px,'+first.y+'px)';
  choices.style.height=choices.offsetHeight+'px';
  stage.classList.add('flying');
}
function place(progress){
  // The travelling shot reaches the lower frame edge at frame 7.
  // Fill the view by then and ease into the final composition as the pole opens.
  const zoom=ease(progress/.058);
  const unfold=ease((progress-.058)/.34);
  const wide=Math.max(topHeight*first.w/first.h,width);
  const w=lerp(first.w,lerp(wide,width,unfold),zoom);
  const h=lerp(first.h,topHeight,zoom);
  const fullX=clamp(width*(portrait.matches ? .50 : .715)-wide*.706,width-wide,0);
  const x=lerp(first.x,fullX*(1-unfold),zoom);
  canvas.style.transform='translate('+x+'px,'+first.y*(1-zoom)+'px) scale('+w/width+','+h/topHeight+')';
  const leaving=portrait.matches ? ease(progress/.036) : ease((progress-.025)/.1);
  pause.hidden=progress>.025;
  const move=ease(progress/.83);
  heading.style.opacity=1-leaving;
  for (const [i,link] of links.entries()) {
    // The lower edge of the blue ribbon clears its lettering a few frames later.
    const arrival=[.895,.906,.934][i];
    const enter=ease((progress-arrival)/(1-arrival));
    // Do not freeze a faint label when the user stops between two film frames.
    const alpha=1-leaving+Number(enter>.08);
    link.style.transition=progress>.84 ? 'opacity 100ms ease-out, visibility 100ms' : '';
    const start=starts[i];
    const splits=portrait.matches ? [0,.406,.681,1] : [0,.384,.707,1];
    const endY=bar+topHeight*splits[i];
    const endH=topHeight*(splits[i+1]-splits[i]);
    const targetX=width*(portrait.matches ? .067 : [.085,.316,.48][i]);
    const scale=Math.min((width-targetX-width*.05)/start.sw,topHeight*(i===2 ? .079 : .091)/start.sh,1.16);
    const centres=portrait.matches ? [.361,.634,.918] : [.316,.655,.943];
    const targetText=bar+topHeight*(centres[i]+(i===2 ? (1-enter)*.014 : 0));
    const y=lerp(start.y,endY,move);
    const boxH=lerp(start.h,endH,move);
    const textY=lerp(start.y+start.sh/2,targetText,move)-y-boxH/2;
    const x=(targetX-start.x)*move-(1-enter)*leaving*width*.045;
    link.style.transform='translateY('+y+'px)';
    link.style.height=boxH+'px';
    link.style.width=lerp(start.x+start.sw+2,width,move)+'px';
    link.style.opacity=alpha;
    link.style.visibility=alpha<.05?'hidden':'visible';
    link.firstElementChild.style.transform='translate('+x+'px,'+textY+'px) scale('+lerp(1,scale,move)+')';
    link.lastElementChild.style.opacity=1-leaving;
  }
}
function show(position) {
  if (canvas.hidden) {
    canvas.hidden=false;
    one('.reel picture').hidden=true;
  }
  if (displayed!==position) {place(position/(format.shots-1));displayed=position}
}
// Každé překreslení posune film aspoň o celý snímek, takže pohyb nikdy nestojí ani neškube.
const step = (from,to) => from+Math.sign(to-from)*Math.min(Math.abs(to-from),clamp(Math.round(Math.abs(to-from)*.16),1,5));
function around(from,to) {
  const list=[from];
  for (let i=from;i!==to && list.length<12;) list.push(i=step(i,to));
  for (let k=1;k<=4;k++) for (const i of [to+k,to-k]) if (i>=0 && i<format.shots) list.push(i);
  return list;
}
function tick(now) {
  raf=0;
  if (!enabled || !ready || document.hidden || !visible) return;
  const dt=clamp((now-lastTime)/1000,0,.045);
  lastTime=now;
  const box=scene.getBoundingClientRect();
  // Native anchors can leave a narrow strip under the opaque navigation bar.
  if (box.bottom<=bar+1) {
    seek=true;
    return;
  }
  const target=Math.round(clamp(-box.top/Math.max(1,scene.offsetHeight-offset)/.91)*(format.shots-1));
  if (seek) {
    // Restore a history or fragment position directly instead of playing the skipped footage.
    seek=false;
    frame=target;
    if (target) turn=0;
  }
  if (!frame && (!target || turn)) {
    if (target) {
      // Než se pruhy začnou odvíjet, dotočí se kratší cestou do výchozí polohy.
      if (turn>.5) turn-=1;
      turn-=Math.sign(turn)*Math.min(Math.abs(turn),dt*clamp(Math.abs(turn)*9,.16,1.03));
    } else if (playing) {
      turn=(turn+dt/film.turn+1)%1;
    }
    travel.want(around(0,target||12));
    screen3d.pole(turn);
    shown=null;
    show(0);
    if (playing || target) schedule();
    return;
  }
  // Film běží nejvýš šedesátkrát za sekundu i na rychlejších obrazovkách.
  budget=Math.min(budget+dt*60,1.5);
  if (budget>=.9 && frame!==target) {
    budget=Math.max(0,budget-1);
    frame=step(frame,target);
  }
  travel.want(around(frame,target));
  const found=travel.nearest(frame);
  if (found) {
    if (found[1]!==shown) screen3d.shot(found[1]);
    shown=found[1];
    show(found[0]);
  }
  if (frame!==target || !target) schedule();
}
async function reset(keepPosition=false){
  travel?.stop();
  travel=null;
  ready=false;
  const last=format.shots-1;
  format=variant();
  // Oba formáty mohou mít jiný počet snímků.
  frame=keepPosition ? Math.round(frame*(format.shots-1)/last) : 0;
  if (!keepPosition) turn=0;
  displayed=-1;shown=null;lastTime=0;
  document.body.classList.toggle('moving',!!screen3d && !reduce.matches);
  measure();
  document.body.classList.toggle('moving',enabled);
  pause.hidden=!enabled;
  if (!enabled) {
    canvas.hidden=true;one('.reel picture').hidden=false;
    heading.style.opacity=1;
    for (const part of all('.lane > *')) part.removeAttribute('style');
    return;
  }
  const current=travel=footage();
  place(frame/(format.shots-1));
  try {
    const bitmap=await createImageBitmap(await picture(film.folder+'/'+format.folder+'/sloup.webp'),premultiplied);
    if (travel!==current) return;
    screen3d.atlas(bitmap);
    bitmap.close();
  } catch {
    // Bez atlasu (třeba stránka otevřená ze souboru) zůstane úvodní obrázek a krátká stránka.
    if (travel!==current) return;
    screen3d=null;
    reset();
    return;
  }
  ready=true;
  schedule();
  if (navigator.connection?.saveData) return;
  // Zásoba snímků nesmí brzdit načtení samotné stránky.
  if (document.readyState === 'complete') current.warm();
  else addEventListener('load', () => current.warm(), {once: true});
}
function resize(){
  if (layoutFrame) return;
  layoutFrame=requestAnimationFrame(()=>{
    layoutFrame=0;
    if (reduce.matches || !enabled) return reset();
    if (format!==variant()) return reset(true);
    measure();
    if (!enabled) return reset();
    place(Math.max(0,displayed)/(format.shots-1));schedule();
  });
}
pause.addEventListener('click',()=>{
  playing=!playing;
  pause.classList.toggle('stopped',!playing);
  pause.setAttribute('aria-label',playing?'Pozastavit film':'Spustit film');
  schedule();
});
new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;
  if (!visible) seek=true;
  schedule();
}).observe(scene);
addEventListener('scroll',schedule,{passive:true});
addEventListener('resize',resize);
document.addEventListener('visibilitychange',schedule);
addEventListener('pageshow',resize);
reduce.addEventListener('change',()=>reset());
reset();
document.fonts.ready.then(resize);
