// HERO WIDGETS (Nutrium Care)
// The floating cards fade in one after the other, then lean a little towards the pointer on hover.
// Layout and position live in Webflow (.hero-widget). They are hidden below 992px.
export function heroWidgets() {
    const hero = document.querySelector('header:has(.hero-widget)');
    if (!hero) return;

    const widgets = gsap.utils.toArray('.hero-widget', hero);

    gsap.matchMedia().add('(min-width: 992px) and (prefers-reduced-motion: no-preference)', () => {
        gsap.from(widgets, {
            autoAlpha: 0, y: 14, scale: 0.94,
            duration: 1, delay: 0.6, stagger: 0.15, ease: 'power3.out'
        });

        if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

        // The hero text covers some of the cards, so the pointer is compared with each card's box
        let active = null;
        const settle = widget => gsap.to(widget, { xPercent: 0, yPercent: 0, rotation: 0, duration: 1.2, ease: 'power3.out', overwrite: 'auto' });

        const onMove = e => {
            let hovered = null;
            widgets.forEach(widget => {
                const box = widget.getBoundingClientRect();
                const dx = (e.clientX - box.left) / box.width - 0.5;
                const dy = (e.clientY - box.top) / box.height - 0.5;
                if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) return;
                hovered = widget;
                gsap.to(widget, {
                    xPercent: dx * 600 / box.width, // up to 3px each way
                    yPercent: (dy * 6 - 2) * 100 / box.height,
                    rotation: dx * 1.5,
                    duration: 0.8, ease: 'power3.out', overwrite: 'auto'
                });
            });
            if (active && active !== hovered) settle(active);
            active = hovered;
        };
        const onLeave = () => {
            if (active) settle(active);
            active = null;
        };

        hero.addEventListener('pointermove', onMove);
        hero.addEventListener('pointerleave', onLeave);
        return () => {
            hero.removeEventListener('pointermove', onMove);
            hero.removeEventListener('pointerleave', onLeave);
        };
    });
}
