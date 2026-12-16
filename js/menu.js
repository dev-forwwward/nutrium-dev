export function navBarMenu() {
    navInit();
    legacyNavBarMenu();
}

/*
 * NAV (Webflow component "NavBar", root .navwrap)
 * Ported from nutrium-design-ref/2026-11-09-homepage_us.
 *  - shrinks to a compact bar on scroll (desktop)
 *  - dropdown panels (.ddwrap) open on hover/focus, toggle on click
 *  - at tablet/mobile widths the desktop links are cloned into a two-level
 *    full-screen menu (.mmenu) opened by the burger (.mburger)
 */
function navInit() {
    const nav = document.querySelector('.navwrap');
    if (!nav) return;

    const mm = nav.querySelector('.mmenu');
    const burger = nav.querySelector('.mburger');
    const html = document.documentElement;
    const mq = window.matchMedia(`(max-width: ${window.tabletBreakpoint ?? 991}px)`);

    // placeholder links ("#") must not jump the page to the top
    nav.addEventListener('click', (e) => {
        const a = e.target.closest('a[href="#"]');
        if (a) e.preventDefault();
    });

    // ---------------------------------------
    // MOBILE MENU
    // Built once from the desktop links, so both always stay in sync.
    let setOpen = () => { };
    if (mm && burger) {
        const main = document.createElement('div');
        main.className = 'mpane main';
        const sub = document.createElement('div');
        sub.className = 'mpane sub';
        mm.append(main, sub);

        const chev = nav.querySelector('.nav-links .navlink svg');

        nav.querySelectorAll('.nav-links .navlink').forEach((a) => {
            const label = a.querySelector('.lbl').textContent;
            const m = document.createElement('a');
            m.href = a.getAttribute('href') || '#';
            const icon = a.querySelector('svg');
            m.innerHTML = `<span>${label}</span>${icon ? icon.outerHTML : ''}`;
            main.appendChild(m);

            // second level: same content as the desktop dropdown, stacked
            const dd = a.dataset.dd && nav.querySelector(`#dd-${a.dataset.dd} .dd`);
            if (!dd) return;
            m.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                sub.innerHTML = '';

                const back = document.createElement('a');
                back.href = '#';
                back.className = 'mback';
                back.innerHTML = `${chev ? chev.outerHTML : ''}<span>${label}</span>`;
                back.addEventListener('click', (ev) => {
                    ev.preventDefault();
                    ev.stopPropagation();
                    mm.classList.remove('lvl2');
                });

                const inner = document.createElement('div');
                inner.className = 'msub msub-in';
                // every column of links (plain lists or the specialties body), then the card
                dd.querySelectorAll('.dd-list, .dd-body').forEach((col) => inner.appendChild(col.cloneNode(true)));
                const card = dd.querySelector('.dd-card');
                if (card) inner.appendChild(card.cloneNode(true));

                sub.append(back, inner);
                sub.scrollTop = 0;
                mm.classList.add('lvl2');
            });
        });

        const lang = nav.querySelector('.lang');
        if (lang) {
            const foot = document.createElement('div');
            foot.className = 'mfoot';
            const m = document.createElement('a');
            m.href = lang.getAttribute('href') || '#';
            m.className = 'mlang';
            m.innerHTML = lang.innerHTML;
            foot.appendChild(m);
            main.appendChild(foot);
        }

        setOpen = (open) => {
            nav.classList.toggle('mopen', open);
            html.classList.toggle('mlock', open);
            burger.setAttribute('aria-expanded', String(open));
            if (open) main.scrollTop = 0;
            else setTimeout(() => mm.classList.remove('lvl2'), 250);
        };

        const toggle = () => setOpen(!nav.classList.contains('mopen'));
        burger.setAttribute('aria-expanded', 'false');
        burger.addEventListener('click', toggle);
        burger.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggle();
            }
        });
    }

    // ---------------------------------------
    // DROPDOWN PANELS (desktop): each .navlink[data-dd="x"] opens its .ddwrap#dd-x
    //
    // Markup: the trigger and its panel share one wrapper inside .nav-links:
    //   <div> <a.navlink data-dd="x"> … </a> <div.ddwrap id="dd-x"> … </div> </div>
    // The wrapper is the hover/focus area, so the pointer can travel from the link to the
    // panel (and keyboard focus can move into it) without the panel closing.
    // A panel that still lives elsewhere in the nav (#dd-x) keeps working: the link and the
    // panel are then watched separately, as before.
    let timer = 0;
    let owner = null;
    let current = null;

    // panels are centred under the bar in CSS (.ddwrap: left 50%, translate -50%)
    const hide = () => {
        clearTimeout(timer);
        if (current) current.classList.remove('show');
        if (owner) owner.classList.remove('open');
        owner = current = null;
    };
    const open = (a, dd) => {
        clearTimeout(timer);
        if (owner && owner !== a) owner.classList.remove('open');
        if (current && current !== dd) current.classList.remove('show');
        owner = a;
        current = dd;
        a.classList.add('open');
        dd.classList.add('show');
    };
    const close = () => {
        clearTimeout(timer);
        timer = setTimeout(hide, 160);
    };

    nav.querySelectorAll('[data-dd]').forEach((a) => {
        const item = a.parentElement;
        const next = a.nextElementSibling;
        // panel right after its trigger in a wrapper of its own (one trigger per wrapper)
        const nested = next && next.classList.contains('ddwrap') && item.querySelectorAll('[data-dd]').length === 1;
        const dd = nested ? next : nav.querySelector(`#dd-${a.dataset.dd}`);
        if (!dd) return;

        if (nested) {
            // wrapper = trigger + panel: moving between them never counts as leaving
            item.addEventListener('mouseenter', () => open(a, dd));
            item.addEventListener('mouseleave', close);
            item.addEventListener('focusin', () => open(a, dd));
            item.addEventListener('focusout', (e) => {
                if (!item.contains(e.relatedTarget)) close();
            });
        } else {
            a.addEventListener('mouseenter', () => open(a, dd));
            a.addEventListener('mouseleave', close);
            a.addEventListener('focus', () => open(a, dd));
            a.addEventListener('blur', close);
            dd.addEventListener('mouseenter', () => clearTimeout(timer));
            dd.addEventListener('mouseleave', close);
        }
        a.addEventListener('click', (e) => {
            e.preventDefault();
            (dd.classList.contains('show') && owner === a) ? hide() : open(a, dd);
        });
    });

    // ---------------------------------------
    // COMPACT BAR ON SCROLL (desktop only)
    let wasCompact = nav.classList.contains('compact');
    const onScroll = () => {
        const compact = !mq.matches && window.scrollY > 60;
        nav.classList.toggle('compact', compact);
        // the bar changes width: the open dropdown would be misplaced
        if (compact !== wasCompact) {
            wasCompact = compact;
            hide();
        }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // crossing the tablet breakpoint: reset both modes
    mq.addEventListener('change', () => {
        setOpen(false);
        hide();
        onScroll();
    });

    window.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        hide();
        if (nav.classList.contains('mopen')) setOpen(false);
    });
}

