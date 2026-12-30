export function swiperInit() {

    console.log("running swiper.js");

    // Init all Swipers - DEFAULT
    const swipersList = document.querySelectorAll('.swiper:not(.animated-row):not(.is-program)');
    let swiperInstances = [];

    if (swipersList.length > 0) {

        swipersList.forEach((swiper) => {
            // Controls can sit inside .swiper or beside it in the same wrapper
            const scope = swiper.parentElement;
            const findControl = (selector) =>
                swiper.querySelector(selector) || scope.querySelector(selector);

            const swiperPagination = findControl('.swiper-pagination');
            const swiperNext = findControl('.swiper-button-next');
            const swiperPrevious = findControl('.swiper-button-prev');

            let slidesPerView = 1.2;
            if (swiper.classList.contains('padding-horizontal')) {
                slidesPerView = 1.05;
            }

            let centeredStatus = false;
            if (swiper.classList.contains('centered')) {
                centeredStatus = true;
            }

            const swiperEl = new Swiper(swiper, {
                slidesPerView: slidesPerView,
                spaceBetween: 16,
                centeredSlides: centeredStatus,
                direction: 'horizontal',
                loop: false,
                autoWidth: true,
                // speed: 1000,

                // freeMode: true,
                // freeModeMomentum: false,
                allowTouchMove: true,
                breakpoints: {
                    // for screens 500px wide and up
                    500: {
                        slidesPerView: 2.25,
                    },
                    // for screens 768px wide and up
                    768: {
                        slidesPerView: 3.25,
                    }
                },
                pagination: {
                    el: swiperPagination,
                },
                navigation: {
                    nextEl: swiperNext,
                    prevEl: swiperPrevious,
                },
            });

            swiperInstances.push(swiperEl);
        });

    }

    // PROGRAM SLIDER Swiper Instances ("Program Slider" component)
    // Centred, looping, with autoplay. The active dot fills up until the next slide.
    document.querySelectorAll('.program-slider').forEach((slider) => {
        const swiperNode = slider.querySelector('.swiper.is-program');
        if (!swiperNode) return;

        const AUTOPLAY_DELAY = 5000; // ms each card stays active
        const DOT_START = 25;        // % of the active dot that is already filled at the start
        const LIFT = -12;            // px the active card's text moves up (desktop)

        const desktop = window.matchMedia('(min-width: 992px)');
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        let inView = false;
        let hasFocus = false;

        const setDotFill = (percent) => {
            const fill = slider.querySelector('.program-slider_dot.is-active .program-slider_dot-fill');
            if (fill) gsap.set(fill, { width: `${percent}%` });
        };

        // Active card: text moves up and the card gets a shadow (desktop only)
        const highlightActive = (instance, duration = 0.4) => {
            instance.slides.forEach((slide, index) => {
                const isActive = desktop.matches && index === instance.activeIndex;
                gsap.to(slide.querySelectorAll('.simple-card-content'), {
                    y: isActive ? LIFT : 0,
                    duration: reducedMotion ? 0 : duration,
                    ease: 'power2.out',
                    overwrite: true,
                });
                gsap.to(slide.children, {
                    boxShadow: `0 0 12px 0 rgba(0, 0, 0, ${isActive ? 0.18 : 0})`,
                    duration: reducedMotion ? 0 : duration,
                    ease: 'power2.out',
                    overwrite: true,
                });
            });
        };

        const programSwiper = new Swiper(swiperNode, {
            slidesPerView: 'auto',   // widths are set in css/styles.css
            spaceBetween: 20,
            centeredSlides: true,
            loop: true,
            initialSlide: desktop.matches ? 1 : 0, // desktop opens with a card on each side
            speed: reducedMotion ? 0 : 600,
            grabCursor: true,
            autoplay: reducedMotion ? false : {
                delay: AUTOPLAY_DELAY,
                disableOnInteraction: false,
                pauseOnMouseEnter: true,
            },
            navigation: {
                prevEl: slider.querySelector('.program-slider_arrow.is-previous'),
                nextEl: slider.querySelector('.program-slider_arrow.is-next'),
            },
            pagination: {
                el: slider.querySelector('.program-slider_pagination'),
                clickable: true,
                bulletClass: 'program-slider_dot',
                bulletActiveClass: 'is-active',
                renderBullet: (index, className) =>
                    `<button type="button" class="${className}" aria-label="Go to card ${index + 1}"><span class="program-slider_dot-fill"></span></button>`,
            },
            on: {
                init: (instance) => highlightActive(instance, 0),
                slideChangeTransitionStart: (instance) => highlightActive(instance),
                autoplayTimeLeft: (instance, time, remaining) => {
                    const elapsed = gsap.utils.clamp(0, 1, 1 - remaining);
                    setDotFill(DOT_START + (100 - DOT_START) * elapsed);
                },
            },
        });

        swiperInstances.push(programSwiper);
        desktop.addEventListener('change', () => highlightActive(programSwiper, 0));

        if (reducedMotion) return;

        // Only run while the slider is on screen and nothing inside it has keyboard focus
        const updateAutoplay = () => {
            const shouldRun = inView && !hasFocus;
            if (shouldRun && !programSwiper.autoplay.running) programSwiper.autoplay.start();
            if (!shouldRun && programSwiper.autoplay.running) programSwiper.autoplay.stop();
        };

        programSwiper.autoplay.stop();
        new IntersectionObserver(([entry]) => {
            inView = entry.isIntersecting;
            updateAutoplay();
        }, { threshold: 0.3 }).observe(slider);

        slider.addEventListener('focusin', (event) => {
            hasFocus = event.target.matches(':focus-visible');
            updateAutoplay();
        });
        slider.addEventListener('focusout', () => {
            hasFocus = false;
            updateAutoplay();
        });
    });

    // FREE SWIPE Swiper Instances
    const animeSwipersList = document.querySelectorAll('.swiper.free-swipe-row');

    // Continuous, never-ending carousel (marquee). Needs the Swiper bundle (Autoplay module)
    // and `linear` easing on the wrapper (see .animated-row in css/styles.css).
    if (animeSwipersList.length > 0) {

        animeSwipersList.forEach((swiper) => {
            // Controls can sit inside .swiper or beside it in the same wrapper
            const scope = swiper.parentElement;
            const findControl = (selector) =>
                swiper.querySelector(selector) || scope.querySelector(selector);

            const swiperPagination = findControl('.swiper-pagination');

            const swiperEl = new Swiper(swiper, {
                slidesPerView: 1.25,
                spaceBetween: 16,
                direction: 'horizontal',
                loop: true,
                // freeMode: true,
                // centeredSlides: true,
                // loopAdditionalSlides: 4,   // extra clones so the loop never shows a gap
                speed: 7000,               // ms per slide step: higher = slower scroll
                // allowTouchMove: true,     // dragging would interrupt the continuous motion
                autoplay: {
                    delay: 0,              // no pause between steps = constant movement
                    disableOnInteraction: false,
                    pauseOnMouseEnter: false,
                },
                pagination: {
                    el: swiperPagination,
                },
                breakpoints: {
                    // for screens 500px wide and up
                    500: {
                        slidesPerView: 2.25,
                    },
                    // for screens 768px wide and up
                    768: {
                        slidesPerView: 3.25,
                    }
                },
            });

            swiperInstances.push(swiperEl);
        });

        // update() lives on the Swiper instance, not the DOM element
        window.addEventListener('resize', () => {
            swiperInstances.forEach((instance) => {
                instance.update();
            });
        });
    }

    console.log("running swiperInit()");

}