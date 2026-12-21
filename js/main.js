/* ============================================
   BM DESIGN01 — MAIN INTERACTION ENGINE
   Smooth navigation, project showcase, style selection & inquiry modal
============================================ */
(() => {
    'use strict';

    const init = () => {
        const site = window.BM_SITE || { collections: [], projects: [], styles: [] };
        const dictionary = typeof translations === 'object' ? translations : {};

        const $ = id => document.getElementById(id);
        const navbar = $('navbar');
        const hamburger = $('hamburgerBtn');
        const mobileMenu = $('mobileMenu');
        const mobileLinks = document.querySelectorAll('.mobile-link');
        const scrollProgress = $('scrollProgress');

        const projectDialog = $('projectDialog');
        const inquiryDialog = $('inquiryDialog');
        const inquiryForm = $('inquiryForm');
        const collectionSelect = $('collectionSelect');
        const formResult = $('formResult');

        const selectedStyles = new Set();
        let currentProject = null;
        let currentCollection = null;
        let submitting = false;

        const getLang = () => window.BM_i18n ? window.BM_i18n.getCurrentLang() : (document.documentElement.lang || 'en');

        const fallback = {
            'ui.project_video': { sr: 'Projektni film', en: 'Project film', ru: 'Фильм проекта' },
            'ui.project_gallery': { sr: 'Galerija projekta', en: 'Project gallery', ru: 'Галерея проекта' },
            'ui.project_collection': { sr: 'Istražite povezanu kolekciju', en: 'Explore the related collection', ru: 'Посмотреть связанную коллекцию' },
            'ui.open_image': { sr: 'Otvorite celu sliku', en: 'Open full image', ru: 'Открыть изображение целиком' },
            'ui.style_limit_reached': { sr: 'Ova kolekcija uključuje do 3 stila. Uklonite jedan pre novog izbora.', en: 'This collection includes up to 3 styles. Remove one before choosing another.', ru: 'Эта коллекция включает до 3 стилей. Снимите один выбор, прежде чем добавить другой.' },
            'ui.sending': { sr: 'Slanje upita…', en: 'Sending inquiry…', ru: 'Отправка запроса…' },
            'ui.inquiry_sent': { sr: 'Upit je poslat. Dogovor o detaljima sledi putem emaila.', en: 'Inquiry sent. The details will be discussed by email.', ru: 'Запрос отправлен. Детали будут согласованы по электронной почте.' },
            'ui.inquiry_error': { sr: 'Upit nije poslat. Pokušajte ponovo ili pišite na collab@bmdesign01.com.', en: 'The inquiry was not sent. Please try again or email collab@bmdesign01.com.', ru: 'Запрос не отправлен. Попробуйте ещё раз или напишите на collab@bmdesign01.com.' }
        };

        const t = key => {
            const lang = getLang();
            return dictionary[key]?.[lang] || dictionary[key]?.sr || fallback[key]?.[lang] || fallback[key]?.sr || '';
        };

        const styleBoxes = () => inquiryForm ? [...inquiryForm.querySelectorAll('input[name="styles"]')] : [];
        const collectionName = col => col ? t(`offer.${col.id}.name`) || col.id : '';

        const priceText = col => {
            if (!col || col.price === null || col.price === undefined) return t('offer.on_request');
            const lang = getLang();
            const locale = lang === 'en' ? 'en-GB' : lang === 'ru' ? 'ru-RU' : 'sr-Latn-RS';
            return `${t('offer.from')} ${new Intl.NumberFormat(locale).format(col.price)} €`.trim();
        };

        const setButtonLabel = (button, value) => {
            if (!button) return;
            const label = button.querySelector('[data-i18n], span:not([aria-hidden="true"])');
            if (label) label.textContent = value;
            else button.textContent = value;
        };

        /* ============================================
           SCROLL — rAF throttled, passive
        ============================================ */
        let ticking = false;
        const onScroll = () => {
            const scrollTop = window.scrollY;
            if (navbar) {
                navbar.classList.toggle('scrolled', scrollTop > 40);
            }
            if (scrollProgress) {
                const docHeight = document.documentElement.scrollHeight - window.innerHeight;
                if (docHeight > 0) {
                    scrollProgress.style.transform = `scaleX(${Math.min(1, Math.max(0, scrollTop / docHeight))})`;
                }
            }
            ticking = false;
        };

        window.addEventListener('scroll', () => {
            if (!ticking) {
                requestAnimationFrame(onScroll);
                ticking = true;
            }
        }, { passive: true });
        onScroll();

        /* ============================================
           MOBILE NAVIGATION
        ============================================ */
        const closeMobileMenu = () => {
            if (!hamburger || !mobileMenu) return;
            hamburger.classList.remove('active');
            hamburger.setAttribute('aria-expanded', 'false');
            mobileMenu.classList.remove('active');
            mobileMenu.setAttribute('aria-hidden', 'true');
            document.body.style.overflowY = '';
        };

        if (hamburger && mobileMenu) {
            hamburger.addEventListener('click', () => {
                const isOpen = hamburger.classList.toggle('active');
                hamburger.setAttribute('aria-expanded', String(isOpen));
                mobileMenu.classList.toggle('active', isOpen);
                mobileMenu.setAttribute('aria-hidden', String(!isOpen));
                document.body.style.overflowY = isOpen ? 'hidden' : '';
            });

            mobileLinks.forEach(link => link.addEventListener('click', closeMobileMenu));
        }

        /* ============================================
           CREATIVE STYLES SELECTION
        ============================================ */

        const styleGrid = document.querySelector('#styles .styles-grid');
        const examples = Array.from(styleGrid.querySelectorAll('.style-card'));
        const swatches = document.createElement('div');
        swatches.className = 'style-swatches';
        swatches.setAttribute('role','group');
        swatches.setAttribute('aria-labelledby','stylesTitle');

        const count = examples.length;
        const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
        const rail = document.createElement('div');
        rail.className = 'style-rail';
        const arrows = [-1,1].map(step=>{
            const button = document.createElement('button');
            button.type='button';
            button.className='rail-arrow';
            button.onclick=()=>moveTo(target+step);
            return button;
        });
        const indicator=document.createElement('output');
        indicator.className='rail-count';
        const wrapIndex = n => (n+count)%count;
        let current=-1, position=count, frame;
        // Only the middle set is in the tab order. The two visual buffers
        // let swipes cross the boundary between 09 and 01 without a gap.
        const tiles = Array.from({length:count*3},(_,n)=>{
            const card=examples[n%count];
            const tile=document.createElement('button');
            tile.type='button';
            tile.tabIndex=-1;
            if(n<count || n>=2*count) tile.setAttribute('aria-hidden','true');
            tile.setAttribute('aria-controls',card.id='preview-'+card.dataset.style);
            const image=card.querySelector('.artwork').cloneNode(true);
            image.setAttribute('aria-hidden','true');
            tile.append(image,card.querySelector('.style-number').cloneNode(true));
            tile.onclick=()=>moveTo(n);
            swatches.append(tile);
            return tile;
        });

        // One fractional slide position drives both strips. The adjacent
        // images stay in the frame even when the current card changes.
        const film=document.createElement('div');
        film.className='style-film';
        film.append(...tiles);
        swatches.append(film);
        const photos=examples.map(card=>card.querySelector('.style-image'));
        const art=photos.map(photo=>photo.querySelector('.artwork'));
        const strips=photos.map((photo,i)=>{
            const strip=document.createElement('span');
            strip.className='photo-film';
            const adjacent=offset=>{
                const copy=art[wrapIndex(i+offset)].cloneNode(true);
                copy.setAttribute('aria-hidden','true');
                return copy;
            };
            photo.prepend(strip);
            strip.append(adjacent(-1),art[i],adjacent(1));
            return strip;
        });
        let progress=count, pitch=0, origin=0, target=count;
        function measure(){
            const first=tiles[0].getBoundingClientRect();
            pitch=(tiles[count].getBoundingClientRect().left-first.left)/count;
            origin=(swatches.clientWidth-tiles[0].offsetWidth)/2;
            paint(progress);
        }
        function paint(value){
            progress=value;
            position=Math.round(value);
            const index=wrapIndex(position);
            if(current!==index){
                if(current>=0) examples[current].hidden=true;
                current=index;
                examples[current].hidden=false;
                tiles.forEach((tile,i)=>{
                    tile.setAttribute('aria-pressed',String(i%count===index));
                    tile.tabIndex=i===count+index?0:-1;
                });
                indicator.textContent=String(index+1).padStart(2,'0')+'  /  '+String(count).padStart(2,'0');
            }
            film.style.transform='translate3d('+(origin-value*pitch)+'px,0,0)';
            strips[current].style.transform='translate3d('+((position-value-1)*100)+'%,0,0)';
        }
        function stop(){
            cancelAnimationFrame(frame);
        }
        function moveTo(n,instant=false){
            stop();
            cancelStyleWheel();
            target=n;
            const start=progress, began=performance.now();
            const duration=Math.min(380,145+115*Math.abs(n-start));
            function tick(now){
                const t=instant||reduceMotion.matches?1:Math.max(0,Math.min(1,(now-began)/duration));
                if(t<1){
                    paint(n+(start-n)*(1-t)**3);
                    frame=requestAnimationFrame(tick);
                }else{
                    target=count+wrapIndex(n);
                    paint(target);
                    if(swatches.contains(document.activeElement)) tiles[target].focus({preventScroll:true});
                }
            }
            tick(began);
        }
        function previewStyle(id,jump=false){
            const index=examples.findIndex(card=>card.dataset.style===id);
            if(index<0) return;
            moveTo(count+index,true);
            if(jump){
                examples[index].focus({preventScroll:true});
                styleGrid.scrollIntoView({block:'center'});
            }
        }
        swatches.addEventListener('keydown',e=>{
            const keys={ArrowLeft:target-1,ArrowRight:target+1,Home:count,End:count*2-1};
            if(!Object.hasOwn(keys,e.key)) return;
            e.preventDefault();
            moveTo(keys[e.key]);
        });
        // Use a fixed release threshold in CSS pixels, independent of screen size.
        const shortSwipe=14, flick=9;
        function surfaceScale(el,point){
            if(swatches.contains(el)) return pitch;
            // Some mobile browsers report the button rather than the image inside it.
            if(!el.closest('.style-card')) return 0;
            const rect=photos[current].getBoundingClientRect();
            if(point.clientY<rect.top || point.clientY>rect.bottom) return 0;
            return Math.min(220,rect.width*.55);
        }
        // Both galleries use the same touch, mouse and trackpad thresholds.
        function bindSwipe(surface,{surfaceScale,read,paint,stop,moveTo}){
            let drag, settling, suppressTap=false, wheelStart=null;
            function cancelWheel(){
                clearTimeout(settling);
                wheelStart=null;
            }
            function beginSwipe(e,point,id){
                suppressTap=false;
                const scale=surfaceScale(e.target,point);
                if(!scale) return;
                drag={id,x:point.clientX,y:point.clientY,time:e.timeStamp,scale};
            }
            function trackSwipe(e,point,id){
                const d=drag;
                if(!d || d.id!==id) return;
                const dx=d.x-point.clientX,dy=d.y-point.clientY;
                if(!d.active){
                    // Ignore initial finger jitter and leave vertical scrolling native.
                    if(Math.abs(dy)>9 && Math.abs(dy)>Math.abs(dx)*1.25){drag=null;return;}
                    if(Math.abs(dx)<4 || Math.abs(dx)<Math.abs(dy))return;
                    cancelWheel();
                    stop();
                    d.start=read();
                    d.active=suppressTap=true;
                    if(e.type==='pointermove' && e.buttons) surface.setPointerCapture(id);
                    surface.classList.add('scrubbing');
                }
                if(e.cancelable && e.type==='touchmove')e.preventDefault();
                const v=d.start+dx/d.scale;
                paint(v);
            }
            function finishSwipe(e,point,id,cancelled=false){
                const d=drag;
                if(!d || d.id!==id) return;
                // Short flicks can arrive with no intermediate move event.
                if(!cancelled && !d.active) trackSwipe(e,point,id);
                if(!d.active){drag=null;return;}
                drag=null;
                surface.classList.remove('scrubbing');
                const dx=d.x-point.clientX;
                const threshold=e.timeStamp-d.time<240 ? flick : shortSwipe;
                let next=Math.round(read());
                if(!cancelled && Math.abs(dx)>=threshold && next===Math.round(d.start)){
                    next+=Math.sign(dx);
                }
                moveTo(next);
            }
            // A native touch stream, where available, takes over from pointerdown.
            // Keep its target on the grid so the gesture survives a card change.
            surface.addEventListener('touchstart',e=>{
                if(e.touches.length===1) beginSwipe(e,e.touches[0],'finger');
                else if(drag) finishSwipe(e,e.touches[0],drag.id,true);
            },{passive:true});
            surface.addEventListener('touchmove',e=>{
                if(e.touches.length===1) trackSwipe(e,e.touches[0],'finger');
            },{passive:false});
            surface.addEventListener('touchend',e=>finishSwipe(e,e.changedTouches[0],'finger'));
            surface.addEventListener('touchcancel',e=>finishSwipe(e,e.changedTouches[0],'finger',true));
            surface.addEventListener('pointerdown',e=>{
                if(e.isPrimary && e.button===0) beginSwipe(e,e,e.pointerId);
            });
            window.addEventListener('pointermove',e=>trackSwipe(e,e,e.pointerId),{passive:true});
            window.addEventListener('pointerup',e=>finishSwipe(e,e,e.pointerId));
            window.addEventListener('pointercancel',e=>finishSwipe(e,e,e.pointerId,true));
            surface.addEventListener('lostpointercapture',e=>{
                if(e.target===surface)finishSwipe(e,e,e.pointerId,true);
            });
            surface.addEventListener('click',e=>{
                if(suppressTap && e.detail){
                    e.preventDefault();
                    e.stopPropagation();
                    suppressTap=false;
                }
            },true);
            surface.addEventListener('wheel',e=>{
                if(e.ctrlKey || drag)return;
                const dx=e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX;
                if(!dx || (!e.shiftKey && Math.abs(dx)<=Math.abs(e.deltaY)))return;
                const scale=surfaceScale(e.target,e);
                if(!scale)return;
                e.preventDefault();
                stop();
                clearTimeout(settling);
                if(wheelStart===null)wheelStart=read();
                const delta=dx*(e.deltaMode===1?16:1)/scale;
                paint(read()+delta);
                settling=setTimeout(()=>{
                    const offset=read()-wheelStart;
                    let next=Math.round(read());
                    if(next===Math.round(wheelStart) && Math.abs(offset)*scale>=shortSwipe)next+=Math.sign(offset);
                    wheelStart=null;
                    moveTo(next);
                },90);
            },{passive:false});
            return cancelWheel;
        }
        const cancelStyleWheel=bindSwipe(styleGrid,{
            surfaceScale,read:()=>progress,
            paint:v=>paint(Math.max(4,Math.min(tiles.length-5,v))),
            stop,moveTo
        });
        function namePreviews(){
            const labels={sr:['Prethodni stil','Sledeći stil'],ru:['Предыдущий стиль','Следующий стиль'],en:['Previous style','Next style']};
            arrows.forEach((button,i)=>button.setAttribute('aria-label',(labels[getLang()]||labels.en)[i]));
            tiles.forEach((tile,n)=>{
                const card=examples[n%count];
                const title=card.querySelector('strong').textContent;
                const label=card.querySelector('.style-local-name').textContent;
                tile.setAttribute('aria-label',title===label?title:title+' · '+label);
            });
        }
        rail.append(swatches,arrows[0],indicator,arrows[1]);
        styleGrid.prepend(rail);
        styleGrid.classList.add('editorial-styles');
        examples.forEach(card=>card.hidden=true);
        namePreviews();
        document.addEventListener('bm:langchange',namePreviews);
        previewStyle(examples[0].dataset.style);
        measure();
        new ResizeObserver(measure).observe(swatches);

        // Each collection gallery moves its own original cards. Do not duplicate
        // interactive content or copy form and selection state.
        function initCollectionGallery(selector,titleId,prefix){
            const grid=document.querySelector(selector);
            if(!grid) return;
            const cards=Array.from(grid.querySelectorAll('article[data-collection]'));
            if(cards.length<3) return;
            const mobile=matchMedia('(max-width:989px)');
            const holder=document.createElement('div');
            holder.className='collection-gallery';
            holder.style.setProperty('--total',cards.length);
            const nav=document.createElement('div');
            nav.className='collection-nav';
            nav.setAttribute('role','group');
            nav.setAttribute('aria-labelledby',titleId);
            grid.before(holder);
            holder.append(nav,grid);
            let index=0, offset=0, animation;
            const choices=cards.map((card,i)=>{
                const button=document.createElement('button');
                button.type='button';
                button.setAttribute('aria-controls',card.id=prefix+'-'+card.dataset.collection);
                button.onclick=()=>go(i);
                nav.append(button);
                return button;
            });
            choices.forEach((button,i)=>button.append(cards[i].querySelector('h4 span').cloneNode(true)));
            const wrap=n=>(n%cards.length+cards.length)%cards.length;
            function nearest(distance){
                const d=wrap(distance);
                return d>cards.length/2 || (d===cards.length/2 && distance<0) ? d-cards.length : d;
            }
            function paintCards(value,limit=1){
                if(!mobile.matches)return;
                offset=Math.max(-limit,Math.min(limit,value));
                cards.forEach((card,i)=>{
                    const x=nearest(i-index-offset);
                    const weight=Math.max(0,1-Math.abs(x));
                    card.style.setProperty('--slide',x);
                    card.style.setProperty('--weight',weight);
                    card.style.setProperty('--copy-opacity',Math.max(0,2*weight-1));
                });
                nav.style.setProperty('--current',wrap(index+Math.round(offset)));
            }
            function stopMotion(){cancelAnimationFrame(animation)}
            function sync(){
                stopMotion();
                cancelWheel();
                const active=mobile.matches;
                nav.hidden=!active;
                cards.forEach((card,i)=>{
                    card.inert=active && index!==i;
                    choices[i].setAttribute('aria-pressed',String(index===i));
                });
                if(active)paintCards(0);
            }
            function go(n){
                if(!mobile.matches)return;
                stopMotion();
                cancelWheel();
                const to=nearest(n-index);
                const from=offset, start=performance.now();
                const duration=150+120*Math.abs(to-from);
                function step(now){
                    const t=reduceMotion.matches?1:Math.min(1,Math.max(0,(now-start)/duration));
                    if(t<1){
                        paintCards(to+(from-to)*(1-t)**3,cards.length/2);
                        animation=requestAnimationFrame(step);
                        return;
                    }
                    if(to){
                        const previous=cards[index];
                        index=wrap(n);
                        if(previous.contains(document.activeElement)) choices[index].focus({preventScroll:true});
                        previous.querySelector('details').open=false;
                    }
                    sync();
                }
                step(start);
            }
            const cancelWheel=bindSwipe(holder,{
                surfaceScale(el){
                    if(!mobile.matches || el.closest('details[open] .collection-full'))return 0;
                    return Math.min(220,cards[index].clientWidth*.55);
                },
                read:()=>index+offset,paint:v=>paintCards(v-index),
                stop:stopMotion,moveTo:go
            });
            nav.addEventListener('keydown',e=>{
                const keys={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:cards.length-1};
                if(!Object.hasOwn(keys,e.key))return;
                e.preventDefault();
                choices[wrap(keys[e.key])].focus({preventScroll:true});
                go(keys[e.key]);
            });
            grid.addEventListener('click',e=>{
                if(!mobile.matches || e.target!==grid)return;
                const box=cards[index].getBoundingClientRect();
                if(e.clientX<box.left)go(index-1);
                if(e.clientX>box.right)go(index+1);
            });
            mobile.addEventListener('change',sync);
            sync();
        }
        window.initBMWork?.(bindSwipe);
        initCollectionGallery('#collections .collection-grid-standard','signatureTitle','signature');
        initCollectionGallery('#collections .collection-grid-campaign','campaignTitle','campaign');
        const updateSelectedStyles = () => {
            refreshTray();
            document.querySelectorAll('[data-style]').forEach(btn => {
                const selected = selectedStyles.has(btn.dataset.style);
                btn.setAttribute('aria-pressed', String(selected));
                btn.classList.toggle('is-selected', selected);
            });
            tiles.forEach((tile,n)=>tile.classList.toggle('saved',selectedStyles.has(examples[n%count].dataset.style)));
            const countEl = $('selectedStyleCount');
            if (countEl) countEl.textContent = String(selectedStyles.size);
            const bar = $('selectedStylesBar');
            if (bar) bar.hidden = selectedStyles.size === 0;
        };

        /* ============================================
           MODALS & DIALOGS (MONTÉ / COSMOS & INQUIRY)
        ============================================ */
        const syncDialogScroll = () => {
            document.body.classList.toggle('dialog-open', Boolean(projectDialog?.open || inquiryDialog?.open));
        };

        const openDialog = dialog => {
            if (!dialog || dialog.open) return;
            dialog.showModal();
            syncDialogScroll();
        };

        const closeProject = () => {
            const video = $('projectVideo');
            if (video) video.pause();
            if (projectDialog?.open) projectDialog.close();
        };

        const updateProjectCopy = () => {
            if (!currentProject) return;
            if ($('projectTitle')) $('projectTitle').textContent = currentProject.title || '';
            if ($('projectSubtitle')) $('projectSubtitle').textContent = t(currentProject.subtitleKey);
            const related = site.collections.find(c => c.id === currentProject.collection);
            const btn = $('projectCollectionButton');
            if (btn) {
                btn.dataset.inquire = related?.id || 'custom';
                setButtonLabel(btn, `${t('ui.project_collection')} · ${collectionName(related) || t('offer.custom.name')}`);
            }
            $('projectVideo')?.setAttribute('aria-label', t('ui.project_video'));
            $('projectGallery')?.setAttribute('aria-label', t('ui.project_gallery'));
            $('projectGallery')?.querySelectorAll('figure').forEach(fig => {
                const idx = Number(fig.dataset.galleryIndex);
                const asset = currentProject.gallery?.[idx];
                if (!asset) return;
                const capSpan = fig.querySelector('.gallery-caption-text');
                const openSpan = fig.querySelector('.gallery-open-label');
                if (capSpan && asset.captionKey) capSpan.textContent = t(asset.captionKey) || asset.alt;
                if (openSpan) openSpan.textContent = t('ui.open_image');
            });
        };

        const openProject = id => {
            const project = site.projects.find(item => item.id === id);
            if (!project || !projectDialog) return;
            currentProject = project;

            const video = $('projectVideo');
            if (video) {
                video.pause();
                video.controls = true;
                video.autoplay = false;
                video.preload = 'metadata';
                video.hidden = !project.film;
                video.removeAttribute('src');
                if (project.film) {
                    video.src = project.film;
                    if (project.cover) video.poster = project.cover;
                    else video.removeAttribute('poster');
                }
                video.load();
            }

            const gallery = $('projectGallery');
            if (gallery) {
                gallery.replaceChildren();
                (project.gallery || []).forEach((asset, index) => {
                    if (!asset?.src) return;
                    const figure = document.createElement('figure');
                    figure.dataset.galleryIndex = String(index);

                    const link = document.createElement('a');
                    link.className = 'gallery-image-link';
                    link.href = asset.src;
                    link.target = '_blank';
                    link.rel = 'noopener noreferrer';

                    const image = document.createElement('img');
                    image.src = asset.src;
                    image.alt = asset.alt || `${project.title} — ${index + 1}`;
                    image.loading = 'lazy';
                    image.decoding = 'async';
                    if (asset.width) image.width = asset.width;
                    if (asset.height) image.height = asset.height;
                    link.append(image);
                    figure.append(link);

                    const caption = document.createElement('figcaption');
                    const label = document.createElement('span');
                    label.className = 'gallery-caption-text';
                    label.textContent = t(asset.captionKey) || asset.alt || project.title;

                    const action = document.createElement('a');
                    action.className = 'gallery-open-label';
                    action.href = asset.src;
                    action.target = '_blank';
                    action.rel = 'noopener noreferrer';
                    action.textContent = t('ui.open_image');

                    caption.append(label, action);
                    figure.append(caption);
                    gallery.append(figure);
                });
            }

            updateProjectCopy();
            openDialog(projectDialog);
            projectDialog.scrollTop = 0;
        };

        const hideResult = () => {
            if (!formResult) return;
            formResult.hidden = true;
            formResult.replaceChildren();
        };

        const setResult = (message, error = false) => {
            if (!formResult) return;
            formResult.replaceChildren();
            const p = document.createElement('p');
            p.textContent = message;
            formResult.append(p);
            formResult.hidden = false;
            formResult.dataset.state = error ? 'error' : 'success';
            formResult.setAttribute('role', 'status');
        };

        const styleLimit = () => Math.max(1, Number(currentCollection?.maxStyles) || 9);

        const updateStyleHint = () => {
            const max = styleLimit();
            const key = max === 1 ? 'offer.styles_one' : max === 3 ? 'offer.styles_three' : 'offer.styles_custom';
            if ($('styleLimitHint')) $('styleLimitHint').textContent = t(key);
        };

        const trimStyles = () => {
            const checked = styleBoxes().filter(box => box.checked);
            checked.slice(styleLimit()).forEach(box => { box.checked = false; });
            updateStyleHint();
        };

        // Reuse the original collection and style artwork inside the inquiry.
        const bodyScroll = inquiryDialog.querySelector('.inquiry-layout');
        const photoByStyle = new Map(examples.map((card,i)=>[card.dataset.style,art[i]]));
        function stylePhoto(id){
            const picture=photoByStyle.get(id).cloneNode(false);
            picture.removeAttribute('role');
            picture.removeAttribute('aria-label');
            picture.setAttribute('aria-hidden','true');
            return picture;
        }
        styleBoxes().forEach(input=>input.nextElementSibling.prepend(stylePhoto(input.value)));

        function showPickedStyles(){
            const checked=styleBoxes().filter(input=>input.checked);
            $('pickedCount').textContent=checked.length?'('+checked.length+')':'';
            $('pickedPhotos').replaceChildren(...checked.map(input=>stylePhoto(input.value)));
        }
        function showOfferPicture(id){
            const picture=$('offerPicture');
            if(picture.dataset.id===id)return;
            const source=document.querySelector('.collection-card[data-collection="'+id+'"] .collection-visual :is(img,.artwork)');
            if(!source)return;
            const preview=source.cloneNode(false);
            if(preview.tagName==='IMG'){
                preview.loading='eager';
                preview.alt='';
            }
            picture.replaceChildren(preview);
            picture.dataset.id=id;
        }

        // On-screen keyboards can shrink or move the visible portion of a
        // mobile page without changing the CSS layout viewport.
        const viewport=window.visualViewport;
        let fitFrame;
        function fitInquiry(){
            if(!inquiryDialog.open || !viewport || viewport.scale!==1)return;
            cancelAnimationFrame(fitFrame);
            fitFrame=requestAnimationFrame(()=>{
                if(!inquiryDialog.open)return;
                inquiryDialog.style.setProperty('--visible-height',viewport.height+'px');
                inquiryDialog.style.setProperty('--visible-top',viewport.offsetTop+'px');
                const input=document.activeElement;
                if(!bodyScroll.contains(input) || !input.matches('input,textarea,select'))return;
                const rect=(input.closest('.field,.style-option,.offer-picker')||input).getBoundingClientRect();
                const area=bodyScroll.getBoundingClientRect();
                if(rect.bottom>area.bottom-10)bodyScroll.scrollTop+=rect.bottom-area.bottom+10;
                else if(rect.top<area.top+10)bodyScroll.scrollTop+=rect.top-area.top-10;
            });
        }
        viewport?.addEventListener('resize',fitInquiry);
        viewport?.addEventListener('scroll',fitInquiry);
        inquiryDialog.addEventListener('focusin',fitInquiry);
        inquiryDialog.addEventListener('close',()=>{
            inquiryDialog.querySelectorAll('details').forEach(item=>item.open=false);
            inquiryDialog.style.removeProperty('--visible-top');
            inquiryDialog.style.removeProperty('--visible-height');
        });
        inquiryForm.addEventListener('reset',()=>queueMicrotask(showPickedStyles));

        const renderCollection = () => {
            if (!currentCollection) return;
            refreshTray();
            showOfferPicture(currentCollection.id);
            showPickedStyles();
            if ($('inquiryTitle')) $('inquiryTitle').textContent = collectionName(currentCollection);
            if ($('inquiryPrice')) $('inquiryPrice').textContent = priceText(currentCollection);
            if ($('inquiryGoal')) $('inquiryGoal').textContent = t(`offer.${currentCollection.id}.goal`);

            const includes = $('inquiryIncludes');
            if (includes) {
                includes.replaceChildren();
                for (let i = 0; i < 40; i++) {
                    const copy = t(`offer.${currentCollection.id}.item${i}`);
                    if (!copy) break;
                    const li = document.createElement('li');
                    li.textContent = copy;
                    includes.append(li);
                }
            }
            if (collectionSelect) collectionSelect.value = currentCollection.id;
            updateStyleHint();
            if ($('inquiryDeliveryNote')) $('inquiryDeliveryNote').textContent = t('offer.disclaimer');
        };

        const openInquiry = (id = 'custom', carryStyles = true) => {
            const collection = site.collections.find(c => c.id === id) || site.collections.find(c => c.id === 'custom') || site.collections[0];
            if (!collection || !inquiryDialog || !inquiryForm) return;
            const show = () => {
                currentCollection = collection;
                hideResult();
                if (carryStyles) styleBoxes().forEach(box => { box.checked = selectedStyles.has(box.value); });
                trimStyles();
                renderCollection();
                openDialog(inquiryDialog);
                bodyScroll.scrollTop = 0;
                fitInquiry();
            };
            if (projectDialog?.open) {
                closeProject();
                requestAnimationFrame(show);
            } else show();
        };

        /* ============================================
           EVENT DELEGATION
        ============================================ */
        document.addEventListener('click', event => {
            const target = event.target instanceof Element ? event.target : null;
            if (!target) return;

            if (target.closest('[data-close-project]')) { closeProject(); return; }
            if (target.closest('[data-close-inquiry]')) { inquiryDialog?.close(); return; }

            const projectBtn = target.closest('[data-project]');
            if (projectBtn) {
                event.preventDefault();
                openProject(projectBtn.dataset.project);
                return;
            }

            const inquiryBtn = target.closest('[data-inquire]');
            if (inquiryBtn) {
                event.preventDefault();
                openInquiry(inquiryBtn.dataset.inquire);
                return;
            }

            const styleBtn = target.closest('[data-style]');
            if (styleBtn) {
                const id = styleBtn.dataset.style;
                if (!site.styles.some(s => s.id === id)) return;
                if (selectedStyles.has(id)) selectedStyles.delete(id);
                else selectedStyles.add(id);
                updateSelectedStyles();
            }
        });

        $('styleInquiry')?.addEventListener('click', () => openInquiry('custom'));

        [projectDialog, inquiryDialog].filter(Boolean).forEach(dialog => {
            dialog.addEventListener('close', () => {
                if (dialog === projectDialog) $('projectVideo')?.pause();
                syncDialogScroll();
            });
            dialog.addEventListener('click', event => {
                if (event.target !== dialog) return;
                const bounds = dialog.getBoundingClientRect();
                const outside = event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
                if (outside) dialog.close();
            });
        });

        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') closeMobileMenu();
        });

        collectionSelect?.addEventListener('change', () => {
            currentCollection = site.collections.find(c => c.id === collectionSelect.value) || currentCollection;
            trimStyles();
            renderCollection();
            hideResult();
        });

        styleBoxes().forEach(box => box.addEventListener('change', () => {
            const checked = styleBoxes().filter(input => input.checked);
            const limit = styleLimit();
            if (checked.length > limit) {
                if (limit === 1) {
                    checked.filter(input => input !== box).forEach(input => { input.checked = false; });
                } else {
                    box.checked = false;
                    if ($('styleLimitHint')) $('styleLimitHint').textContent = t('ui.style_limit_reached');
                }
            } else {
                updateStyleHint();
            }
            selectedStyles.clear();
            styleBoxes().filter(b=>b.checked).forEach(b=>selectedStyles.add(b.value));
            showPickedStyles();
            updateSelectedStyles();
            hideResult();
        }));

        const fieldLabel = name => {
            const input = inquiryForm?.elements.namedItem(name);
            const label = input?.id ? inquiryForm.querySelector(`label[for="${input.id}"]`) : null;
            return label?.textContent.trim() || name;
        };

        const sanitize = str => String(str || '').replace(/[<>]/g, '').trim();

        if (inquiryForm) {
            inquiryForm.addEventListener('input', hideResult);
            inquiryForm.addEventListener('change', hideResult);
            inquiryForm.addEventListener('submit', async event => {
                event.preventDefault();
                if (submitting || !currentCollection) return;

                if (!inquiryForm.reportValidity()) return;

                const fields = new FormData(inquiryForm);
                const data = {
                    type: 'booking',
                    service: collectionName(currentCollection),
                    name: sanitize(fields.get('name')),
                    email: sanitize(fields.get('email')),
                    brand: sanitize(fields.get('brand')),
                    social: sanitize(fields.get('social')),
                    styles: fields.getAll('styles').map(id => site.styles.find(s => s.id === id)?.name || id),
                    details: [
                        sanitize(fields.get('details')),
                        `${fieldLabel('location')}: ${sanitize(fields.get('location')) || '—'}`,
                        `${fieldLabel('timeframe')}: ${sanitize(fields.get('timeframe')) || '—'}`
                    ].join('\n\n')
                };

                submitting = true;
                const submitBtn = $('inquirySubmit');
                if (submitBtn) {
                    submitBtn.disabled = true;
                    setButtonLabel(submitBtn, t('ui.sending'));
                }
                hideResult();

                const abort = new AbortController();
                const timeout = setTimeout(() => abort.abort(), 20000);

                try {
                    const response = await fetch('/api/contact', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(data),
                        signal: abort.signal
                    });
                    if (!response.ok) throw new Error('Inquiry delivery failed');
                    setResult(t('ui.inquiry_sent'));
                    inquiryForm.reset();
                    selectedStyles.clear();
                    updateSelectedStyles();
                    if (collectionSelect) collectionSelect.value = currentCollection.id;
                } catch {
                    setResult(t('ui.inquiry_error'), true);
                } finally {
                    clearTimeout(timeout);
                    submitting = false;
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        setButtonLabel(submitBtn, t('offer.cta'));
                    }
                }
            });
        }

        // Sync dynamic modals on language change
        document.addEventListener('bm:langchange', () => {
            updateProjectCopy();
            renderCollection();
        });

        // Smooth scroll for anchor links
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', function (e) {
                const href = this.getAttribute('href');
                if (!href || href === '#') return;
                const target = document.querySelector(href);
                if (target) {
                    e.preventDefault();
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            });
        });

        /* ============================================
           INTERACTIVE STORYTELLING & HOVER FILM PREVIEW
        ============================================ */
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

        // 1. Desktop Hover Video Preview on MONTÉ & COSMOS
        if (finePointer && !reducedMotion) {
            document.querySelectorAll('.project-cover[data-preview-video]').forEach(cover => {
                const videoEl = cover.querySelector('.project-preview-video');
                const src = cover.getAttribute('data-preview-video');
                if (!videoEl || !src) return;
                let loaded = false;

                cover.addEventListener('mouseenter', () => {
                    if(matchMedia('(max-width:739px)').matches) return;
                    if (!loaded) {
                        videoEl.src = src;
                        loaded = true;
                    }
                    videoEl.play().then(() => {
                        cover.classList.add('is-playing');
                    }).catch(() => {});
                });

                cover.addEventListener('mouseleave', () => {
                    cover.classList.remove('is-playing');
                    videoEl.pause();
                });
            });
        }

        // 2. Scroll Word-Highlight on Studio Statement (Perspektiva)
        const statementEl = document.querySelector('.statement-copy');
        const buildStoryWords = () => {
            if (!statementEl || reducedMotion) return;
            const raw = statementEl.textContent.trim();
            if (!raw) return;
            const words = raw.split(/\s+/);
            statementEl.replaceChildren();
            words.forEach((word, i) => {
                const span = document.createElement('span');
                span.className = 'story-word is-lit';
                span.textContent = word + (i < words.length - 1 ? ' ' : '');
                statementEl.append(span);
            });
        };

        const updateStoryWords = () => {
            if (!statementEl || reducedMotion) return;
            const spans = statementEl.querySelectorAll('.story-word');
            if (!spans.length) return;
            const rect = statementEl.getBoundingClientRect();
            const vh = window.innerHeight || 800;
            // Progress from 0 (bottom of viewport) to 1 (upper third of viewport)
            const progress = Math.min(1, Math.max(0, (vh * 0.85 - rect.top) / (vh * 0.45 + rect.height)));
            const litCount = Math.ceil(progress * spans.length);
            spans.forEach((s, idx) => s.classList.toggle('is-lit', idx < litCount));
        };

        buildStoryWords();
        updateStoryWords();
        let storyTicking = false;
        window.addEventListener('scroll', () => {
            if (!storyTicking) {
                requestAnimationFrame(() => {
                    updateStoryWords();
                    storyTicking = false;
                });
                storyTicking = true;
            }
        }, { passive: true });

        // Re-split words if language changes
        document.addEventListener('bm:langchange', () => {
            buildStoryWords();
            updateStoryWords();
        });

        // 3. Interactive FeatureSteps Process Showcase (Auto-cycle + Click + Pause on hover/offscreen)
        const processGrid = document.querySelector('.process-feature-grid');
        const processSteps = [...document.querySelectorAll('.process-step')];
        const processSlides = [...document.querySelectorAll('.process-slide')];
        const processCounter = $('processCounter');

        if (processGrid && processSteps.length && processSlides.length) {
            let activeStep = 0;
            let stepTimer = null;
            let isInView = false;
            let isPaused = false;
            const INTERVAL_MS = 4000;

            const setStep = index => {
                activeStep = ((index % processSteps.length) + processSteps.length) % processSteps.length;
                processSteps.forEach((btn, i) => {
                    const isActive = i === activeStep;
                    const isDone = i < activeStep;
                    btn.classList.toggle('is-active', isActive);
                    btn.classList.toggle('is-done', isDone);
                    btn.setAttribute('aria-selected', String(isActive));

                    // Restart progress bar animation cleanly
                    const bar = btn.querySelector('.process-step-bar > span');
                    if (bar) {
                        bar.style.animation = 'none';
                        void bar.offsetWidth;
                        bar.style.animation = '';
                    }
                });

                processSlides.forEach((slide, i) => {
                    slide.classList.toggle('is-active', i === activeStep);
                });

                if (processCounter) {
                    processCounter.textContent = `${String(activeStep + 1).padStart(2, '0')} / 06`;
                }
            };

            const startCycle = () => {
                if (reducedMotion || stepTimer || !isInView || isPaused) return;
                stepTimer = setInterval(() => {
                    setStep(activeStep + 1);
                }, INTERVAL_MS);
            };

            const stopCycle = () => {
                if (stepTimer) {
                    clearInterval(stepTimer);
                    stepTimer = null;
                }
            };

            processSteps.forEach((btn, idx) => {
                btn.addEventListener('click', () => {
                    stopCycle();
                    setStep(idx);
                    startCycle();
                });
            });

            processGrid.addEventListener('mouseenter', () => {
                isPaused = true;
                processGrid.classList.add('is-paused');
                stopCycle();
            });

            processGrid.addEventListener('mouseleave', () => {
                isPaused = false;
                processGrid.classList.remove('is-paused');
                startCycle();
            });

            if ('IntersectionObserver' in window) {
                const pObs = new IntersectionObserver(entries => {
                    entries.forEach(entry => {
                        isInView = entry.isIntersecting;
                        if (isInView) startCycle();
                        else stopCycle();
                    });
                }, { threshold: 0.15 });
                pObs.observe(processGrid);
            } else {
                isInView = true;
                startCycle();
            }
        }

        const saved = new Set();

        const barLabels = {
            sr:['Izabrano:', 'Zatraži ponudu'],
            en:['Selected:', 'Get a quote'],
            ru:['Выбрано:', 'Запросить цену']
        };
        const tray = document.createElement('details');
        tray.id = 'choiceTray';
        tray.innerHTML = '<summary><span></span><b aria-live="polite"></b></summary><div class="choice-list"></div>';
        const actions = document.createElement('div');
        actions.id = 'choiceActions';
        const bookStyle = document.createElement('button');
        bookStyle.id = 'bookStyle';
        bookStyle.type = 'button';
        bookStyle.setAttribute('aria-haspopup', 'dialog');
        bookStyle.setAttribute('aria-controls', 'inquiryDialog');
        bookStyle.addEventListener('click', () => {
            tray.open = false;
            const collections = site.collections.filter(c => saved.has(c.id));
            // Keep every selected style when a package has a lower limit.
            const single = collections.length === 1 ? collections[0] : null;
            openInquiry(single && selectedStyles.size <= single.maxStyles ? single.id : 'custom');
        });
        actions.append(bookStyle, tray);
        document.body.append(actions);
        const strategies = [...document.querySelectorAll('.strategy-card')];
        const items = [...site.collections, ...strategies.map(el => ({id:el.querySelector('h3').id,el}))];
        const words = () => ({
            sr:['Moj izbor','Usluge','Stilovi','Dodaj u izbor','Ukloni iz izbora','Ukloni'],
            en:['My selection','Services','Styles','Add to selection','Remove from selection','Remove'],
            ru:['Мой выбор','Услуги','Стили','Добавить в выбор','Убрать из выбора','Убрать']
        }[getLang()] || ['My selection','Services','Styles','Add to selection','Remove from selection','Remove']);
        const controls = [];
        function saveControl(parent, id) {
            const button = document.createElement('button');
            button.type='button';
            button.className='save-choice';
            button.onclick=()=>{
                const key=id || currentCollection?.id;
                if (!key) return;
                if(saved.has(key)) saved.delete(key); else saved.add(key);
                refreshTray();
            };
            parent.append(button);
            controls.push({button,id});
        }
        document.querySelectorAll('.collection-card[data-collection]').forEach(card=>{
            saveControl(card.querySelector('.collection-secondary'),card.dataset.collection);
        });
        strategies.forEach(card=>saveControl(card.querySelector('.strategy-card-bottom'),card.querySelector('h3').id));
        saveControl(inquiryDialog.querySelector('.summary-actions'),null);
        function refreshTray(){
            const w=words();
            const total=saved.size+selectedStyles.size;
            const labels = barLabels[getLang()] || barLabels.en;
            actions.classList.add('collection-bar');
            actions.hidden=!total;
            bookStyle.hidden = !total;
            bookStyle.textContent = labels[1];
            if(!total) tray.open=false;
            tray.querySelector('summary').setAttribute('aria-disabled',String(!total));
            tray.querySelector('summary span').textContent=labels[0];
            tray.querySelector('b').textContent=total;
            controls.forEach(({button,id})=>{
                const on=saved.has(id || currentCollection?.id);
                if (!id || button.closest('.collection-secondary')) {
                    const label = w[on?4:3] + ' · ' + collectionName(id ? site.collections.find(c=>c.id===id) : currentCollection);
                    button.setAttribute('aria-label',label);
                    button.title=label;
                } else button.textContent=(on?'✓  ':'＋  ')+w[on?4:3];
                button.setAttribute('aria-pressed',String(on));
            });
            const list=tray.querySelector('.choice-list');
            list.replaceChildren();
            function row(name,open,remove){
                const line=document.createElement('div');
                const link=document.createElement('button'),del=document.createElement('button');
                link.textContent=name;
                link.onclick=()=>{tray.open=false;open();};
                del.textContent='×';
                del.setAttribute('aria-label',w[5]+' '+name);
                del.onclick=()=>{remove();refreshTray();if(!actions.hidden)tray.querySelector('summary').focus();};
                line.append(link,del);list.append(line);
            }
            function heading(text){const title=document.createElement('h4');title.textContent=text;list.append(title);}
            if(saved.size)heading(w[1]);
            items.filter(i=>saved.has(i.id)).forEach(i=>{
                row(i.el?i.el.querySelector('h3').textContent:collectionName(i),
                    ()=>i.el?i.el.scrollIntoView({block:'center'}):openInquiry(i.id),()=>saved.delete(i.id));
            });
            if(selectedStyles.size)heading(w[2]);
            site.styles.filter(i=>selectedStyles.has(i.id)).forEach(i=>{
                row(t(i.nameKey)||i.name,()=>previewStyle(i.id, true),
                    ()=>{selectedStyles.delete(i.id);updateSelectedStyles();});
            });
            try {sessionStorage.setItem('bm.selection.v1',JSON.stringify([[...saved],[...selectedStyles]]));} catch {}
        }
        try {
            const [services,styles]=JSON.parse(sessionStorage.getItem('bm.selection.v1')||'[[],[]]');
            items.forEach(i=>{if(services.includes(i.id))saved.add(i.id);});
            site.styles.forEach(i=>{if(styles.includes(i.id))selectedStyles.add(i.id);});
        } catch {}
        if(selectedStyles.size) previewStyle([...selectedStyles][0]);
        tray.querySelector('summary').addEventListener('click', e=>{
            if(!saved.size && !selectedStyles.size) e.preventDefault();
        });


        function formatAnswers(){
            document.querySelectorAll('#faq .faq-list details>p').forEach(p=>{
                const sentences=p.textContent.trim().split(/(?<=[.!?])\s+(?=[A-ZА-ЯŠĐČĆŽ])/u);
                if(sentences.length<2) return;
                p.replaceChildren();
                for(const sentence of sentences){
                    const part=document.createElement('span');
                    part.textContent=sentence+' ';
                    p.append(part);
                }
            });
        }
        formatAnswers();
        document.addEventListener('bm:langchange',formatAnswers);
        document.addEventListener('bm:langchange',refreshTray);
        document.addEventListener('click',e=>{if(!tray.contains(e.target)&&!e.composedPath().includes(tray))tray.open=false;});
        document.addEventListener('keydown',e=>{if(e.key==='Escape'&&tray.open){tray.open=false;tray.querySelector('summary').focus();}});

        updateSelectedStyles();
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
    else init();
})();
