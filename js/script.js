document.addEventListener('DOMContentLoaded', function () {
 
    var SUPABASE_URL = 'https://jitiltvlidtmchvpefix.supabase.co'; 
    var SUPABASE_KEY = 'sb_publishable_FeaJ4UYhey_Zv8VJLGadWA_dZRs4KAh';
    var CONTACT_PHONE = '+7 (938) 865-46-65';

    function showToast(message, type) {
        var toast = document.createElement('div');
        toast.className = 'toast toast-' + (type || 'success');
        toast.textContent = message;
        document.body.appendChild(toast);
        requestAnimationFrame(function () { toast.classList.add('toast-visible'); });
        setTimeout(function () {
            toast.classList.remove('toast-visible');
            setTimeout(function () { toast.remove(); }, 300);
        }, 4000);
    }

    function isSpam(form) {
        var traps = form.querySelectorAll('.hp-field');
        for (var i = 0; i < traps.length; i++) {
            if (traps[i].value) { return true; }
        }
        return false;
    }

    function saveToDb(type, data) {
        var table = type === 'callback' ? 'callbacks' : (type === 'review' ? 'reviews' : 'orders');
        var row = {};
        
        if (type === 'callback') {
            row = { name: data.name, phone: data.phone };
        } else if (type === 'review') {
            row = { name: data.name, rating: data.rating, text: data.text };
        } else if (type === 'order') {
            row = {
                name: data.name, phone: data.phone, email: data.email || null,
                item: data.item, quantity: data.quantity,
                receive_type: data.receive, receive_date: data.date,
                address: data.address || null, comment: data.comment || null
            };
        }

        return fetch(SUPABASE_URL + '/rest/v1/' + table, {
            method: 'POST',
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': 'Bearer ' + SUPABASE_KEY,
                'Content-Type': 'application/json',
                'Prefer': 'return=minimal'
            },
            body: JSON.stringify(row)
        }).then(function (r) {
            if (!r.ok) {
                return r.text().then(function (t) {
                    var err = new Error('Ошибка базы: ' + t);
                    err.rejected = r.status >= 400 && r.status < 500;
                    throw err;
                });
            }
        });
    }

    function sendMailBackground(form, fields) {
        var action = form.getAttribute('action') || '';
        if (action.indexOf('formsubmit.co/') === -1) { return; }

        var payload = {};
        form.querySelectorAll('input[type="hidden"][name^="_"]').forEach(function (el) {
            payload[el.name] = el.value;
        });
        Object.keys(fields).forEach(function (label) {
            if (fields[label] !== '' && fields[label] !== null && fields[label] !== undefined) {
                payload[label] = fields[label];
            }
        });

        fetch(action.replace('formsubmit.co/', 'formsubmit.co/ajax/'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify(payload)
        }).catch(function (err) {
            console.warn('Фоновое письмо не ушло:', err);
        });
    }

    function submitData(form, type, data, mailFields) {
        if (isSpam(form)) { return Promise.resolve(); }
        return saveToDb(type, data).then(function () {
            sendMailBackground(form, mailFields);
            return true;
        });
    }

    function handleButton(btn) {
        var label = btn.textContent;
        btn.textContent = 'Отправка...';
        btn.disabled = true;
        return {
            unlock: function() { btn.textContent = label; btn.disabled = false; }
        };
    }

    function isValidName(value) {
        return value.length >= 2 && /^[А-Яа-яЁёA-Za-z\s-]+$/.test(value);
    }

    var header = document.querySelector('.header');
    var toTop = document.getElementById('toTop');
    var onScroll = function () {
        if (header) { header.classList.toggle('is-scrolled', window.scrollY > 10); }
        if (toTop) { toTop.classList.toggle('is-visible', window.scrollY > 500); }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    if (toTop) {
        toTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
    }

    var currentPage = location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.header__nav a').forEach(function (link) {
        if (link.getAttribute('href') === currentPage) { link.classList.add('is-current'); }
    });

    var mobileMenu = document.getElementById('mobileMenu');
    var burgerBtn = document.getElementById('burgerBtn');
    var closeMenuBtn = document.getElementById('closeMenuBtn');

    function setMenu(open, returnFocus) {
        if (!mobileMenu) { return; }
        mobileMenu.classList.toggle('active', open);
        document.body.classList.toggle('menu-open', open);
        if (burgerBtn) {
            burgerBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
            burgerBtn.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
        }
        if (open && closeMenuBtn) { closeMenuBtn.focus({ preventScroll: true }); }
        if (!open && returnFocus && burgerBtn) { burgerBtn.focus({ preventScroll: true }); }
    }

    if (mobileMenu && burgerBtn && closeMenuBtn) {
        burgerBtn.addEventListener('click', function () { setMenu(true); });
        closeMenuBtn.addEventListener('click', function () { setMenu(false, true); });
        mobileMenu.querySelectorAll('a').forEach(function (link) {
            link.addEventListener('click', function () { setMenu(false); });
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && mobileMenu.classList.contains('active')) { setMenu(false, true); }
        });
        window.addEventListener('resize', function () {
            if (window.innerWidth > 1024 && mobileMenu.classList.contains('active')) { setMenu(false); }
        });
    }

    var modal = document.getElementById('callbackModal');
    var closeModalBtn = document.getElementById('closeModal');

    function openModal() {
        setMenu(false);
        if (!modal) return;
        modal.classList.add('active');
        document.body.classList.add('modal-open');
        var first = modal.querySelector('input[name="name"]');
        if (first) { setTimeout(function () { first.focus(); }, 100); }
    }
    function closeModal() {
        if (!modal) return;
        modal.classList.remove('active');
        document.body.classList.remove('modal-open');
    }
    
    if (modal && closeModalBtn) {
        document.querySelectorAll('.open-modal-btn').forEach(function (btn) {
            btn.addEventListener('click', function (e) { e.preventDefault(); openModal(); });
        });
        closeModalBtn.addEventListener('click', closeModal);
        modal.addEventListener('click', function (e) { if (e.target === modal) { closeModal(); } });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && modal.classList.contains('active')) { closeModal(); }
        });
    }

    document.querySelectorAll('input[type="tel"]').forEach(function (input) {
        input.addEventListener('input', function () {
            var digits = this.value.replace(/\D/g, '');
            if (!digits) { this.value = ''; return; }
            if (digits.charAt(0) === '8') { digits = '7' + digits.slice(1); }
            if (digits.charAt(0) !== '7') { digits = '7' + digits; }
            digits = digits.slice(0, 11);
            var out = '+7';
            if (digits.length > 1) { out += ' (' + digits.slice(1, 4); }
            if (digits.length >= 4) { out += ') ' + digits.slice(4, 7); }
            if (digits.length >= 7) { out += '-' + digits.slice(7, 9); }
            if (digits.length >= 9) { out += '-' + digits.slice(9, 11); }
            this.value = out;
        });
    });

    document.querySelectorAll('input, select, textarea').forEach(function (el) {
        el.addEventListener('input', function () { el.classList.remove('is-invalid'); });
    });

    var callbackForm = document.getElementById('callbackForm');
    if (callbackForm) {
        callbackForm.addEventListener('submit', function (e) {
            e.preventDefault();
            var nameInput = callbackForm.elements.name;
            var phoneInput = callbackForm.elements.phone;
            var ok = true;

            if (!isValidName(nameInput.value.trim())) { nameInput.classList.add('is-invalid'); ok = false; }
            if (phoneInput.value.replace(/\D/g, '').length < 11) { phoneInput.classList.add('is-invalid'); ok = false; }
            
            if (!ok) {
                showToast('Проверьте имя и телефон', 'error');
                return;
            }

            var btnManager = handleButton(callbackForm.querySelector('button[type="submit"]'));
            var name = nameInput.value.trim();

            submitData(callbackForm, 'callback', {
                name: name, phone: phoneInput.value.replace(/\D/g, '')
            }, {
                'Имя': name, 'Телефон': phoneInput.value
            }).then(function () {
                showToast('Спасибо! Мы скоро перезвоним.', 'success');
                callbackForm.reset();
                closeModal();
            }).catch(function (err) {
                showToast('Ошибка: ' + (err.rejected ? err.message : 'Проверьте интернет'), 'error');
            }).then(function () {
                btnManager.unlock();
            });
        });
    }

    function starsFor(rating) {
        var n = Math.max(1, Math.min(5, parseInt(rating, 10) || 5));
        return new Array(n + 1).join('\u2605') + new Array(6 - n).join('\u2606');
    }

    function buildReviewCard(review) {
        var card = document.createElement('article');
        card.className = 'review-card';
        card.innerHTML = '<p class="review-card__rating" aria-label="Оценка ' + review.rating + ' из 5">' + starsFor(review.rating) + '</p>' +
                         '<blockquote class="review-card__text">' + review.text + '</blockquote>' +
                         '<p class="review-card__author"><strong>' + review.name + '</strong> Клиент сайта</p>';
        return card;
    }

    (function loadReviews() {
        var grid = document.querySelector('.reviews__grid');
        if (!grid) { return; }
        fetch(SUPABASE_URL + '/rest/v1/reviews?is_approved=eq.true&order=created_at.desc&limit=20', {
            headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY }
        }).then(function (r) { return r.json(); })
          .then(function (rows) {
                if (!Array.isArray(rows)) { return; }
                rows.forEach(function (rv) {
                    grid.insertBefore(buildReviewCard(rv), grid.firstChild);
                });
          }).catch(function (e) { });
    })();

    var reviewForm = document.getElementById('reviewForm');
    if (reviewForm) {
        reviewForm.addEventListener('submit', function (e) {
            e.preventDefault();
            reviewForm.querySelectorAll('.is-invalid').forEach(function (el) { el.classList.remove('is-invalid'); });

            var name = reviewForm.elements.review_name;
            var rating = reviewForm.elements.review_rating;
            var text = reviewForm.elements.review_text;
            var agree = reviewForm.elements.review_agree;
            var errors = [];

            if (!isValidName(name.value.trim())) { name.classList.add('is-invalid'); errors.push('имя'); }
            if (text.value.trim().length < 10) { text.classList.add('is-invalid'); errors.push('отзыв (не короче 10 символов)'); }
            if (!agree.checked) { errors.push('согласие'); }

            if (errors.length) {
                showToast('Проверьте поля: ' + errors.join(', '), 'error');
                return;
            }

            var btnManager = handleButton(reviewForm.querySelector('button[type="submit"]'));
            var stars = parseInt(rating.value, 10);

            submitData(reviewForm, 'review', {
                name: name.value.trim(), rating: stars, text: text.value.trim()
            }, {
                'Имя': name.value.trim(), 'Оценка': stars + ' из 5', 'Отзыв': text.value.trim()
            }).then(function () {
                showToast('Спасибо! Отзыв отправлен.', 'success');
                var grid = document.querySelector('.reviews__grid');
                if (grid) {
                    grid.insertBefore(buildReviewCard({
                        name: name.value.trim(), rating: stars, text: text.value.trim()
                    }), grid.firstChild);
                }
                reviewForm.reset();
            }).catch(function (err) {
                showToast('Ошибка: ' + (err.rejected ? err.message : 'Проверьте интернет'), 'error');
            }).then(function () {
                btnManager.unlock();
            });
        });
    }

    var filter = document.getElementById('menuFilter');
    if (filter) {
        var cards = document.querySelectorAll('#catalogGrid .promo-card');
        var search = document.getElementById('menuSearch');
        var chips = filter.querySelectorAll('.menu-filter__chip');
        var empty = filter.querySelector('.menu-filter__empty');
        var activeCategory = 'all';

        var applyFilter = function () {
            var query = search.value.trim().toLowerCase();
            var visible = 0;
            cards.forEach(function (card) {
                var matchCat = activeCategory === 'all' || card.dataset.category === activeCategory;
                var matchText = !query || card.textContent.toLowerCase().indexOf(query) !== -1;
                var show = matchCat && matchText;
                card.classList.toggle('is-filtered-out', !show);
                if (show) { visible++; }
            });
            empty.hidden = visible !== 0;
        };

        chips.forEach(function (chip) {
            chip.addEventListener('click', function () {
                chips.forEach(function (c) { c.classList.remove('is-active'); });
                chip.classList.add('is-active');
                activeCategory = chip.dataset.category;
                applyFilter();
            });
        });
        search.addEventListener('input', applyFilter);
    }

    var orderForm = document.getElementById('orderForm');
    if (orderForm) {
        var typeRadios = orderForm.querySelectorAll('input[name="receive"]');
        var addressField = document.getElementById('addressField');
        var addressInput = orderForm.elements.address;
        var dateInput = orderForm.elements.date;
        var itemSelect = orderForm.elements.namedItem('item');

        var today = new Date();
        var m = ('0' + (today.getMonth() + 1)).slice(-2);
        var d = ('0' + today.getDate()).slice(-2);
        dateInput.min = today.getFullYear() + '-' + m + '-' + d;

        var updateReceive = function () {
            var delivery = orderForm.querySelector('input[name="receive"]:checked').value === 'delivery';
            addressField.hidden = !delivery;
            if (delivery) { addressInput.setAttribute('required', ''); }
            else { addressInput.removeAttribute('required'); addressInput.classList.remove('is-invalid'); }
        };
        typeRadios.forEach(function (r) { r.addEventListener('change', updateReceive); });
        updateReceive();

        var preset = new URLSearchParams(location.search).get('item');
        if (preset) {
            Array.prototype.forEach.call(itemSelect.options, function (opt) {
                if (opt.value === preset) { itemSelect.value = preset; }
            });
        }

        orderForm.addEventListener('submit', function (e) {
            e.preventDefault();
            orderForm.querySelectorAll('.is-invalid').forEach(function (el) { el.classList.remove('is-invalid'); });

            var errors = [];
            var name = orderForm.elements.name;
            var phone = orderForm.elements.phone;
            var email = orderForm.elements.email;
            var qty = orderForm.elements.quantity;
            var delivery = orderForm.querySelector('input[name="receive"]:checked').value === 'delivery';

            if (!isValidName(name.value.trim())) { name.classList.add('is-invalid'); errors.push('имя'); }
            if (phone.value.replace(/\D/g, '').length < 11) { phone.classList.add('is-invalid'); errors.push('телефон'); }
            if (!itemSelect.value) { itemSelect.classList.add('is-invalid'); errors.push('десерт'); }
            if (!dateInput.value) { dateInput.classList.add('is-invalid'); errors.push('дата'); }
            if (delivery && !addressInput.value.trim()) { addressInput.classList.add('is-invalid'); errors.push('адрес'); }
            if (!orderForm.elements.agree.checked) { errors.push('согласие'); }

            if (errors.length) {
                showToast('Проверьте поля: ' + errors.join(', '), 'error');
                return;
            }

            var btnManager = handleButton(document.getElementById('orderSubmit'));
            var quantity = parseInt(qty.value, 10);
            var comment = orderForm.elements.comment.value.trim();

            submitData(orderForm, 'order', {
                name: name.value.trim(), phone: phone.value.replace(/\D/g, ''),
                email: email.value.trim(), item: itemSelect.value, quantity: quantity,
                receive: delivery ? 'delivery' : 'pickup', date: dateInput.value,
                address: delivery ? addressInput.value.trim() : '', comment: comment
            }, {
                'Способ получения': delivery ? 'Доставка' : 'Самовывоз',
                'Имя': name.value.trim(), 'Телефон': phone.value,
                'Десерт': itemSelect.value, 'Количество': quantity,
                'Дата получения': dateInput.value,
                'Адрес доставки': delivery ? addressInput.value.trim() : ''
            }).then(function () {
                showToast('Заказ принят! Мы свяжемся с вами.', 'success');
                orderForm.reset();
                updateReceive();
            }).catch(function (err) {
                showToast('Ошибка: ' + (err.rejected ? err.message : 'Проверьте интернет'), 'error');
            }).then(function () {
                btnManager.unlock();
            });
        });
    }
});