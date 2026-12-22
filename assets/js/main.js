/**
 * Axiom Study Circle — Shared Interactive Behaviors
 * Vanilla JS: mobile nav, sticky header elevation, accessible FAQ accordions,
 * FAQ & formula sheet search/filter/print, and mobile-first inquiry form
 * (logs silently to Google Sheet via Apps Script + offers one-tap WhatsApp follow-up).
 */
(function () {
  'use strict';

  // Configure your deployed Google Apps Script Web App URL here once ready.
  // Instructions are in apps-script/leads-handler.gs.
  // The same Web App URL powers BOTH:
  //   - POST: silent Google Sheet lead logging
  //   - GET : live Google Business Profile rating & review count (cached 6 hrs)
  // Lead capture uses SHEET_ENDPOINT (verified live).
  // Set RATING_ENDPOINT = SHEET_ENDPOINT only after adding PLACES_API_KEY + PLACE_ID in Apps Script.
  var SHEET_ENDPOINT = window.AXIOM_SHEET_ENDPOINT || 'https://script.google.com/macros/s/AKfycbwNd4wGo2VevycrNKQmYHbDvKNieSF9RUrB5FTsXqMLSPxP9LsiLLbLpOr-Zqt-scGflw/exec';
  var RATING_ENDPOINT = window.AXIOM_RATING_ENDPOINT || '';
  var WHATSAPP_NUMBER = '918708036489';

  // 1. Sticky header scroll shadow
  var header = document.querySelector('.site-header');
  if (header) {
    var onScroll = function () {
      header.classList.toggle('is-scrolled', window.scrollY > 12);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // 2. Mobile navigation drawer
  var menuBtn = document.getElementById('mobile-menu-button');
  var mobileMenu = document.getElementById('mobile-menu');
  var menuIconOpen = document.getElementById('menu-icon-open');
  var menuIconClose = document.getElementById('menu-icon-close');

  function setMenuOpen(isOpen) {
    if (!menuBtn || !mobileMenu) return;
    mobileMenu.classList.toggle('hidden', !isOpen);
    menuBtn.setAttribute('aria-expanded', String(isOpen));
    if (menuIconOpen) menuIconOpen.classList.toggle('hidden', isOpen);
    if (menuIconClose) menuIconClose.classList.toggle('hidden', !isOpen);
  }

  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener('click', function () {
      setMenuOpen(menuBtn.getAttribute('aria-expanded') !== 'true');
    });

    mobileMenu.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        setMenuOpen(false);
      });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false);
        menuBtn.focus();
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth >= 1024) setMenuOpen(false);
    });
  }

  // 3. Accessible FAQ Accordions
  document.querySelectorAll('[data-accordion-group]').forEach(function (group) {
    var singleOpen = group.getAttribute('data-accordion-single') !== 'false';
    var items = group.querySelectorAll('.accordion-item');

    items.forEach(function (item) {
      var trigger = item.querySelector('.accordion-trigger');
      if (!trigger) return;

      trigger.addEventListener('click', function () {
        var isOpen = item.getAttribute('data-open') === 'true';

        if (singleOpen && !isOpen) {
          items.forEach(function (other) {
            if (other !== item) {
              other.setAttribute('data-open', 'false');
              var otherBtn = other.querySelector('.accordion-trigger');
              if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
            }
          });
        }

        item.setAttribute('data-open', String(!isOpen));
        trigger.setAttribute('aria-expanded', String(!isOpen));
      });
    });
  });

  // 4. Mobile-First Lead Inquiry Form (Google Sheet + one-tap WhatsApp follow-up)
  document.querySelectorAll('form[data-inquiry-form]').forEach(function (form) {
    var submitBtn = form.querySelector('button[type="submit"]');
    var defaultBtnText = submitBtn ? submitBtn.textContent : 'Request Free Demo & Callback';
    var statusBox = form.querySelector('[data-form-status]');
    var errorBox = form.querySelector('[data-form-error]');
    var waLink = form.querySelector('[data-form-wa-link]');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (errorBox) errorBox.classList.add('hidden');

      var studentName = (form.querySelector('[name="student_name"]') || {}).value || '';
      var studentClass = (form.querySelector('[name="student_class"]') || {}).value || '';
      var subject = (form.querySelector('[name="subject"]') || {}).value || '';
      var phone = (form.querySelector('[name="phone"]') || {}).value || '';
      var callbackTime = (form.querySelector('[name="callback_time"]') || {}).value || '';
      var source = form.getAttribute('data-source') || window.location.pathname;

      studentName = studentName.trim();
      phone = phone.replace(/[^\d+]/g, '').trim();

      if (!studentName || phone.replace(/\D/g, '').length < 10) {
        if (errorBox) {
          errorBox.textContent = 'Please enter the student name and a valid 10-digit phone or WhatsApp number.';
          errorBox.classList.remove('hidden');
        }
        return;
      }

      var waText =
        'Hi, I would like to book a free 20-min Diagnostic & Demo Session.\n' +
        'Student: ' + studentName + '\n' +
        'Class: ' + studentClass + '\n' +
        'Subject: ' + subject + '\n' +
        'Phone: ' + phone + '\n' +
        'Preferred callback: ' + callbackTime;

      var waHref = 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(waText);
      if (waLink) waLink.setAttribute('href', waHref);

      var payload = new URLSearchParams({
        timestamp: new Date().toISOString(),
        student_name: studentName,
        student_class: studentClass,
        subject: subject,
        phone: phone,
        callback_time: callbackTime,
        source: source
      });

      var finish = function (savedToSheet) {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = defaultBtnText;
        }
        if (statusBox) {
          var noteEl = statusBox.querySelector('[data-status-note]');
          if (noteEl) {
            noteEl.textContent = savedToSheet
              ? 'Your inquiry has been saved. You can also send it directly on WhatsApp for an immediate reply.'
              : 'Thanks! Tap below to send your details directly on WhatsApp for the fastest response.';
          }
          statusBox.classList.remove('hidden');
          statusBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        form.reset();
      };

      if (SHEET_ENDPOINT && SHEET_ENDPOINT.indexOf('https://script.google.com') === 0) {
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Saving...';
        }
        fetch(SHEET_ENDPOINT, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: payload.toString()
        })
          .then(function () {
            finish(true);
          })
          .catch(function () {
            finish(false);
          });
      } else {
        finish(false);
      }
    });
  });

  // 5. FAQ Category Filter & Search (used on /faqs/)
  var faqFilterBtns = document.querySelectorAll('[data-faq-filter]');
  var faqSearch = document.getElementById('faq-search');
  var faqItems = document.querySelectorAll('.faq-filterable-item');
  var faqEmpty = document.getElementById('faq-empty-state');
  var faqCount = document.getElementById('faq-count');
  var activeCategory = 'all';

  function applyFaqFilters() {
    if (!faqItems.length) return;
    var query = faqSearch ? faqSearch.value.trim().toLowerCase() : '';
    var visible = 0;

    faqItems.forEach(function (item) {
      var cat = item.getAttribute('data-category') || '';
      var text = item.textContent.toLowerCase();
      var show = (activeCategory === 'all' || cat === activeCategory) && (!query || text.indexOf(query) !== -1);
      item.classList.toggle('hidden', !show);
      if (show) visible += 1;
    });

    if (faqEmpty) faqEmpty.classList.toggle('hidden', visible > 0);
    if (faqCount) {
      faqCount.textContent = visible + (visible === 1 ? ' question shown' : ' questions shown');
    }
  }

  if (faqFilterBtns.length) {
    faqFilterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeCategory = btn.getAttribute('data-faq-filter') || 'all';
        faqFilterBtns.forEach(function (b) {
          var isActive = b === btn;
          b.setAttribute('aria-pressed', String(isActive));
          b.classList.toggle('bg-slate-900', isActive);
          b.classList.toggle('text-white', isActive);
          b.classList.toggle('border-slate-900', isActive);
          b.classList.toggle('bg-white', !isActive);
          b.classList.toggle('text-slate-700', !isActive);
          b.classList.toggle('border-slate-200', !isActive);
        });
        applyFaqFilters();
      });
    });
  }

  if (faqSearch) faqSearch.addEventListener('input', applyFaqFilters);

  // 6. Formula Sheet Search, Unit Filter & Print
  var formulaSearch = document.getElementById('formula-search');
  var formulaUnitBtns = document.querySelectorAll('[data-unit-filter]');
  var formulaChapters = document.querySelectorAll('.formula-chapter');
  var formulaEmpty = document.getElementById('formula-empty-state');
  var formulaCount = document.getElementById('formula-count');
  var activeUnit = 'all';

  function applyFormulaFilters() {
    if (!formulaChapters.length) return;
    var query = formulaSearch ? formulaSearch.value.trim().toLowerCase() : '';
    var visible = 0;

    formulaChapters.forEach(function (card) {
      var unit = card.getAttribute('data-unit') || '';
      var keywords = (card.getAttribute('data-keywords') || '').toLowerCase();
      var text = card.textContent.toLowerCase();
      var show = (activeUnit === 'all' || unit === activeUnit) && (!query || text.indexOf(query) !== -1 || keywords.indexOf(query) !== -1);
      card.classList.toggle('hidden', !show);
      if (show) visible += 1;
    });

    if (formulaEmpty) formulaEmpty.classList.toggle('hidden', visible > 0);
    if (formulaCount) {
      formulaCount.textContent = visible + ' of ' + formulaChapters.length + ' chapters';
    }
  }

  if (formulaUnitBtns.length) {
    formulaUnitBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeUnit = btn.getAttribute('data-unit-filter') || 'all';
        formulaUnitBtns.forEach(function (b) {
          var isActive = b === btn;
          b.setAttribute('aria-pressed', String(isActive));
          b.classList.toggle('bg-blue-700', isActive);
          b.classList.toggle('text-white', isActive);
          b.classList.toggle('border-blue-700', isActive);
          b.classList.toggle('bg-white', !isActive);
          b.classList.toggle('text-slate-700', !isActive);
          b.classList.toggle('border-slate-200', !isActive);
        });
        applyFormulaFilters();
      });
    });
  }

  if (formulaSearch) formulaSearch.addEventListener('input', applyFormulaFilters);

  var printBtn = document.getElementById('print-formula-sheet');
  if (printBtn) {
    printBtn.addEventListener('click', function () {
      var prevUnit = activeUnit;
      var prevQuery = formulaSearch ? formulaSearch.value : '';
      activeUnit = 'all';
      if (formulaSearch) formulaSearch.value = '';
      applyFormulaFilters();
      window.print();
      activeUnit = prevUnit;
      if (formulaSearch) formulaSearch.value = prevQuery;
      applyFormulaFilters();
    });
  }

  // 7. Reset filter buttons
  document.querySelectorAll('[data-reset-faq]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (faqSearch) faqSearch.value = '';
      var allBtn = document.querySelector('[data-faq-filter="all"]');
      if (allBtn) allBtn.click();
    });
  });

  document.querySelectorAll('[data-reset-formula]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (formulaSearch) formulaSearch.value = '';
      var allBtn = document.querySelector('[data-unit-filter="all"]');
      if (allBtn) allBtn.click();
    });
  });

  // 8. Live Google Business Profile Rating Hydrator
  // Renders real live rating + count alongside every [data-google-rating-link]
  // ONLY when RATING_ENDPOINT responds with genuine Google data.
  // Falls back cleanly to the default "Review Us on Google" link if not configured/offline.
  var ratingLinks = document.querySelectorAll('[data-google-rating-link]');
  if (ratingLinks.length && RATING_ENDPOINT && RATING_ENDPOINT.indexOf('https://') === 0) {
    var applyRating = function (rating, count) {
      if (typeof rating !== 'number' || !count) return;
      var formatted = rating.toFixed(1);
      var label = count === 1 ? '1 review' : count + ' reviews';
      ratingLinks.forEach(function (el) {
        var scoreEl = el.querySelector('[data-rating-score]');
        var textEl = el.querySelector('[data-rating-label]');
        if (scoreEl) {
          scoreEl.textContent = formatted + ' (' + label + ')';
          scoreEl.classList.remove('hidden');
        }
        if (textEl) {
          textEl.textContent = el.getAttribute('data-rating-cta') || 'on Google · Review Us';
        }
      });
    };

    try {
      var cachedRaw = sessionStorage.getItem('axiom_gbp_rating_v1');
      if (cachedRaw) {
        var cachedObj = JSON.parse(cachedRaw);
        if (cachedObj && cachedObj.ok && cachedObj.rating && cachedObj.count) {
          applyRating(Number(cachedObj.rating), Number(cachedObj.count));
        }
      }
    } catch (e) {}

    fetch(RATING_ENDPOINT, { method: 'GET' })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.ok && data.rating && data.count) {
          applyRating(Number(data.rating), Number(data.count));
          try { sessionStorage.setItem('axiom_gbp_rating_v1', JSON.stringify(data)); } catch (e) {}
        }
      })
      .catch(function () {});
  }

  // 9. Dynamic copyright year
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });
})();
