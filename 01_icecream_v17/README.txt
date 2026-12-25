HOKKAI Gelato — Ice Cream website
=================================
A standalone Ice Cream site. It no longer has the Ice Cream / Hot Chocolate
toggle: everything in this folder (CSS, JS, images, process film) belongs to
Ice Cream only, so it can be hosted on its own.

Both pages also open by double-clicking index.html. For iPhone / Mac Safari the hero cone
video needs the site hosted or opened through a local server (e.g. VS Code "Live Server").

Pages
  index.html     – the home page (hero, promise, process, take home, footer)
  flavours.html  – the flavours page:
                     1. hero – the six flavours turning on a slow turntable (same motion as the
                        home hero: drifting colour, rising words, "Flavours" marquee, wave edge)
                     2. How we serve – single / double scoop, take-home tub
                     3. The flavour hall – NEW in v12: a pink & mint gelato parlour. It keeps the first
                        hall's layout and controls (angled counters left and right, canopies, mini map,
                        label at the mouse, Previous / Next) with the look of the reference photo.
                        The scroll starts at the entrance and slowly pushes in to the store, then turns
                        to each counter (also ← → keys, drag, swipe, the flavour list at the bottom).
                        Click a counter → details, sizes, add to cart. Walking speed: change
                        "* 112vh" (computers) / "* 92vh" (phones) / "* 150vh" (phones sideways) in .fhall
                        in the "v12" block at the end of assets/css/flavours.css — bigger = slower.
                     4. Perfect pairs – three double-scoop pairings with "Order this pair"
                     then the same footer as the home page.
                   CSS: assets/css/flavours.css · JS: assets/js/flavours.js (page) +
                   assets/js/flavours-hall.js (the 3D hall) +
                   assets/js/flavours-hall-data.js (its shapes, textures and light). No CDN needed any more.
  Both pages share the same header, footer and enquiry pop-up.

  EDITING THE FLAVOURS: open flavours.html and find "EDIT YOUR FLAVOURS HERE" near the end.
  Every name, description, price, size and photo is written there: Coffee, Fruit Based, Citrus,
  Milk Chocolate, Experimental and Classic (with its 4 types: Chocolate, Dark Chocolate, Vanilla, Pista).
  Photos: assets/img/flav/ (free Pexels photos — swap in your own any time); menu icons in
  assets/img/flav/icons/. Each counter's back-wall frame shows the flavour's real photo
  (Classic shows its first type), and the other wall pictures
  use the same photos. When flavours.html is opened straight from the folder,
  browsers block photo files inside 3D, so the hall uses the copies in assets/js/flav-photos.js.
  If you change a photo, the hosted site / Live Server shows it right away; the folder copy only
  updates if flav-photos.js is rebuilt (ask me, or just view the site through Live Server).

New in v16
  • Footer: the photo footer is back, tinted olive #4F5026 like the enquiry section (.foot--ice, last block of style.css).
  • Product pop-ups are centred cards on phones and tablets, not full screen.
  • Titles start with a capital letter.

Brand colours and fonts (v15)
  • Colours: at the top of assets/css/style.css, in body[data-theme='ice'] — olive #4F5026 (headlines, buttons),
    olive deep #2F3017 (text), cream #F6F1E4 (every page), milk, pistachio, strawberry, honey, cocoa, ink muted.
    The home hero keeps its pink. The hall's pop-ups take theirs from .hk-scope in assets/css/flavours.css.
  • Fonts: League Spartan ExtraBold for headlines, first letter in capitals; DM Sans for everything else.
    Both are stored in assets/fonts/, so they also work offline.

Enquiry highlight (v15) — index.html, section "1b", between the hero and the promise
  • Every word is in the HTML. One <div class="ask__thread"> = one little chat; data-seconds = how long each plays.
  • Tapping Ice Cream / Gifting / B2B opens the enquiry with that choice already made.
  • Photos: assets/img/ask/ — one per chat (scoops, gift, counter); swap them in the HTML.
  • Script: assets/js/highlight.js · styles: .ask in the last block of assets/css/style.css