/*
 * Previous nav (Relume navbar6 + #menu-trigger). Kept as-is; does nothing
 * unless that markup is on the page.
 */
function legacyNavBarMenu() {
    // ---------------------------------------
    // NAV MENU
    const trigger = document.querySelector('#menu-trigger');
    if (!trigger) return;
    const menuNavBar = document.querySelector(".mobile-dropdown-menu");
    const navLinks = document.querySelectorAll('.menu-link');
    const html = document.documentElement;
    const body = document.body;
    const mobileMenu = document.querySelector('.mobile-dropdown-menu');

    let scrollY = 0;
    // Hide initially with class
    //mobileMenu.classList.add('is-hidden');

    trigger.addEventListener("click", function (event) {
        event.stopPropagation();

        const isOpen = menuNavBar.classList.contains("w--open");

        if (isOpen) {
            // CLOSE MENU
            body.classList.remove("navbar-menu-open");
            html.classList.remove("lock-viewport");

            // Restore scroll
            body.style.position = '';
            body.style.top = '';
            window.scrollTo(0, scrollY);

            gsap.to(mobileMenu, {
                opacity: 0,
                duration: 0.3,
                onComplete: () => {
                    //mobileMenu.classList.add('is-hidden');
                    menuNavBar.classList.remove("w--open");
                    gsap.set('.mobile-dropdown-menu', { display: 'none' });
                }
            });


        } else {
            // OPEN MENU
            scrollY = window.scrollY;

            // Lock scroll
            body.style.position = 'fixed';
            body.style.top = `-${scrollY}px`;
            body.classList.add("navbar-menu-open");
            html.classList.add("lock-viewport");

            // Remove display none
            //mobileMenu.classList.remove('is-hidden');

            gsap.timeline({ defaults: { overwrite: true } })
                .fromTo('.mobile-dropdown-menu', { opacity: 0 }, {
                    opacity: 1,
                    duration: 0.5,
                    ease: 'power2.out',
                    onStart: () => {
                        menuNavBar.classList.add("w--open");
                        gsap.set('.mobile-dropdown-menu', { display: 'flex' });
                        html.classList.add("lock-viewport"); // ✅ lock scroll
                    }
                })
                .fromTo('.nav_menu_bg_gradient', { opacity: 0 }, {
                    opacity: 1,
                    duration: 0.5,
                    ease: 'power3.out'
                }, "<")
                .fromTo('.menu-link-container, .mobile-dropdown-menu .button, .text-size-medium', {
                    opacity: 0,
                    yPercent: 10
                }, {
                    opacity: 1,
                    yPercent: 0,
                    stagger: 0.1,
                    duration: 1,
                    ease: 'power2.out'
                }, "<");
        }
    });



    // ---------------------------------------
    // MENU - ACCORDION
    //https://webflow.com/made-in-webflow/website/pageblock-accordion-with-plus

    class PBAccordionMenu {
        constructor() {
            this.cleanupInitialState();
            this.init();
        }

        cleanupInitialState() {
            document.querySelectorAll('[pb-component-menu="accordion"]').forEach(accordion => {
                const group = accordion.querySelector('[pb-accordion-element-menu="group"]');
                if (!group) return;

                const items = group.querySelectorAll('[pb-accordion-element-menu="accordion"]');
                items.forEach(item => {
                    const content = item.querySelector('[pb-accordion-element-menu="content"]');
                    const trigger = item.querySelector('[pb-accordion-element-menu="trigger"]');
                    const arrow = item.querySelector('[pb-accordion-element-menu="arrow"]');
                    const plus = item.querySelector('[pb-accordion-element-menu="plus"]');

                    if (content) {
                        content.style.maxHeight = '0';
                        content.style.opacity = '0';
                        content.style.visibility = 'hidden';
                        content.style.display = 'none';
                    }
                    if (trigger) trigger.setAttribute('aria-expanded', 'false');

                    item.classList.remove('is-active-accordion');
                    content?.classList.remove('is-active-accordion');
                    if (arrow) arrow.classList.remove('is-active-accordion');
                    if (plus) plus.classList.remove('is-active-accordion');
                });

                const initial = group.getAttribute('pb-accordion-initial');
                if (initial && initial !== 'none') {
                    const initialItem = items[parseInt(initial) - 1];
                    if (initialItem) {
                        this.openAccordion(initialItem);
                    }
                }
            });
        }

        init() {
            document.querySelectorAll('[pb-component-menu="accordion"]').forEach(accordion => {
                const group = accordion.querySelector('[pb-accordion-element-menu="group"]');
                if (!group) return;
                group.addEventListener('click', (e) => this.handleClick(e, group));
            });
        }

        handleClick(event, group) {
            const triggerClicked = event.target.closest('[pb-accordion-element-menu="trigger"]');
            if (!triggerClicked) return; // only toggle if the trigger itself (or a child of it) was clicked

            const accordionItem = triggerClicked.closest('[pb-accordion-element-menu="accordion"]');
            if (!accordionItem) return;

            const isOpen = accordionItem.classList.contains('is-active-accordion');
            const isSingle = group.getAttribute('pb-accordion-single-menu') === 'true';

            if (isSingle) {
                group.querySelectorAll('[pb-accordion-element-menu="accordion"]').forEach(item => {
                    if (item !== accordionItem && item.classList.contains('is-active-accordion')) {
                        this.closeAccordion(item);
                    }
                });
            }

            if (isOpen) {
                this.closeAccordion(accordionItem);
            } else {
                this.openAccordion(accordionItem);
            }
        }

        openAccordion(item) {
            const trigger = item.querySelector('[pb-accordion-element-menu="trigger"]');
            const content = item.querySelector('[pb-accordion-element-menu="content"]');
            const arrow = item.querySelector('[pb-accordion-element-menu="arrow"]');
            const plus = item.querySelector('[pb-accordion-element-menu="plus"]');

            content.style.visibility = 'visible';
            content.style.display = 'block';

            content.offsetHeight;

            const contentHeight = content.scrollHeight;

            requestAnimationFrame(() => {
                content.style.maxHeight = `${contentHeight}px`;
                content.style.opacity = '1';
                trigger.setAttribute('aria-expanded', 'true');
                item.classList.add('is-active-accordion');
                content.classList.add('is-active-accordion');
                if (arrow) arrow.classList.add('is-active-accordion');
                if (plus) plus.classList.add('is-active-accordion');
            });

            content.addEventListener('transitionend', () => {
                if (item.classList.contains('is-active-accordion')) {
                    content.style.maxHeight = 'none';
                }
            }, { once: true });
        }

        closeAccordion(item) {
            const trigger = item.querySelector('[pb-accordion-element-menu="trigger"]');
            const content = item.querySelector('[pb-accordion-element-menu="content"]');
            const arrow = item.querySelector('[pb-accordion-element-menu="arrow"]');
            const plus = item.querySelector('[pb-accordion-element-menu="plus"]');

            content.style.maxHeight = `${content.scrollHeight}px`;
            content.style.display = 'block';

            content.offsetHeight;

            requestAnimationFrame(() => {
                content.style.maxHeight = '0';
                content.style.opacity = '0';
                trigger.setAttribute('aria-expanded', 'false');
                item.classList.remove('is-active-accordion');
                content.classList.remove('is-active-accordion');
                if (arrow) arrow.classList.remove('is-active-accordion');
                if (plus) plus.classList.remove('is-active-accordion');
            });

            content.addEventListener('transitionend', () => {
                if (!item.classList.contains('is-active-accordion')) {
                    content.style.visibility = 'hidden';
                    content.style.display = 'none';
                }
            }, { once: true });
        }
    }

    // Initialize
    new PBAccordionMenu();





    /* Menu HIDE/REVEAL w/ Scroll */
    let lastScrollTop = 0;
    const navComponent = document.querySelector(".navbar_component");

    if (!navComponent) {
        console.warn("navComponent not found.");
        return;
    }

    const handleScroll = () => {
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        const isOpen = menuNavBar.classList.contains("w--open");

        if (!isOpen) {
            if (scrollTop > lastScrollTop && scrollTop > 10) {
                let navHeight = navComponent.offsetHeight;
                navComponent.style.top = `-${navHeight}px`;
            } else {
                navComponent.style.top = "0";
            }
        }

        if (scrollTop > 50 && !isOpen) {
            navComponent.classList.add("scrolled");
        } else {
            navComponent.classList.remove("scrolled");
        }

        lastScrollTop = scrollTop <= 0 ? 0 : scrollTop;
    };

    // Run scroll logic on load in case page is opened mid-scroll
    handleScroll();

    window.addEventListener("scroll", handleScroll);





    // when the user hovers a link on the right side, 
    // the image on the left of the submenu should change
    //
    const links  = document.querySelectorAll(".item_list_dropdown");
    const box    = document.getElementById("submenu-image");
    const layers = box ? box.querySelectorAll(".col_img") : [];

    if (!links.length || layers.length < 2) return;

    let active = 0; // index of the currently visible layer
    const cache = new Map(); // remembers which URLs are loaded
    cache.set("current", null);

    function crossfade(url) {
        if (!url || cache.get("current") === url) return;

        const next = active ^ 1;           // toggle 0/1
        const nextImg = layers[next];
        const curImg  = layers[active];

        const reveal = () => {
        nextImg.classList.add("show");   // fade in next
        curImg.classList.remove("show"); // fade out current
        active = next;
        cache.set("current", url);
        };

        // set src and wait for load to avoid any gap
        nextImg.src = url;

        // Prefer decode() for instant-ready swap when possible
        if ("decode" in nextImg) {
        nextImg.decode().then(() => {
            cache.set(url, true);
            reveal();
        }).catch(() => {
            // fallback if decode fails (SVG, etc.)
            nextImg.addEventListener("load", () => { cache.set(url, true); reveal(); }, { once: true });
        });
        } else {
        nextImg.addEventListener("load", () => { cache.set(url, true); reveal(); }, { once: true });
        }
    }

    // Hover bindings
    links.forEach(link => {
        link.addEventListener("mouseenter", () => {
        crossfade(link.getAttribute("data-img"));
        });
    });

    // Initial image (from first link)
    const first = links[0]?.getAttribute("data-img");
    if (first) {
        layers[active].src = first;
        layers[active].classList.add("show");
        cache.set(first, true);
        cache.set("current", first);
    }

    console.log("running navBarMenu()");

}