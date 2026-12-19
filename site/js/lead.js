(() => {
 const copy = document.querySelector('.lead-copy');
 const tiles = document.querySelector('.lead .tiles');
 if (!copy || !tiles) return;
 const motion = matchMedia('(prefers-reduced-motion: reduce)');
 const children = [...copy.children];
 const button = copy.querySelector('.button');
 const clamp = n => Math.min(1, Math.max(0, n));
 let frame = 0, distance = 0, bounds = [];
 function measure() {
   const top = tiles.offsetTop - copy.offsetTop;
   distance = top;
   bounds = children.map(el => ({gap:top-el.offsetTop-el.offsetHeight,height:el.offsetHeight}));
   schedule();
 }
 function paint() {
   frame = 0;
   const shift = motion.matches || button.matches(':focus-visible') ? 0 :
     Math.min(distance, Math.max(0, window.scrollY) * .79);
   copy.style.transform = shift ? 'translateY('+shift+'px)' : '';
   children.forEach((el,i) => {
     const {gap,height} = bounds[i];
     // Fade each line as the leading edge of the tiles crosses it.
     const start = Math.max(0,gap-height*.58);
     const t = clamp((shift-start)/Math.max(1,gap+height*.94-start));
     const fade = t*t*(3-2*t);
     el.style.opacity = fade ? String(1-fade) : '';
     el.style.filter = fade ? 'blur('+(fade*9)+'px)' : '';
     if(el===button) el.style.pointerEvents = fade>.65 ? 'none' : '';
   });
 }
 function schedule() {
   if(!frame) frame = requestAnimationFrame(paint);
 }
 const observer = new ResizeObserver(measure);
 observer.observe(copy);
 observer.observe(tiles);
 window.addEventListener('scroll',schedule,{passive:true});
 window.addEventListener('resize',measure);
 window.addEventListener('pageshow',measure);
 motion.addEventListener('change',schedule);
 button.addEventListener('focus',schedule);
 button.addEventListener('blur',schedule);
 measure();
})();