New in v14
  • Clean backgrounds: the floating scoops, berries and leaves and the big outlined words are gone.
  • Flavours in the menu is a link to flavours.html (the list still drops down on hover).
  • Phones & tablets: a Flavours icon and an Enquiry icon sit left and right of the logo; both are also in the
    hamburger menu, where the round arrow beside Flavours folds the list open.
  • Enquiry choices: Ice Cream, Gifting, B2B, Something else.
  • How we serve: three cards (Soft serve removed).
  • Flavour hall: the end wall is closed, brighter, and carries the HOKKAI gelato sign.
  • Hero cone: grows in and plays on every phone. Where a phone blocks videos (battery saver, or Safari opened
    from the folder) the same film plays as a moving picture: assets/img/hero/hero-rose-anim.webp

HOW TO EDIT — everything is in the HTML
  All words, prices, photos, links and contact details are written directly in
  index.html and flavours.html. The JavaScript files only make things move and work;
  you never need to open them to change content.

  Each section in the HTML starts with a comment like
      <!-- ===== 2. THE PROMISE — ... ===== -->
  that says what you can change there.

  • Text:   edit the words between the tags.
  • Photos: change the src="assets/img/..." of the <img>. Keep the alt="..." words in step.
  • Prices: written next to each product and flavour.
  • Phone / email / address / hours: in the footer, the phone menu and the enquiry pop-up
    (search the file for +91 00000 00000 or hello@hokkai.in and change every one).
  • Where enquiries are sent: on <form class="enquiry" ...> → data-email and data-whatsapp.
    The short form messages (data-msg-…) and the step-3 quick ideas (.enq__ideas) are there too.
  • Hot Chocolate button: put the address in the two <a class="cocoa ..." href="#"> links.
  • The process film's steps: in .pz__steps — button text = title, data-line = sentence,
    data-stat / data-stat2 = the big figure shown on the card.
  • The flavour hall: the "EDIT YOUR FLAVOURS HERE" block near the end of flavours.html. The name
    plates, photos, prices and the gelato colour in each case all come from it. Add or remove a flavour
    and the hall grows or shrinks by one counter. Button words are on <div class="hk-hall" ...> (data-txt-…).
  • Menu: the Flavours dropdown and the phone menu list are written in the header of
    each page (both pages have their own copy — change both).

