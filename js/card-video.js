export function cardVideo() {

    // CARD VIDEO (Testimonial Card component)
    // The component's play button carries the video in [data-card-video] ("Video URL" setting: a YouTube link
    // or a direct .mp4/.webm file) and only renders when "Has video" is on.
    // Click anywhere on the card: it flips and the video fills its back. The same button, now a close icon,
    // flips it back (so do Escape and the end of the video). Styles: css/card-video.css
    const FLIP = { duration: 0.8, ease: 'power2.out' }; // quick start, soft landing
    const FLIP_PERSPECTIVE = 1600; // px, higher = flatter
    const FADE = { duration: 0.4, ease: 'power1.out' }; // video fading in over the card's back
    const HOVER = { duration: 0.25, ease: 'power1.out' };

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let closeCurrent = null; // only one card plays at a time

    // PLAYERS: both return { el, start(), load(), pause(), destroy() }.
    // start() runs inside the click, load() once the flip is over (heavy work there would make the flip stutter).
    // onReady: there is a picture to show. onEnd: the video finished or failed.

    const createFilePlayer = (src, onReady, onEnd) => {
        const el = document.createElement('video');
        el.className = 'card-video-player';
        el.src = src;
        el.controls = true;
        el.playsInline = true;
        el.addEventListener('loadeddata', onReady);
        el.addEventListener('ended', onEnd);
        el.addEventListener('error', () => {
            console.warn('Card video could not be loaded:', src);
            onEnd();
        });
        return {
            el,
            // Safari blocks sound if this isn't inside the click
            start: () => el.play().catch(() => { /* blocked or closed early: the controls are there */ }),
            load: () => { /* already loading */ },
            pause: () => el.pause(),
            destroy: () => el.remove(),
        };
    };

    // watch?v=ID, youtu.be/ID, /shorts/ID, /embed/ID, /live/ID
    const getYouTubeId = src => src.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|(?:shorts|embed|live)\/))([\w-]{11})/)?.[1];

    const createYouTubePlayer = (id, src, onReady, onEnd) => {
        const origin = 'https://www.youtube-nocookie.com';
        const el = document.createElement('div');
        el.className = 'card-video-player is-embed';
        if (src.includes('/shorts/')) el.classList.add('is-portrait');

        // The iframe is bigger than the card (cover), which would cut off YouTube's own bar: no controls,
        // a click on the video pauses and resumes it
        const iframe = document.createElement('iframe');
        const url = `${origin}/embed/${id}?autoplay=1&controls=0&playsinline=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
        iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
        iframe.referrerPolicy = 'strict-origin-when-cross-origin'; // YouTube refuses to play without a referrer
        iframe.title = 'Video';
        const send = message => iframe.contentWindow?.postMessage(JSON.stringify(message), origin);
        let readyTimer = null;
        iframe.addEventListener('load', () => {
            send({ event: 'listening', id });
            readyTimer = setTimeout(onReady, 1500); // autoplay blocked: show YouTube's own play button
        });

        const onMessage = e => {
            if (e.origin !== origin || e.source !== iframe.contentWindow) return;
            let data;
            try { data = JSON.parse(e.data); } catch { return; }
            if (data?.info?.playerState === 1) onReady(); // 1 = playing
            if (data?.info?.playerState === 0) onEnd(); // 0 = ended
            if (data?.event === 'onError') { // 101 and 150: the owner doesn't allow it on other sites
                console.warn(`Card video: YouTube error ${data.info}, can't be played here:`, src);
                onEnd();
            }
        };
        window.addEventListener('message', onMessage);

        return {
            el,
            start: () => { /* autoplay=1, once loaded */ },
            load: () => {
                iframe.src = url;
                el.append(iframe);
            },
            pause: () => send({ event: 'command', func: 'pauseVideo', args: [] }),
            destroy: () => {
                clearTimeout(readyTimer);
                window.removeEventListener('message', onMessage);
                el.remove();
            },
        };
    };

    const createPlayer = (src, onReady, onEnd) => {
        const youTubeId = getYouTubeId(src);
        return youTubeId ? createYouTubePlayer(youTubeId, src, onReady, onEnd) : createFilePlayer(src, onReady, onEnd);
    };

    // Swiped or scrolled away: pause, so the sound doesn't carry on off-screen
    const players = new WeakMap(); // card back -> player
    const viewObserver = new IntersectionObserver(entries => {
        entries.forEach(({ target, intersectionRatio }) => {
            if (intersectionRatio < 0.25 && !document.fullscreenElement) players.get(target)?.pause();
        });
    }, { threshold: 0.25 });

    document.querySelectorAll('[data-card-video]').forEach(button => {
        const card = button.parentElement;
        const src = button.dataset.cardVideo.trim();

        // Switched on without a URL: nothing to play, so no button
        if (!src) {
            button.remove();
            return;
        }

        const playLabel = button.getAttribute('aria-label') || 'Play video';
        let player = null;
        let back = null; // the card's back: dark, with the person's name; the video fades in under the name
        let isOpen = false;

        // One continuous turn: 0 = front, 180 = back. Clicking half-way simply turns it round from where it is.
        const turn = { angle: 0 };

        const renderTurn = () => {
            const showsBack = turn.angle > 90;
            if (showsBack !== card.classList.contains('is-video-open')) {
                card.classList.toggle('is-video-open', showsBack);
                gsap.killTweensOf(button);
                gsap.set(button, { clearProps: 'backgroundColor,transform' }); // back to the CSS of the new face
            }
            gsap.set(card, {
                transformPerspective: FLIP_PERSPECTIVE,
                rotationY: showsBack ? turn.angle - 180 : turn.angle, // the back must not come out mirrored
            });
        };

        const flipTo = (angle, onDone) => {
            gsap.to(turn, {
                angle,
                ...FLIP,
                ...(reduceMotion.matches && { duration: 0 }),
                overwrite: true,
                onUpdate: renderTurn,
                onComplete: () => {
                    renderTurn();
                    gsap.set(card, { clearProps: 'transform' });
                    onDone();
                },
            });
        };

        const removeBack = () => {
            if (!back) return;
            viewObserver.unobserve(back);
            gsap.killTweensOf(player.el);
            player.destroy();
            back.remove();
            back = player = null;
        };

        const createBack = () => {
            const el = document.createElement('div');
            el.className = 'card-video';
            const person = card.querySelector('.testimonial-card-container-inner > .col'); // name and job
            if (person) {
                const caption = document.createElement('div');
                caption.className = 'card-video-caption';
                caption.append(person.cloneNode(true));
                el.append(caption);
            }
            return el;
        };

        const close = () => {
            if (!isOpen) return;
            isOpen = false;
            if (closeCurrent === close) closeCurrent = null;
            player.pause();
            button.setAttribute('aria-label', playLabel);
            flipTo(0, removeBack);
        };

        const open = () => {
            closeCurrent?.();
            closeCurrent = close;
            isOpen = true;
            removeBack(); // reopened before it had finished closing

            // Created on click, so no video is downloaded until someone asks for it
            const current = createPlayer(
                src,
                () => { if (player === current) gsap.to(current.el, { autoAlpha: 1, ...FADE, overwrite: true }); },
                () => { if (player === current) close(); }
            );
            player = current;
            back = createBack();
            gsap.set(player.el, { autoAlpha: 0 });
            back.prepend(player.el);
            players.set(back, player);
            card.insertBefore(back, button);
            viewObserver.observe(back);
            button.setAttribute('aria-label', 'Close video');

            player.start();
            flipTo(180, () => current.load());
        };

        button.addEventListener('click', e => {
            e.stopPropagation(); // the card listens too
            isOpen ? close() : open();
        });
        card.classList.add('has-card-video');
        card.addEventListener('click', () => { if (!isOpen) open(); });

        // Hover: mouse only, so nothing stays highlighted after a tap. The whole card lights up the play button.
        const playColor = getComputedStyle(button).backgroundColor; // set in Webflow
        const hover = (e, vars) => {
            if (e.pointerType === 'mouse') gsap.to(button, { ...vars, ...HOVER, overwrite: true });
        };
        card.addEventListener('pointerenter', e => { if (!isOpen) hover(e, { backgroundColor: '#fff', scale: 1.08 }); });
        card.addEventListener('pointerleave', e => { if (!isOpen) hover(e, { backgroundColor: playColor, scale: 1, clearProps: 'backgroundColor,transform' }); });
        button.addEventListener('pointerenter', e => { if (isOpen) hover(e, { scale: 1.08 }); });
        button.addEventListener('pointerleave', e => { if (isOpen) hover(e, { scale: 1, clearProps: 'transform' }); });
    });

    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') closeCurrent?.();
    });
}
