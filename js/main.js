export function mainInit() {

    // PRELOADER
    const preloader = document.querySelector('.preloader');
    if (preloader) {
        gsap.to('.preloader', {
            opacity: 0,
            delay: .1,
            duration: .5,
            ease: "power2.out",
            onComplete: () => {
                document.querySelector('.preloader').remove();
            }
        });
    }

    // MOUSE FOLLOWER
    // One global .mouse-follower (in Global Styles), position: fixed, so it tracks clientX/Y directly.
    // Any element with .mouse-follower-card triggers it; visibility is handled in CSS via :has().
    const follower = document.querySelector('.mouse-follower');
    const followerCards = document.querySelectorAll('.mouse-follower-card');
    if (follower && followerCards.length && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        gsap.set(follower, { xPercent: -50, yPercent: -50 });
        const xTo = gsap.quickTo(follower, 'x', { duration: 0.4, ease: 'power2.out' });
        const yTo = gsap.quickTo(follower, 'y', { duration: 0.4, ease: 'power2.out' });

        followerCards.forEach(card => {
            // Snap to the pointer on entry so it doesn't glide in from its last position
            card.addEventListener('pointerenter', (e) => {
                xTo(e.clientX, e.clientX);
                yTo(e.clientY, e.clientY);
            });
            card.addEventListener('pointermove', (e) => {
                xTo(e.clientX);
                yTo(e.clientY);
            });
        });
    }

    // Copy link share
    const copyShare = document.querySelectorAll(".copy-to-clipboard");
    copyShare?.forEach(shareBtn => {
        shareBtn.addEventListener("click", function (e) {
            e.preventDefault();
            let tooltip = shareBtn.querySelector(".tooltip");
            tooltip?.classList.add("show");
            setTimeout(() => {
                tooltip?.classList.remove("show");
            }, 1500);
            navigator.clipboard.writeText(location.href);
        });
    });




    // Logos Carousel
    // Duration = distance / SPEED, so the visual
    // speed (px/s) stays constant whatever the width of the content
    const LOGO_CAROUSEL_SPEED = 20; // pixels per second

    function initLogoRow(row, direction) {
        // direction: 1 = moves right (left-right), -1 = moves left (right-left)
        let lists = row.querySelectorAll('.logo3_list');
        if (!lists.length) return;

        // The loop needs a second list. A CMS Collection List only renders one,
        // so copy it together with its wrapper (the direct child of the row)
        if (lists.length === 1) {
            let wrapper = lists[0];
            while (wrapper.parentElement !== row) wrapper = wrapper.parentElement;
            const copy = wrapper.cloneNode(true);
            copy.setAttribute('aria-hidden', 'true');
            copy.inert = true; // keeps any links in the copy out of the tab order
            row.appendChild(copy);
            lists = row.querySelectorAll('.logo3_list');
        }

        let tween = null;

        const build = () => {
            tween?.kill();
            gsap.set(lists, { x: 0 });

            // Make sure a single list is at least as wide as the row, otherwise
            // blank space would show while looping. Clone items until it is.
            lists.forEach(list => list.querySelectorAll('[data-logo-clone]').forEach(c => c.remove()));
            const items = Array.from(lists[0].children);
            if (!items.length) return;
            const rowWidth = row.getBoundingClientRect().width;
            let guard = 0;
            while (lists[0].scrollWidth < rowWidth && guard++ < 20) {
                lists.forEach(list => {
                    const originals = Array.from(list.children).filter(c => !c.hasAttribute('data-logo-clone'));
                    originals.forEach(item => {
                        const clone = item.cloneNode(true);
                        clone.setAttribute('data-logo-clone', '');
                        clone.setAttribute('aria-hidden', 'true');
                        list.appendChild(clone);
                    });
                });
            }

            // Distance between the start of list 1 and list 2 (includes any gap between them)
            const distance = lists[1].getBoundingClientRect().left - lists[0].getBoundingClientRect().left;
            if (distance <= 0) return;

            tween = gsap.fromTo(lists,
                { x: direction === 1 ? -distance : 0 },
                {
                    x: direction === 1 ? 0 : -distance,
                    duration: distance / LOGO_CAROUSEL_SPEED,
                    ease: 'none',
                    repeat: -1
                }
            );
        };

        build();

        // Rebuild when the row or list size changes (resize, images/fonts loading, content edits)
        let lastSize = lists[0].scrollWidth + '|' + row.clientWidth;
        let timer;
        new ResizeObserver(() => {
            clearTimeout(timer);
            timer = setTimeout(() => {
                const size = lists[0].scrollWidth + '|' + row.clientWidth;
                if (size === lastSize) return;
                lastSize = size;
                build();
            }, 150);
        }).observe(row);
    }

    const logosCarouselContainers = document.querySelectorAll('.section_logo3');
    logosCarouselContainers.forEach(container => {
        const rowTop = container.querySelector('.logo3_component.top');
        const rowBottom = container.querySelector('.logo3_component.bottom');

        // rowTop loop animation (left-right)
        if (rowTop) initLogoRow(rowTop, 1);
        // rowBottom loop animation (right-left)
        if (rowBottom) initLogoRow(rowBottom, -1);
    });



    // Card flip-through
    // Stack of .card-flip-item inside .card-flip-container.
    const FLIP_DEFAULT_STEP_REM = 4; // vertical offset between stacked card
    const FLIP_HOVER_LIFT_REM = 0.5;   // back cards lift slightly on hover
    const FLIP_TILT = 10;              // degrees, alternating sign per card
    const FLIP_SEGMENT_VH = 0.6;       // scroll length (in viewport heights) for each card to arrive
    const FLIP_HOLD_VH = 0.3;          // extra pinned scroll after the last card, to interact with the stack

    function initCardFlip(container) {
        const items = Array.from(container.querySelectorAll(':scope > .card-flip-item'));
        const total = items.length;
        if (total < 2) return;

        const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const stepRem = parseFloat(container.dataset.flipStep) || FLIP_DEFAULT_STEP_REM;
        const stepPx = () => stepRem * remPx();

        // order[slot] = index of the item sitting in that slot (0 = back ... total-1 = front)
        const defaultOrder = () => items.map((_, i) => i);
        let order = defaultOrder();
        let interactive = false; // only after the stack is complete

        const slotOf = index => order.indexOf(index);
        const slotY = index => slotOf(index) * stepPx();

        // Single managed tween per item for y (click/hover), so it never fights the scroll timeline
        const moveTo = (item, y, duration, ease) => {
            item._flipTween?.kill();
            item._flipTween = gsap.to(item, { y, duration: reduceMotion ? 0 : duration, ease, overwrite: false });
        };

        // Normalise positioning so any number of items stacks the same way (overrides the per-item
        // combo classes: first item sets the container height, the rest overlay it).
        const layout = () => {
            items.forEach((item, i) => {
                if (i === 0) gsap.set(item, { position: 'relative', top: 0 });
                else gsap.set(item, { position: 'absolute', top: 0, left: 0, width: '100%' });
            });
            gsap.set(container, { paddingBottom: (total - 1) * stepPx(), position: 'relative' });
        };

        // Apply z-index / cursor / a11y for the current order; optionally set y (not while scroll controls it)
        const place = (mode) => { // mode: 'none' | 'set' | 'animate'
            items.forEach((item, i) => {
                const isFront = slotOf(i) === total - 1;
                gsap.set(item, { zIndex: slotOf(i) + 1, cursor: interactive && !isFront ? 'pointer' : 'default' });
                item.classList.toggle('is-front', isFront);
                item.setAttribute('tabindex', interactive && !isFront ? '0' : '-1');
                item.setAttribute('role', interactive && !isFront ? 'button' : 'group');
                if (mode === 'animate') moveTo(item, slotY(i), 0.5, 'power3.out');
                else if (mode === 'set') { item._flipTween?.kill(); gsap.set(item, { y: slotY(i) }); }
            });
        };

        const bringToFront = index => {
            if (!interactive || slotOf(index) === total - 1) return;
            order = order.filter(i => i !== index).concat(index);
            place('animate');
        };

        items.forEach((item, i) => {
            item.addEventListener('click', () => bringToFront(i));
            item.addEventListener('keydown', e => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    bringToFront(i);
                }
            });
            // Back cards lift a little on hover
            item.addEventListener('mouseenter', () => {
                if (!interactive || slotOf(i) === total - 1) return;
                moveTo(item, slotY(i) - FLIP_HOVER_LIFT_REM * remPx(), 0.3, 'power2.out');
            });
            item.addEventListener('mouseleave', () => {
                if (!interactive) return;
                moveTo(item, slotY(i), 0.3, 'power2.out');
            });
        });

        layout();

        // ----- Scroll reveal -----
        const section = container.closest('section');
        const canScroll = !reduceMotion
            && container.dataset.flipScroll !== 'false'
            && section
            && typeof ScrollTrigger !== 'undefined';

        if (!canScroll) {
            interactive = true;
            place('set');
            let resizeTimer;
            let lastWidth = window.innerWidth;
            window.addEventListener('resize', () => {
                if (window.innerWidth === lastWidth) return; // ignore height-only resizes (mobile URL bar)
                lastWidth = window.innerWidth;
                clearTimeout(resizeTimer);
                resizeTimer = setTimeout(() => { layout(); place('set'); }, 150);
            });
            return;
        }

        gsap.registerPlugin(ScrollTrigger);
        ScrollTrigger.config({ ignoreMobileResize: true }); // URL bar show/hide must not refresh the pin
        place('none');

        const setStacked = stacked => {
            if (stacked === interactive) return;
            interactive = stacked;
            if (!stacked) {
                // Un-stacking resets any chosen order, the timeline takes over y again
                items.forEach(item => item._flipTween?.kill());
                order = defaultOrder();
            }
            place('none');
        };

        const tl = gsap.timeline({
            defaults: { ease: 'none' },
            scrollTrigger: {
                trigger: section,
                start: () => {
                    if (section.offsetHeight < window.innerHeight) return 'center center';
                    // Section taller than the screen: shift the pin up just enough for the whole stack
                    // (container bottom + breathing room) to stay visible while pinned.
                    const stackBottom = container.getBoundingClientRect().bottom - section.getBoundingClientRect().top;
                    const over = Math.max(0, Math.round(stackBottom + remPx() - window.innerHeight));
                    return over ? `top top-=${over}` : 'top top';
                },
                end: () => '+=' + Math.round(window.innerHeight * (total * FLIP_SEGMENT_VH + FLIP_HOLD_VH)),
                pin: true,
                scrub: true,
                anticipatePin: 1,
                invalidateOnRefresh: true,
                onRefresh: () => { order = defaultOrder(); place('none'); },
            },
            onUpdate: () => setStacked(tl.time() >= total)
        });

        items.forEach((item, i) => {
            const dir = i % 2 ? FLIP_TILT : -FLIP_TILT;
            tl.fromTo(item,
                { y: () => window.innerHeight + i * stepPx(), rotation: dir },
                { y: () => i * stepPx(), rotation: 0, duration: 1 },
                i // cards arrive one after the other
            );
        });
        // Hold at the end so the stack can be played with while pinned
        tl.to({}, { duration: (FLIP_HOLD_VH / FLIP_SEGMENT_VH) }, total);

        let resizeTimer;
        let lastWidth = window.innerWidth;
        window.addEventListener('resize', () => {
            if (window.innerWidth === lastWidth) return; // height-only (mobile URL bar): keep pin and chosen order
            lastWidth = window.innerWidth;
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => { layout(); ScrollTrigger.refresh(); }, 150);
        });
    }

    document.querySelectorAll('.card-flip-container').forEach(initCardFlip);

    // LOOP PARENTS (shared by TEXT LOOP ROTATION and IMAGE FADE SLIDE)
    // Mark a section with [data-loop-parent]; each feature below looks for its own attribute INSIDE that
    // parent, so the pattern can be repeated as many times as needed on a page, with any number of words/images.
    // One clock per parent keeps the word and the picture changing together. Only runs up to 767px.
    // Optional on the parent: data-loop-interval="3400" (ms between changes).
    const LOOP_DEFAULT_INTERVAL = 3400; // ms
    const loopParents = document.querySelectorAll('[data-loop-parent]');
    const loopMobile = window.matchMedia('(max-width: 767px)'); // keep in sync with the @media in css/styles.css
    const loopReduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const loopClocks = new WeakMap();

    function getLoopClock(parent) {
        if (loopClocks.has(parent)) return loopClocks.get(parent);

        const interval = parseInt(parent.dataset.loopInterval, 10) || LOOP_DEFAULT_INTERVAL;
        const subscribers = []; // { next(), reset() }
        let timer = null;
        let inView = true;

        const sync = () => {
            const run = loopMobile.matches && !loopReduceMotion && inView && !document.hidden;
            if (run && !timer) {
                timer = setInterval(() => subscribers.forEach(s => s.next()), interval);
            } else if (!run && timer) {
                clearInterval(timer);
                timer = null;
            }
            // Leaving mobile: back to the first word / image so nothing is left half-way
            if (!loopMobile.matches) subscribers.forEach(s => s.reset());
        };

        loopMobile.addEventListener('change', sync);
        document.addEventListener('visibilitychange', sync);
        new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync(); }).observe(parent);

        const clock = {
            subscribe(subscriber) {
                subscribers.push(subscriber);
                sync();
            }
        };
        loopClocks.set(parent, clock);
        return clock;
    }

    // TEXT LOOP ROTATION
    // [data-text-loop-rotation] wraps the words: every DIRECT child is one word (any number of words).
    // CSS shows one word at a time; here we only move --loop-index, so the words roll vertically like a reel.
    if (loopParents.length) {
        loopParents.forEach(parent => {
            const loop = parent.querySelector('[data-text-loop-rotation]');
            if (!loop) return;
            const words = Array.from(loop.children);
            if (words.length < 2) return;

            let index = 0;
            const show = i => {
                index = i;
                loop.style.setProperty('--loop-index', index);
                words.forEach((word, n) => word.setAttribute('aria-hidden', n === index ? 'false' : 'true'));
            };

            show(0);
            getLoopClock(parent).subscribe({
                next: () => show((index + 1) % words.length),
                reset: () => show(0)
            });
        });
    }

    // IMAGE FADE SLIDE
    // [data-image-fade-slide] wraps the images: every DIRECT child is one picture (any number of pictures).
    // The picture in turn gets .is-active; CSS cross-fades it in while it rises a little.
    if (loopParents.length) {
        loopParents.forEach(parent => {
            const slide = parent.querySelector('[data-image-fade-slide]');
            if (!slide) return;
            const images = Array.from(slide.children);
            if (images.length < 2) return;

            let index = 0;
            const show = i => {
                index = i;
                images.forEach((image, n) => {
                    image.classList.toggle('is-active', n === index);
                    image.setAttribute('aria-hidden', n === index ? 'false' : 'true');
                });
            };

            show(0);
            getLoopClock(parent).subscribe({
                next: () => show((index + 1) % images.length),
                reset: () => show(0)
            });
        });
    }

    // CARE JOURNEY (Nutrium Care)
    // From 992px the phone is pinned: scrolling swaps screens and widgets while the texts scroll past.
    // Below that (or with reduced motion) the steps are a plain list.
    const CARE_STEP_VH = 1.1;    // scroll length per step, in viewport heights
    const CARE_HOLD = 0.3;       // extra pinned scroll after the last step, in steps
    const CARE_TEXT_TRAVEL = 1;  // distance between two texts, in viewport heights

    function initCareJourney(section) {
        const stage = section.querySelector('.care-journey_stage');
        const list = section.querySelector('.care-journey_list');
        const buttons = Array.from(section.querySelectorAll('[data-care-version]'));
        const thumb = section.querySelector('.care-journey_toggle-thumb');
        const glows = section.querySelectorAll('.care-journey_glow');
        // Both versions of a step share the same index
        const steps = Array.from(section.querySelectorAll('[data-care-step]')).map(el => ({
            index: Number(el.dataset.careStep) - 1,
            chat: el.dataset.careMotion === 'chat',
            media: el.querySelector('.care-journey_media'),
            phone: el.querySelector('.care-journey_phone'),
            text: el.querySelector('.care-journey_text'),
            still: el.querySelectorAll('[data-care-motion="still"]'),
            widgets: el.querySelectorAll('.care-journey_widget:not([data-care-motion="still"])')
        }));
        if (!stage || !list || !steps.length) return;

        gsap.registerPlugin(ScrollTrigger);
        const last = Math.max(...steps.map(step => step.index));
        let replay = () => {}; // set by the active layout, runs after a version change

        const hideWidgets = step => {
            gsap.to([...step.widgets, ...step.still], { autoAlpha: 0, duration: 0.3, overwrite: true });
        };

        const showWidgets = step => {
            gsap.fromTo(step.still, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6, overwrite: true });
            if (!step.widgets.length) return;

            const from = step.chat ? { y: 16, scale: 0.97 } : { y: 26, scale: 0.9 };
            gsap.fromTo(step.widgets,
                { autoAlpha: 0, yPercent: 0, ...from },
                {
                    autoAlpha: 1, y: 0, scale: 1, delay: 0.3, overwrite: true,
                    duration: step.chat ? 0.5 : 1.3,
                    stagger: step.chat ? 0.55 : 0.2,
                    ease: step.chat ? 'power3.out' : 'back.out(1.4)'
                }
            );
            if (step.chat) return;
            // Gentle float
            gsap.to(step.widgets, {
                yPercent: (i, el) => -600 / (el.offsetHeight || 60), // about 6px
                duration: 3.5, delay: 0.5, stagger: 0.2, ease: 'sine.inOut', repeat: -1, yoyo: true
            });
        };

        const mm = gsap.matchMedia();

        // Pinned
        mm.add('(min-width: 992px) and (prefers-reduced-motion: no-preference)', () => {
            section.classList.add('is-pinned');
            let current = -1;

            const setStep = index => {
                if (index === current) return;
                current = index;
                steps.forEach(step => {
                    const active = step.index === index;
                    gsap.set(step.media, { zIndex: active ? 3 : 2 });
                    // The old screen stays under the new one until it has faded in
                    gsap.to(step.phone, {
                        autoAlpha: active ? 1 : 0,
                        duration: active ? 0.7 : 0,
                        delay: active ? 0 : 0.7,
                        overwrite: true
                    });
                    if (active) showWidgets(step);
                    else hideWidgets(step);
                });
                gsap.to(glows[0], { opacity: index === last ? 0 : 0.8, duration: 0.9, overwrite: true });
                gsap.to(glows[1], { opacity: index === last ? 0.8 : 0, duration: 0.9, overwrite: true });
            };

            steps.forEach(step => {
                gsap.set([step.phone, ...step.widgets, ...step.still], { autoAlpha: 0 });
            });

            const tl = gsap.timeline({
                defaults: { ease: 'none' },
                scrollTrigger: {
                    trigger: stage,
                    start: 'top top',
                    end: () => '+=' + Math.round(window.innerHeight * CARE_STEP_VH * (last + CARE_HOLD)),
                    pin: true,
                    scrub: true,
                    anticipatePin: 1,
                    invalidateOnRefresh: true
                },
                onUpdate: () => setStep(Math.min(last, Math.round(tl.time())))
            });

            const travel = () => window.innerHeight * CARE_TEXT_TRAVEL;
            steps.forEach(step => {
                tl.fromTo(step.text,
                    { y: () => step.index * travel() },
                    { y: () => (step.index - last) * travel(), duration: last },
                    0
                );
            });
            tl.to({}, { duration: CARE_HOLD }, last);

            // The phone lifts and fades as the section leaves
            gsap.to(steps.filter(step => step.index === last).map(step => step.media), {
                y: -50, scale: 0.95, opacity: 0, ease: 'none',
                scrollTrigger: {
                    start: () => tl.scrollTrigger.end,
                    end: () => tl.scrollTrigger.end + window.innerHeight * 0.7,
                    scrub: true,
                    refreshPriority: -1 // after the pin, whose end it reads
                }
            });

            setStep(0);
            replay = () => {
                const index = current;
                current = -1;
                setStep(index);
            };

            return () => section.classList.remove('is-pinned');
        });

        // Stacked: widgets pop in when their phone arrives
        mm.add('(max-width: 991px) and (prefers-reduced-motion: no-preference)', () => {
            steps.forEach(step => {
                gsap.set([...step.widgets, ...step.still], { autoAlpha: 0 });
                ScrollTrigger.create({
                    trigger: step.media,
                    start: 'top 65%',
                    once: true,
                    onEnter: () => showWidgets(step)
                });
            });
            replay = () => ScrollTrigger.refresh();
        });

        mm.add('(prefers-reduced-motion: reduce)', () => {
            replay = () => ScrollTrigger.refresh();
        });

        // Toggle
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const moveThumb = duration => {
            const active = buttons.find(button => button.getAttribute('aria-pressed') === 'true');
            if (active && thumb) gsap.to(thumb, { x: active.offsetLeft, width: active.offsetWidth, duration, ease: 'power2.inOut', overwrite: true });
        };

        buttons.forEach(button => button.addEventListener('click', () => {
            if (button.getAttribute('aria-pressed') === 'true') return;
            buttons.forEach(other => other.setAttribute('aria-pressed', other === button ? 'true' : 'false'));
            moveThumb(reduceMotion ? 0 : 0.4);

            gsap.to(list, {
                opacity: 0,
                duration: reduceMotion ? 0 : 0.25,
                overwrite: true,
                onComplete: () => {
                    section.dataset.careJourney = button.dataset.careVersion;
                    replay();
                    gsap.to(list, { opacity: 1, duration: reduceMotion ? 0 : 0.25, clearProps: 'opacity' });
                }
            });
        }));

        moveThumb(0);
        window.addEventListener('resize', () => moveThumb(0));

        // This pin moves everything below it, so triggers must refresh in page order
        ScrollTrigger.sort();
        ScrollTrigger.refresh();

        // Lazy images above can push the section down after load
        const sectionTop = () => Math.round(section.getBoundingClientRect().top + window.scrollY);
        let lastTop = sectionTop();
        let timer;
        new ResizeObserver(() => {
            clearTimeout(timer);
            timer = setTimeout(() => {
                if (sectionTop() === lastTop) return;
                lastTop = sectionTop();
                ScrollTrigger.refresh();
            }, 150);
        }).observe(section.parentElement);
    }

    document.querySelectorAll('[data-care-journey]').forEach(initCareJourney);

    // EXPAND CARDS (Nutrium Care)
    // From 992px one card is open at a time: hover, click or a dot opens it, otherwise it moves on by itself.
    // Below that the cards are a swipeable row and the dots follow the scroll.
    const EXPAND_SECONDS = 6; // time each card stays open

    function initExpandCards(section) {
        const list = section.querySelector('.expand-cards_list');
        const dotsWrap = section.querySelector('.expand-cards_dots');
        const cards = Array.from(section.querySelectorAll('.expand-card'));
        if (!list || !dotsWrap || cards.length < 2) return;

        gsap.registerPlugin(ScrollTrigger);
        const parts = cards.map(card => ({
            card,
            body: card.querySelector('.expand-card_body'),
            glow: card.querySelector('.expand-card_glow')
        }));

        // One dot per card, so adding a card in Webflow is enough
        const dots = cards.map(card => {
            const dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'expand-cards_dot';
            dot.setAttribute('aria-label', card.querySelector('.expand-card_title').textContent);
            dot.innerHTML = '<span class="expand-cards_dot-fill"></span>';
            dotsWrap.append(dot);
            return dot;
        });
        const fills = dots.map(dot => dot.firstElementChild);
        const markDot = index => dots.forEach((dot, i) => dot.setAttribute('aria-current', i === index ? 'true' : 'false'));

        const mm = gsap.matchMedia();

        mm.add({
            isDesktop: '(min-width: 992px)',
            isMobile: '(max-width: 991px)',
            reduceMotion: '(prefers-reduced-motion: reduce)'
        }, context => {
            const { isDesktop, reduceMotion } = context.conditions;
            const events = new AbortController();
            const on = (el, type, fn) => el.addEventListener(type, fn, { signal: events.signal });
            let current = -1;

            // Swipeable row
            if (!isDesktop) {
                const nearest = () => {
                    // The last cards may not reach the left edge on wide screens
                    if (list.scrollLeft + list.clientWidth >= list.scrollWidth - 2) return cards.length - 1;
                    const step = cards[1].offsetLeft - cards[0].offsetLeft;
                    return Math.min(cards.length - 1, Math.round(list.scrollLeft / step));
                };
                markDot(0);
                on(list, 'scroll', () => markDot(nearest()));
                dots.forEach((dot, i) => on(dot, 'click', () => {
                    list.scrollTo({
                        left: cards[i].offsetLeft - cards[0].offsetLeft,
                        behavior: reduceMotion ? 'auto' : 'smooth'
                    });
                }));
                return () => events.abort();
            }

            // Expanding row
            section.classList.add('is-ready');
            let inView = false;
            let held = false; // hovered or focused
            let timer;

            const setTextWidth = () => {
                const styles = getComputedStyle(cards[0]);
                const closed = parseFloat(styles.flexBasis);
                const gap = parseFloat(getComputedStyle(list).columnGap);
                const padding = parseFloat(styles.paddingLeft) + parseFloat(styles.paddingRight);
                const open = list.clientWidth - (cards.length - 1) * (closed + gap);
                section.style.setProperty('--expand-text', open - padding + 'px');
            };

            const startTimer = () => {
                if (timer) timer.kill();
                if (reduceMotion || held) {
                    gsap.set(fills[current], { width: '100%' });
                    return;
                }
                timer = gsap.fromTo(fills[current], { width: '25%' }, {
                    width: '100%',
                    duration: EXPAND_SECONDS,
                    ease: 'none',
                    paused: !inView,
                    onComplete: () => open((current + 1) % cards.length)
                });
            };

            const open = (index, instant) => {
                if (index === current) return;
                current = index;
                const duration = instant || reduceMotion ? 0 : 0.6;
                markDot(index);
                parts.forEach(({ card, body, glow }, i) => {
                    const active = i === index;
                    const vars = { duration, ease: 'power2.inOut', overwrite: true };
                    gsap.to(card, { flexGrow: active ? 1 : 0, ...vars });
                    gsap.to(body, { height: active ? 'auto' : 0, autoAlpha: active ? 1 : 0, ...vars });
                    gsap.to(glow, { opacity: active ? 0.4 : 0, ...vars });
                    gsap.to(dots[i], { width: active ? '3rem' : '0.75rem', ...vars });
                    gsap.set(fills[i], { width: 0 });
                });
                startTimer();
            };

            const hold = state => {
                if (held === state) return;
                held = state;
                startTimer();
            };

            setTextWidth();
            open(0, true);

            cards.forEach((card, i) => {
                on(card, 'mouseenter', () => { hold(true); open(i); });
                on(card, 'click', () => open(i));
            });
            on(list, 'mouseleave', () => hold(false));
            dots.forEach((dot, i) => on(dot, 'click', () => open(i)));
            on(dotsWrap, 'focusin', event => { if (event.target.matches(':focus-visible')) hold(true); });
            on(dotsWrap, 'focusout', () => hold(false));
            on(window, 'resize', setTextWidth);

            ScrollTrigger.create({
                trigger: list,
                start: 'top 80%',
                end: 'bottom 20%',
                onToggle: self => {
                    inView = self.isActive;
                    if (timer) timer.paused(!inView);
                }
            });

            return () => {
                events.abort();
                if (timer) timer.kill();
                section.classList.remove('is-ready');
                section.style.removeProperty('--expand-text');
                gsap.set([...cards, ...parts.flatMap(part => [part.body, part.glow]), ...dots, ...fills], { clearProps: 'all' });
            };
        });
    }

    document.querySelectorAll('[data-expand-cards]').forEach(initExpandCards);

    console.log("Loading mainInit()");

}