Menu (same on both pages)
  About us · Flavours ▾ · LOGO · Enquiry · Find us
  • Flavours drops down: Coffee, Fruit Based, Citrus, Milk Chocolate, Experimental and Classic,
    each with a round ice cream icon. Classic opens a second list: Chocolate, Dark Chocolate,
    Vanilla, Pista (also with icons). Each opens flavours.html#its-slug: you walk to that flavour
    and its details open (Classic types: flavours.html#classic--pista). The slugs match the
    data-id of each flavour in flavours.html.
  • Find us jumps to the footer (address, phone, map link).
  • Tablets and phones (≤ 1240 px): logo + menu button; the chocolate button sits in the
    capsule on the left, and in full inside the menu.

Home page flow
  1. Hero            – bright colour field with the gelato rose film (transparent video, seamless
                       loop); it fits itself to the free space on every screen.
  2. The promise     – a stack of real gelato photos (Vanilla, Pista, Fruit Based, Citrus)
                       that shuffles on its own, inside a turning ring of words, with the four promises.
  3. The process     – your new process film (10 s, 6 scenes, 477 frames), full screen; the scroll position plays it
                       (down = forwards, up = back), so the page never sticks.
                       Frames: assets/video-frames/  (process (desktop) + process_m (upright phones and tablets))
  4. Take home      – a sliding row of 8 pints (slides on its own, swipe/drag, ‹ › buttons).
                       One <li class="tcard"> per pint: colour, photo, name, note, price, and the
                       pop-up words (.tcard__desc, .tcard__notes). Clicking a pint opens its pop-up on the
                       same page (photo, words, price, quantity, Order this pint → enquiry, Previous / Next).
                       Below it, the tag line (words in <mark> get the melting highlight; tap it for
                       sprinkles) and the waffle "View all flavours" button (lifts on hover; sprinkles
                       and a squish on click). Script: assets/js/takehome.js
  5. Footer

Files
  index.html                  – the home page: ALL its words and pictures  ← edit here
  flavours.html               – the flavours page: ALL its words and pictures  ← edit here
  assets/js/nav.js            – the menu, Flavours dropdown and phone menu
  assets/js/main.js           – shared: smooth scroll, links, enquiry, loader, the loop
  assets/js/home.js           – home page modules
  assets/js/flavours.js       – flavours page: hero turntable, menu links → hall
  assets/js/flavours-hall.js  – the 3D flavour hall, details pop-up and cart (built file, works offline)
  assets/js/flavours-hall-data.js – the parlour's shapes, textures and ray-traced light (nothing to edit)
  assets/js/src/flavours-hall.src.js – readable source of the hall (how to rebuild is written at its top); hall-logo.js = its wall sign
  assets/img/flav/hall-parlour.jpg – still picture shown while the hall loads / if a device has no 3D
  assets/js/takehome.js       – Take home pints, tag line and scoop button
  assets/css/flavours.css     – flavours page styles (hero, serve, hall, pairs)
  assets/img/flav/            – the flavour photos (hall, pints, menu icons in icons/)
  assets/js/hero.js           – the hero cone video (plays it, places it, Safari transparency)
  assets/js/promise.js        – the promise section
  assets/js/process-zoom.js   – the process film (scroll-played) + zoom-in opening
  assets/js/ui.js             – header menu, back-to-top, parallax
  assets/js/enquiry.js        – the three-step enquiry
  assets/js/footer.js, sections.js, main.js – footer motion, reveals, smooth scroll
  assets/css/style.css        – shared styles; colours at the top (body[data-theme='ice'])
  assets/img/                 – only the pictures this site uses

Quick edits
  • Products, prices, flavours:  index.html / flavours.html
  • Phone / email / address:     index.html and flavours.html (footer, menu, enquiry)
  • Logo:                        assets/img/brand/hokkai-logo.png (header), hokkai-logo-light.png (footer)

Responsive: checked at 1920 / 1440 / 1366 / 1280 desktop, 1024 & 768–820 tablets (both ways), phones 390 / 360 and phones turned sideways.

Speed
  • The hero cone is a real <video> playing in the hero (no 3D drawing), and it
    sizes itself to the free space beside / above the text. It starts as soon as the page opens and pauses when off screen.
    Chrome / Edge / Firefox / Android play assets/video/hero-rose.webm (hero-rose-m.webm on phones):
    the video itself is see-through, and it works even when index.html is double-clicked.
    iPhone / iPad / Mac Safari play hero-rose.mp4 (hero-rose-m.mp4 on phones), which holds the
    picture on top and its cut-out below; hero.js joins them. In Safari this needs the site
    hosted or opened via Live Server — opened straight from the folder, the moving picture
    (assets/img/hero/hero-rose-anim.webp) plays instead.
    The loop's end was blended into its start, so the repeat never jumps or blinks.
    Speed and size: data-speed / data-size on <div class="hero__cone"> in index.html.
  • The process film: the scroll plays all 6 steps at one even speed (about 0.9 of a screen each;
    change .pz { height } in the "v22" block at the end of style.css to make it faster or slower), and the
    film glides to where you are rather than jumping.
  • The process film's frames start downloading only after the page has loaded and the
    browser is idle, decode off the main thread, and load coarse-to-fine.
  • Hidden / below-the-fold images load lazily; the flavours page builds its 3D hall once
    the page has loaded, and only draws it while it is on screen.
  • Logo: assets/img/brand/hokkai-logo.png (header) and hokkai-logo-light.png (footer).
