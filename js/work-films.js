// Section 02 keeps the original project controls and dialog handlers.
window.initBMWork = function initBMWork(bindSwipe) {
    const section = document.getElementById('work');
    const grid = section.querySelector('.project-grid');
    const cards = [...grid.querySelectorAll('.project-card')];
    const films = [...section.querySelectorAll('.work-films video')];
    if (cards.length !== 2 || films.length !== 2) return;

    const mobile = matchMedia('(max-width:739px)');
    const reduced = matchMedia('(prefers-reduced-motion:reduce)');
    const stage = document.createElement('div');
    stage.className = 'work-stage';
    grid.before(stage);
    stage.innerHTML = `
        <div class="work-switch" role="group" aria-labelledby="workTitle">
            <button type="button"></button><button type="button"></button>
        </div>
        <div class="work-pager">
            <button type="button" class="work-back"></button>
            <span class="work-count"></span>
            <button type="button" class="work-forward"></button>
            <button type="button" class="work-auto"></button>
        </div>`;
    const tabs = [...stage.querySelectorAll('.work-switch button')];
    const count = stage.querySelector('.work-count');
    const prev = stage.querySelector('.work-back');
    const next = stage.querySelector('.work-forward');
    const auto = stage.querySelector('.work-auto');
    stage.insertBefore(grid, stage.lastElementChild);
    let current=0, offset=0, shown=-1, animation, timer;
    let onScreen=false, galleryVisible=false, automatic=true;
    let desktopHover=false;
    const other = i => 1-i;

    function labels(){
        const copy={
            sr:['Prethodni projekat','Sledeći projekat','Pauziraj smenu projekata','Pokreni smenu projekata'],
            en:['Previous project','Next project','Pause slideshow','Play slideshow'],
            ru:['Предыдущий проект','Следующий проект','Приостановить показ','Запустить показ']
        }[document.documentElement.lang] || ['Previous project','Next project','Pause slideshow','Play slideshow'];
        [prev,next,auto].forEach((button,i)=>{
            const text=copy[i===2 && !automatic ? 3 : i];
            button.setAttribute('aria-label',text);
            button.title=text;
        });
        auto.classList.toggle('paused',!automatic);
        auto.hidden=reduced.matches;
    }
    document.addEventListener('bm:langchange',labels);
    // Only a sliver of the opposite cover is needed on each side of a
    // two-item loop. No extra links, videos or gallery IDs are duplicated.
    const edges=cards.map((card,i)=>{
        card.id='work-'+card.querySelector('.project-cover').dataset.project;
        tabs[i].textContent=card.querySelector('h3').textContent;
        tabs[i].setAttribute('aria-controls',card.id);
        const edge=document.createElement('div');
        edge.className='work-edge';
        edge.setAttribute('aria-hidden','true');
        edge.append(card.querySelector('.project-cover img').cloneNode(false));
        grid.append(edge);
        return edge;
    });

    function available(){
        return !document.hidden && !reduced.matches && !document.querySelector('dialog[open]');
    }
    function playBackground(){
        const play=onScreen && available();
        films.forEach((film,i)=>{
            film.classList.toggle('active',i===shown);
            film.loop=mobile.matches || desktopHover;
            if(i!==shown || !play){ film.pause(); return; }
            film.muted=true;
            if(film.ended)film.currentTime=0;
            if(film.paused)film.play().catch(()=>{}); // poster stays visible on low-power devices
        });
    }
    function display(i){
        if(shown===i)return;
        shown=i;
        cards.forEach((card,j)=>{
            card.classList.toggle('work-current',i===j);
            tabs[j].setAttribute('aria-pressed',String(i===j));
        });
        count.textContent='0'+(i+1)+' / 02';
        playBackground();
    }
    function schedule(){
        clearTimeout(timer);
        if(mobile.matches && automatic && galleryVisible && available()){
            timer=setTimeout(()=>slide(1,true),7500);
        }
    }
    function takeControl(){
        if(!automatic)return;
        automatic=false;
        clearTimeout(timer);
        labels();
    }
    function updatePlayback(){
        playBackground();
        schedule();
    }
    function paint(value){
        offset=Math.max(-1,Math.min(1,value));
        const side=offset<0?-1:1;
        cards.forEach((card,i)=>{
            const x=(current===i?0:side)-offset;
            card.style.setProperty('--x',x);
            card.style.setProperty('--fade',Math.max(0,1-1.65*Math.abs(x)));
            edges[i].style.setProperty('--x',x+(x<0?2:-2));
        });
        display(Math.abs(offset)>=.5?other(current):current);
    }
    function stop(){cancelAnimationFrame(animation)}
    function slide(direction,byTimer=false){
        if(!mobile.matches)return;
        if(!byTimer)takeControl();
        stop();
        cancelWheel();
        const end=Math.sign(direction);
        const start=offset, began=performance.now();
        const duration=byTimer?720:160+140*Math.abs(end-start);
        function step(now){
            const t=reduced.matches?1:Math.max(0,Math.min(1,(now-began)/duration));
            const ease=byTimer ? t*t*(3-2*t) : 1-(1-t)**3;
            paint(start+(end-start)*ease);
            if(t<1){animation=requestAnimationFrame(step);return;}
            if(end)current=other(current);
            paint(0);
            cards.forEach((card,i)=>card.inert=i!==current);
            schedule();
        }
        step(began);
    }
    const cancelWheel=bindSwipe(stage,{
        surfaceScale(el){
            if(!mobile.matches || el.closest('.work-auto'))return 0;
            return Math.min(220,cards[current].clientWidth*.55);
        },
        read:()=>offset,paint,stop:()=>{takeControl();stop();},moveTo:dir=>slide(dir)
    });
    prev.onclick=()=>slide(-1);
    next.onclick=()=>slide(1);
    auto.onclick=()=>{automatic=!automatic;labels();schedule();};
    stage.addEventListener('pointerdown',e=>{
        if(mobile.matches && !e.target.closest('.work-auto'))takeControl();
    });
    stage.addEventListener('focusin',e=>{
        if(mobile.matches && !e.target.closest('.work-auto'))takeControl();
    });
    stage.addEventListener('keydown',e=>{
        if(!mobile.matches || !['ArrowLeft','ArrowRight'].includes(e.key))return;
        e.preventDefault();
        const dir=e.key==='ArrowRight'?1:-1;
        tabs[other(current)].focus({preventScroll:true});
        slide(dir);
    });
    grid.addEventListener('click',e=>{
        if(!mobile.matches || e.target!==grid)return;
        const box=cards[current].getBoundingClientRect();
        if(e.clientX<box.left)slide(-1);
        if(e.clientX>box.right)slide(1);
    });
    cards.forEach((card,i)=>{
        tabs[i].onclick=()=>slide(i-current);
        const point=()=>{
            if(mobile.matches)return;
            desktopHover=true;
            current=i;
            display(i);
            films[i].loop=true;
        };
        card.addEventListener('mouseenter',point);
        card.addEventListener('focusin',point);
        card.addEventListener('pointerdown',point);
        films[i].addEventListener('ended',()=>{
            if(!mobile.matches && !desktopHover && i===shown){
                current=other(i);
                display(current);
            }
        });
    });
    function release(){
        if(mobile.matches)return;
        desktopHover=false;
        playBackground();
    }
    grid.addEventListener('mouseleave',release);
    grid.addEventListener('focusout',e=>{if(!grid.contains(e.relatedTarget))release();});

    function layout(){
        stop();
        cancelWheel();
        desktopHover=false;
        cards.forEach((card,i)=>{
            card.inert=mobile.matches && current!==i;
            if(mobile.matches){
                card.querySelector('.project-preview-video').pause();
                card.querySelector('.project-cover').classList.remove('is-playing');
            }
        });
        labels();
        paint(0);
        updatePlayback();
    }
    mobile.addEventListener('change',layout);
    reduced.addEventListener('change',layout);
    document.addEventListener('visibilitychange',updatePlayback);
    const dialogs=new MutationObserver(updatePlayback);
    document.querySelectorAll('dialog').forEach(dialog=>dialogs.observe(dialog,{attributes:true,attributeFilter:['open']}));
    new IntersectionObserver(([entry])=>{
        onScreen=entry.isIntersecting;
        playBackground();
    }).observe(section);
    new IntersectionObserver(([entry])=>{
        galleryVisible=entry.intersectionRatio>=.35;
        schedule();
    },{threshold:[0,.35]}).observe(grid);
    layout();
};
