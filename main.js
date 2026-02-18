import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from '@studio-freight/lenis';

document.addEventListener("DOMContentLoaded", () => {
    // Register GSAP Plugins
    gsap.registerPlugin(ScrollTrigger);

    // Initialize Lenis for smooth scrolling
    const isMobile = () => window.innerWidth <= 768;
    const isTouch = () => window.matchMedia('(hover: none) and (pointer: coarse)').matches;

    const lenis = new Lenis({
        duration: 1.2,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: 'vertical',
        gestureDirection: 'vertical',
        smoothWheel: true,
        smoothTouch: true,
        touchMultiplier: 2,
        infinite: false,
    });

    // Sync Lenis with GSAP Ticker
    gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);

    // Canvas Setup
    const canvas = document.getElementById("hero-canvas");
    const ctx = canvas.getContext("2d");
    const frameCount = 181;
    const sequence = { frame: 0 };
    const frames = [];
    const imagePath = (index) => `./frames/frame_${index.toString().padStart(4, '0')}.jpg`;

    const resizeCanvas = () => {
        const dpr = window.devicePixelRatio || 1;
        canvas.width = window.innerWidth * dpr;
        canvas.height = window.innerHeight * dpr;
        ctx.scale(dpr, dpr);
        render();
    };
    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();

    function render() {
        const index = Math.round(sequence.frame);
        const img = frames[index];
        if (img && img.complete && img.naturalHeight !== 0) {
            const canvasWidth = canvas.width / (window.devicePixelRatio || 1);
            const canvasHeight = canvas.height / (window.devicePixelRatio || 1);

            const hRatio = canvasWidth / img.width;
            const vRatio = canvasHeight / img.height;
            const ratio = Math.max(hRatio, vRatio);
            const centerShift_x = (canvasWidth - img.width * ratio) / 2;
            const centerShift_y = (canvasHeight - img.height * ratio) / 2;

            ctx.save();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.restore();

            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, img.width, img.height, centerShift_x, centerShift_y, img.width * ratio, img.height * ratio);
        }
    }

    let imagesLoaded = 0;
    const loaderProgress = document.querySelector('.loader-progress');
    const loaderBar = document.querySelector('.loader-progress-bar');
    const loader = document.querySelector('.loader');
    let hasStarted = false;

    document.body.style.overflow = "hidden";

    // Critical: Load first batch of frames before starting
    const preloadFrames = async () => {
        const batchSize = 50; // Load first 50 frames for immediate playback
        const promises = [];

        for (let i = 0; i < batchSize; i++) {
            const img = new Image();
            const p = new Promise((resolve, reject) => {
                img.onload = () => {
                    frames[i] = img;
                    resolve();
                };
                img.onerror = () => {
                    console.warn(`Frame ${i} missing`);
                    // Fallback: use previous frame or generic placeholder
                    frames[i] = frames[i - 1] || img;
                    resolve(); // Resolve anyway to not block app
                };
            });
            img.src = imagePath(i);
            promises.push(p);
        }

        // Background load the rest
        for (let i = batchSize; i < frameCount; i++) {
            const img = new Image();
            img.onload = () => frames[i] = img;
            img.src = imagePath(i);
        }

        let completed = 0;
        promises.forEach(p => p.then(() => {
            completed++;
            const progress = Math.round((completed / batchSize) * 100);
            if (loaderProgress) loaderProgress.innerText = progress + "%";
            if (loaderBar) loaderBar.style.width = progress + "%";

            // Text glitch effect during load
            if (completed % 5 === 0 && loaderProgress) {
                gsap.to(loaderProgress, { x: Math.random() * 10 - 5, duration: 0.1, yoyo: true, repeat: 1 });
            }
        }));

        await Promise.all(promises);
        startApp();
    };

    // ── Hero Letter Splitting (mobile only) ──
    if (isMobile()) {
        const heroTitle = document.querySelector('.hero-title');
        if (heroTitle) {
            const text = heroTitle.textContent.trim(); // "9TEEN"
            heroTitle.innerHTML = text.split('').map(ch =>
                `<span class="hero-letter">${ch}</span>`
            ).join('');
        }
    }

    const startApp = () => {
        if (hasStarted) return;
        hasStarted = true;

        // Force final update
        if (loaderProgress) loaderProgress.innerText = "100%";
        if (loaderBar) loaderBar.style.width = "100%";

        gsap.to(loader, {
            clipPath: "polygon(0 0, 100% 0, 100% 0, 0 0)",
            duration: 1.5,
            ease: "power4.inOut",
            onComplete: () => {
                loader.style.display = "none";
                document.body.style.overflow = "auto";
                initAnimations();
                if (isMobile()) initMobileAnimations();
            }
        });
    };

    // Start Loading Immediately
    preloadFrames();

    function initAnimations() {
        // Hero Section
        gsap.set(".hero-title", { opacity: 0, scale: 0.8, filter: "blur(20px)" });
        // Fade IN
        // Initialize text as invisible/faded out
        gsap.set(".hero-title", { opacity: 0, scale: 0.8, filter: "blur(10px)" });

        // Hero Section - PURE CANVAS CONTROL + TEXT PARALLAX
        const heroTl = gsap.timeline({
            scrollTrigger: {
                trigger: "#hero",
                start: "top top",
                end: "+=300%",
                pin: true,
                scrub: 0.5,
            }
        });

        // Frame Sequence
        heroTl.to(sequence, {
            frame: frameCount - 1,
            snap: "frame",
            ease: "none",
            onUpdate: render,
            duration: 1
        }, 0);

        // Text Animation (Appear at the END of video)
        heroTl.to(".hero-title", {
            scale: 1,
            opacity: 1,
            filter: "blur(0px)",
            ease: "power2.out",
            duration: 0.3 // Short appearance duration
        }, 0.7); // Start 70% into the timeline

        // Hybrid Scroll (Horizontal) — Desktop only
        const hybridSection = document.querySelector("#hybrid");
        const hybridWrapper = document.querySelector(".hybrid-wrapper");

        let hybridScrollTrigger = null;

        const initHybridScroll = () => {
            if (hybridScrollTrigger) {
                hybridScrollTrigger.kill();
                hybridScrollTrigger = null;
                gsap.set(hybridWrapper, { x: 0 });
            }

            if (hybridSection && hybridWrapper && !isMobile()) {
                hybridScrollTrigger = ScrollTrigger.create({
                    trigger: "#hybrid",
                    pin: true,
                    scrub: 1,
                    end: "+=2000",
                    animation: gsap.to(hybridWrapper, {
                        x: () => -(hybridWrapper.scrollWidth - window.innerWidth),
                        ease: "none",
                    })
                });
            }
        };

        initHybridScroll();

        // Re-init on resize
        window.addEventListener('resize', () => {
            initHybridScroll();
            ScrollTrigger.refresh();
        });

        // --- CHAOTIC MARQUEE LOGIC ---
        const marqueeRows = document.querySelectorAll('.marquee-row');
        marqueeRows.forEach(row => {
            const content = row.querySelector('.marquee-content');
            const speed = parseFloat(row.dataset.speed) || 1;

            // Clone for infinite loop
            content.innerHTML += content.innerHTML;

            // Base animation
            const timeline = gsap.timeline({ repeat: -1 });
            const totalWidth = content.scrollWidth / 2;

            timeline.to(content, {
                x: -totalWidth,
                duration: 20 / Math.abs(speed),
                ease: "none",
                modifiers: {
                    x: gsap.utils.unitize(x => parseFloat(x) % totalWidth)
                }
            });

            // Velocity Proxy
            ScrollTrigger.create({
                trigger: "body",
                start: "top top",
                end: "bottom bottom",
                onUpdate: (self) => {
                    const velocity = self.getVelocity() / 1000;
                    const timeScale = 1 + (Math.abs(velocity) * 0.5);
                    // Dynamic speed boost
                    gsap.to(timeline, { timeScale: timeScale, duration: 0.2 });
                }
            });
        });

        // Premium Comet Tail Cursor - MASSIVE
        if (window.matchMedia("(pointer: fine)").matches) {
            document.body.classList.add("custom-cursor");

            const cursor = document.querySelector(".cursor");
            const trailCount = 40; // MASSIVE COMET
            const trails = [];

            // Create trails
            for (let i = 0; i < trailCount; i++) {
                const dot = document.createElement("div");
                dot.classList.add("cursor-trail");
                document.body.appendChild(dot);
                trails.push(dot);
            }

            // Create Tour Hover Image (Singleton)
            let tourImg = document.querySelector(".tour-hover-img");
            if (!tourImg) {
                tourImg = document.createElement("img");
                tourImg.classList.add("tour-hover-img");
                document.body.appendChild(tourImg);
            }

            // Mouse Move
            window.addEventListener("mousemove", (e) => {
                const { clientX: x, clientY: y } = e;

                // Main cursor
                gsap.to(cursor, { x, y, duration: 0.1, ease: "power2.out" });

                // Trails with fluid stagger
                trails.forEach((dot, index) => {
                    gsap.to(dot, {
                        x, y,
                        duration: 0.1 + (index * 0.04), // Smooth expansion
                        ease: "power2.out",
                        opacity: Math.max(0, 0.6 - (index / trailCount))
                    });
                });

                // Tour Hover Position (Stuck to cursor)
                if (tourImg.classList.contains("active")) {
                    gsap.to(tourImg, {
                        x: x + 40, // Offset right
                        y: y + 40, // Offset bottom
                        duration: 0.3,
                        ease: "power3.out"
                    });
                }
            });

            // Hover Logic
            const targets = "a, button, .track-item, .bento-item, .gallery-card, .tour-date";
            document.querySelectorAll(targets).forEach(el => {
                el.addEventListener("mouseenter", () => cursor.classList.add('active'));
                el.addEventListener("mouseleave", () => cursor.classList.remove('active'));
            });

            // Tour Date Hover Logic
            const tourDates = document.querySelectorAll(".tour-date");
            const cityImages = [
                "https://images.unsplash.com/photo-1549144511-f099e773c147?q=80&w=400", // City 1
                "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?q=80&w=400", // City 2
                "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?q=80&w=400", // City 3
                "https://images.unsplash.com/photo-1444723121867-7a241cacace9?q=80&w=400"  // City 4
            ];

            tourDates.forEach((el, index) => {
                el.addEventListener("mouseenter", () => {
                    tourImg.src = cityImages[index % cityImages.length];
                    tourImg.classList.add("active");
                });
                el.addEventListener("mouseleave", () => {
                    tourImg.classList.remove("active");
                });
            });
        }

        // General Reveal Animations
        const revealElements = gsap.utils.toArray(".about-text p, .track-item, .merch-card");
        revealElements.forEach(el => {
            gsap.from(el, {
                y: 50,
                opacity: 0,
                duration: 1.2,
                ease: "power3.out",
                scrollTrigger: {
                    trigger: el,
                    start: "top 90%",
                    toggleActions: "play none none reverse"
                }
            });
        });

        // Nuclear Image Fix
        window.addEventListener('load', () => {
            document.querySelectorAll('img').forEach(img => {
                if (!img.complete || img.naturalWidth === 0) {
                    img.src = 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?q=80&w=800';
                }
            });
        });

        // Reveal Text Effect
        gsap.utils.toArray(".reveal-text span").forEach(span => {
            gsap.fromTo(span,
                { backgroundSize: "0% 100%", backgroundPosition: "0% 0%" },
                {
                    backgroundSize: "100% 100%",
                    ease: "none",
                    scrollTrigger: {
                        trigger: span,
                        start: "top 80%",
                        end: "top 40%",
                        scrub: true
                    }
                }
            );
        });

        // Music Interactivity (CD COLOR CHANGE RESTORED)
        const tracks = document.querySelectorAll(".track-item");
        const diskVisual = document.querySelector(".disk-visual");
        const activeTrackLabel = document.querySelector(".active-track-name");

        if (tracks.length > 0 && diskVisual && activeTrackLabel) {
            tracks.forEach(track => {
                track.addEventListener("mouseenter", () => {
                    const name = track.querySelector(".track-name").innerText;
                    const gradient = track.getAttribute("data-gradient");

                    activeTrackLabel.innerText = name;

                    // CRITICAL: Change CD Color
                    diskVisual.style.background = gradient;

                    gsap.to(diskVisual, {
                        scale: 1.1,
                        duration: 0.3,
                        ease: "power2.out"
                    });
                });
                track.addEventListener("mouseleave", () => {
                    gsap.to(diskVisual, {
                        scale: 1,
                        duration: 0.3,
                        ease: "power2.out"
                    });
                });
            });
        }

        // Tour Date Hover - SPECIFIC CITY IMAGES
        const tourDates = document.querySelectorAll(".tour-date");
        const tourImg = document.querySelector(".tour-hover-img");
        const cityImages = [
            "https://images.unsplash.com/photo-1595658658481-d53d3f999875?q=80&w=400", // Vizag / Beach
            "https://images.unsplash.com/photo-1566552881560-0be862a7c445?q=80&w=400", // Mumbai / Skyline
            "https://images.unsplash.com/photo-1596760411126-38439da59d89?q=80&w=400", // Bangalore / Tech
            "https://images.unsplash.com/photo-1587474260584-1b35a7a91f73?q=80&w=400"  // Delhi / India Gate
        ];

        if (tourDates.length > 0 && tourImg) {
            tourDates.forEach((el, index) => {
                el.addEventListener("mouseenter", () => {
                    tourImg.src = cityImages[index % cityImages.length];
                    tourImg.classList.add("active");
                });
                el.addEventListener("mouseleave", () => {
                    tourImg.classList.remove("active");
                });
            });
        }
        // 3D Circular Gallery (Desktop only — Mobile uses CSS flat scroll strip)
        const gallerySection = document.querySelector("#circular-gallery");
        const galleryTrack = document.querySelector(".circular-gallery-track");
        const galleryCards = document.querySelectorAll(".gallery-card");

        if (gallerySection && galleryTrack && galleryCards.length > 0) {
            if (!isMobile()) {
                // ── Desktop 3D Carousel ──
                const autoRotateSpeed = 0.02;
                const radius = window.innerWidth < 1024 ? 350 : 450;
                const anglePerItem = 360 / galleryCards.length;

                let rotation = 0;
                let isDragging = false;
                let lastX = 0;
                let dragVelocity = 0;

                const updateGallery = () => {
                    gsap.set(galleryTrack, {
                        transformStyle: "preserve-3d",
                        transform: `rotateY(${rotation}deg)`
                    });
                    galleryCards.forEach((card, i) => {
                        const itemAngle = i * anglePerItem;
                        const totalRotation = rotation % 360;
                        const relativeAngle = (itemAngle + totalRotation + 360) % 360;
                        const normalizedAngle = Math.abs(relativeAngle > 180 ? 360 - relativeAngle : relativeAngle);
                        const opacity = Math.max(0.1, 1 - (normalizedAngle / 150));
                        gsap.set(card, {
                            transform: `rotateY(${itemAngle}deg) translateZ(${radius}px)`,
                            opacity: opacity,
                            zIndex: normalizedAngle < 90 ? 100 : 1
                        });
                    });
                };

                const tick = () => {
                    if (!isDragging) {
                        dragVelocity *= 0.95;
                        if (Math.abs(dragVelocity) > 0.01) {
                            rotation += dragVelocity;
                        } else {
                            rotation += autoRotateSpeed;
                        }
                    }
                    updateGallery();
                    requestAnimationFrame(tick);
                };
                requestAnimationFrame(tick);

                // Mouse drag
                gallerySection.addEventListener('mousedown', (e) => {
                    isDragging = true;
                    lastX = e.clientX;
                    gallerySection.style.cursor = 'grabbing';
                });
                window.addEventListener('mousemove', (e) => {
                    if (!isDragging) return;
                    const diff = (e.clientX - lastX) * 0.1;
                    rotation += diff;
                    dragVelocity = diff;
                    lastX = e.clientX;
                });
                window.addEventListener('mouseup', () => {
                    isDragging = false;
                    gallerySection.style.cursor = 'grab';
                });
            } else {
                // ── Mobile: flat horizontal scroll strip — no JS needed, CSS handles it ──
                // Reset any transforms set by JS
                gsap.set(galleryTrack, { transform: 'none', transformStyle: 'flat' });
                galleryCards.forEach(card => {
                    gsap.set(card, { transform: 'none', opacity: 1, zIndex: 'auto' });
                });
            }
        }

        // Footer Glow Effect (Flashlight)
        const glowLogo = document.querySelector('#glow-logo');
        const overlayText = document.querySelector('.logo-overlay');

        if (glowLogo && overlayText) {
            glowLogo.addEventListener('mousemove', (e) => {
                const rect = glowLogo.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;

                overlayText.style.setProperty('--x', `${x}px`);
                overlayText.style.setProperty('--y', `${y}px`);
            });

            // Optional: Smoothly return to center/hide or keep last position
            glowLogo.addEventListener('mouseleave', () => {
                // Let's keep it responsive or maybe fade it? Keep it simple for now.
            });
        }

        ScrollTrigger.refresh();
    }

    // --- MOBILE MENU LOGIC ---
    const menuBtn = document.querySelector('.menu-btn');
    const mobileMenuOverlay = document.querySelector('.mobile-menu-overlay');
    const closeMenuBtn = document.querySelector('.close-menu-btn'); // NEW INTERNAL CLOSE BTN
    const mobileLinks = document.querySelectorAll('.mobile-nav-link');
    let isMenuOpen = false;

    if (menuBtn && mobileMenuOverlay) {
        menuBtn.addEventListener('click', () => {
            isMenuOpen = !isMenuOpen;

            if (isMenuOpen) {
                // Open Menu
                mobileMenuOverlay.classList.add('active');
                menuBtn.textContent = 'CLOSE';
                menuBtn.classList.add('open');
                document.body.style.overflow = 'hidden';

                gsap.to(mobileLinks, {
                    y: 0,
                    opacity: 1,
                    duration: 0.5,
                    stagger: 0.1,
                    ease: 'power3.out',
                    delay: 0.2
                });
            } else {
                // Close Menu
                closeMobileMenu();
            }
        });

        // Close on internal close button click
        if (closeMenuBtn) {
            closeMenuBtn.addEventListener('click', () => {
                closeMobileMenu();
            });
        }

        // Close on link click
        mobileLinks.forEach(link => {
            link.addEventListener('click', () => {
                closeMobileMenu();
            });
        });

        function closeMobileMenu() {
            isMenuOpen = false;
            mobileMenuOverlay.classList.remove('active');
            menuBtn.textContent = 'MENU';
            menuBtn.classList.remove('open');
            document.body.style.overflow = 'auto';

            gsap.to(mobileLinks, {
                y: 30,
                opacity: 0,
                duration: 0.3,
                stagger: 0.05,
                ease: 'power2.in'
            });
        }
    }

    // ── Scroll-Aware Nav ──
    const navEl = document.querySelector('nav');
    const navLinks = document.querySelectorAll('.links a');
    const sections = document.querySelectorAll('section[id]');

    // Add .scrolled class when user scrolls past hero
    lenis.on('scroll', ({ scroll }) => {
        if (scroll > 60) {
            navEl.classList.add('scrolled');
        } else {
            navEl.classList.remove('scrolled');
        }

        // Active link highlighting
        let current = '';
        sections.forEach(section => {
            if (scroll >= section.offsetTop - 120) {
                current = section.getAttribute('id');
            }
        });
        navLinks.forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('href') === `#${current}`) {
                link.classList.add('active');
            }
        });
    });


    // ScrollTrigger Refresh on resize (debounced)
    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            ScrollTrigger.refresh();
        }, 250);
    });

    // ═══════════════════════════════════════════════════════
    //  MOBILE ANIMATIONS — IntersectionObserver System
    // ═══════════════════════════════════════════════════════
    function initMobileAnimations() {

        // ── Universal IntersectionObserver ──
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('in-view');
                    // Don't unobserve — keeps state for re-entry
                }
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

        // Observe all animated elements
        const targets = [
            '.about-content-layer',
            '.track-item',
            '.bento-item',
            '.hybrid-card',
            '.tour-date',
            '.gallery-card',
            '.reveal-text span',
            '.footer-cta-area',
            '.social-pill',
        ];
        targets.forEach(sel => {
            document.querySelectorAll(sel).forEach(el => observer.observe(el));
        });

        // ── Disk Auto Color Cycle ──
        const diskVisual = document.querySelector('.disk-visual');
        const tracks = document.querySelectorAll('.track-item');
        const gradients = [];
        tracks.forEach(t => {
            const g = t.getAttribute('data-gradient');
            if (g) gradients.push(g);
        });

        if (diskVisual && gradients.length > 0) {
            let cycleIndex = 0;
            setInterval(() => {
                cycleIndex = (cycleIndex + 1) % gradients.length;
                diskVisual.style.background = gradients[cycleIndex];
                // Also update active track label
                const label = document.querySelector('.active-track-name');
                const trackName = tracks[cycleIndex]?.querySelector('.track-name')?.innerText;
                if (label && trackName) label.innerText = trackName;
            }, 2800);
        }

        // ── Track tap-to-activate (touch feedback) ──
        tracks.forEach(track => {
            track.addEventListener('touchstart', () => {
                const gradient = track.getAttribute('data-gradient');
                if (diskVisual && gradient) {
                    diskVisual.style.background = gradient;
                }
                const label = document.querySelector('.active-track-name');
                const name = track.querySelector('.track-name')?.innerText;
                if (label && name) label.innerText = name;
            }, { passive: true });
        });

        // ── Gallery Snap Active Card Glow ──
        const galleryContainer = document.querySelector('.gallery-sticky-container');
        const galleryCards = document.querySelectorAll('.gallery-card');

        if (galleryContainer && galleryCards.length > 0) {
            // Show gallery overlays always on mobile
            document.querySelectorAll('.gallery-overlay').forEach(overlay => {
                overlay.style.transform = 'translateY(0)';
            });

            let snapTimer;
            galleryContainer.addEventListener('scroll', () => {
                clearTimeout(snapTimer);
                snapTimer = setTimeout(() => {
                    const containerCenter = galleryContainer.scrollLeft + galleryContainer.offsetWidth / 2;
                    let closestCard = null;
                    let closestDist = Infinity;

                    galleryCards.forEach(card => {
                        const cardCenter = card.offsetLeft + card.offsetWidth / 2;
                        const dist = Math.abs(cardCenter - containerCenter);
                        if (dist < closestDist) {
                            closestDist = dist;
                            closestCard = card;
                        }
                    });

                    galleryCards.forEach(c => c.classList.remove('snap-active'));
                    if (closestCard) closestCard.classList.add('snap-active');
                }, 80);
            }, { passive: true });
        }

        // ── Tour Dates: Tap-to-Expand City Image ──
        const cityImages = [
            'https://images.unsplash.com/photo-1595658658481-d53d3f999875?q=80&w=600',
            'https://images.unsplash.com/photo-1566552881560-0be862a7c445?q=80&w=600',
            'https://images.unsplash.com/photo-1596760411126-38439da59d89?q=80&w=600',
            'https://images.unsplash.com/photo-1587474260584-1b35a7a91f73?q=80&w=600',
        ];

        document.querySelectorAll('.tour-date').forEach((date, i) => {
            // Inject city image accordion
            const imgDiv = document.createElement('div');
            imgDiv.className = 'city-img-mobile';
            const img = document.createElement('img');
            img.src = cityImages[i % cityImages.length];
            img.alt = date.querySelector('.city')?.textContent || 'City';
            img.loading = 'lazy';
            imgDiv.appendChild(img);
            date.appendChild(imgDiv);

            // Toggle on tap
            date.addEventListener('click', () => {
                const isExpanded = date.classList.contains('expanded');
                // Close all others
                document.querySelectorAll('.tour-date.expanded').forEach(d => d.classList.remove('expanded'));
                if (!isExpanded) date.classList.add('expanded');
            });
        });

        // ── Reveal Text: override GSAP scroll trigger on mobile ──
        // GSAP already handles this but we add in-view class for glitch
        const revealSpans = document.querySelectorAll('.reveal-text span');
        const revealObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) entry.target.classList.add('in-view');
            });
        }, { threshold: 0.5 });
        revealSpans.forEach(span => revealObserver.observe(span));
    }

    // Old loader logic removed in favor of robust preloadFrames
});
