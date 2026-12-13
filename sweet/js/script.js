document.addEventListener('DOMContentLoaded', function () {

    /* Куда уходят заявки:
       1) в свою базу данных — api/submit.php (PHP + MySQL);
       2) на почту через FormSubmit — адрес берётся из атрибута action у самой формы.
       Если база недоступна, заявка всё равно уходит на почту. */
    var DB_ENDPOINT = 'api/submit.php';
    var CONTACT_PHONE = '+7 (938) 865-46-65';

    /* ---------- Уведомления ---------- */
    function showToast(message, type) {
        var toast = document.createElement('div');
        toast.className = 'toast toast--' + (type || 'success');
        toast.textContent = message;
        document.body.appendChild(toast);
        requestAnimationFrame(function () { toast.classList.add('toast--visible'); });
        setTimeout(function () {
            toast.classList.remove('toast--visible');
            setTimeout(function () { toast.remove(); }, 300);
        }, 3500);
    }

    /* ---------- Отправка заявок ---------- */
    function isSpam(form) {
        var traps = form.querySelectorAll('.hp-field');
        for (var i = 0; i < traps.length; i++) {
            if (traps[i].value) { return true; }
        }
        return false;
    }

    function saveToDb(type, data) {
        var body = { type: type };
        Object.keys(data).forEach(function (k) { body[k] = data[k]; });
        return fetch(DB_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify(body)
        }).then(function (r) {
            return r.json().catch(function () { return {}; }).then(function (res) {
                if (r.ok && res.ok) { return res; }
                var err = new Error(res.error || ('HTTP ' + r.status));
                /* 4xx с сообщением от сервера — данные не прошли проверку */
                err.rejected = r.status >= 400 && r.status < 500 && !!res.error;
                throw err;
            });
        });
    }

    function sendMail(form, fields) {
        var action = form.getAttribute('action') || '';
        if (action.indexOf('formsubmit.co/') === -1) { return Promise.resolve(); }

        var payload = {};
        form.querySelectorAll('input[type="hidden"][name^="_"]').forEach(function (el) {
            payload[el.name] = el.value;
        });
        Object.keys(fields).forEach(function (label) {
            if (fields[label] !== '' && fields[label] !== null && fields[label] !== undefined) {
                payload[label] = fields[label];
            }
        });

        return fetch(action.replace('formsubmit.co/', 'formsubmit.co/ajax/'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify(payload)
        }).then(function (r) {
            if (!r.ok) { throw new Error('HTTP ' + r.status); }
            return r.json();
        }).then(function (res) {
            if (res && (res.success === false || res.success === 'false')) {
                throw new Error(res.message || 'mail failed');
            }
        });
    }

    /* type — callback | review | order; data — в базу; mailFields — подписи полей для письма */
    function sendForm(form, type, data, mailFields) {
        if (isSpam(form)) { return Promise.resolve(); }
        return saveToDb(type, data).then(
            function () {
                /* заявка сохранена; письмо — дополнительное уведомление */
                return sendMail(form, mailFields).catch(function () {});
            },
            function (err) {
                if (err.rejected) { throw err; }        /* сервер отклонил данные — письмо не шлём */
                return sendMail(form, mailFields);       /* база недоступна — хотя бы письмо */
            }
        );
    }

    function lockButton(btn) {
        var label = btn.textContent;
        btn.textContent = 'Отправка...';
        btn.disabled = true;
        return function () { btn.textContent = label; btn.disabled = false; };
    }

    function failMessage(err, fallback) {
        return (err && err.rejected) ? err.message : fallback;
    }

    function todayLocal() {
        var d = new Date();
        var m = ('0' + (d.getMonth() + 1)).slice(-2);
        var day = ('0' + d.getDate()).slice(-2);
        return d.getFullYear() + '-' + m + '-' + day;
    }

    /* ---------- Шапка и кнопка «Наверх» ---------- */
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

    /* подсветка текущей страницы в меню */
    var currentPage = location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.header__nav a').forEach(function (link) {
        if (link.getAttribute('href') === currentPage) { link.classList.add('is-current'); }
    });

    /* ---------- Мобильное меню ---------- */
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

    /* ---------- Модальное окно «Обратный звонок» ---------- */
    var modal = document.getElementById('callbackModal');
    var closeModalBtn = document.getElementById('closeModal');

    function openModal() {
        setMenu(false);
        modal.classList.add('active');
        document.body.classList.add('modal-open');
        var first = modal.querySelector('input[name="name"]');
        if (first) { setTimeout(function () { first.focus(); }, 100); }
    }
    function closeModal() {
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

    /* ---------- Маска телефона ---------- */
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

    function isValidName(value) {
        return value.length >= 2 && /^[А-Яа-яЁёA-Za-z\s-]+$/.test(value);
    }

    document.querySelectorAll('input, select, textarea').forEach(function (el) {
        el.addEventListener('input', function () { el.classList.remove('is-invalid'); });
    });

    /* ---------- Форма обратного звонка ---------- */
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
                showToast('Проверьте имя (только буквы) и телефон (+7 XXX XXX-XX-XX)', 'error');
                return;
            }

            var unlock = lockButton(callbackForm.querySelector('button[type="submit"]'));
            var name = nameInput.value.trim();

            sendForm(callbackForm, 'callback', {
                name: name,
                phone: phoneInput.value.replace(/\D/g, '')
            }, {
                'Имя': name,
                'Телефон': phoneInput.value
            }).then(function () {
                showToast('Спасибо! Мы скоро перезвоним.', 'success');
                callbackForm.reset();
                closeModal();
            }).catch(function (err) {
                showToast(failMessage(err, 'Не удалось отправить. Позвоните нам: ' + CONTACT_PHONE), 'error');
            }).then(unlock);
        });
    }

    /* ---------- Форма отзыва ---------- */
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
            if (!agree.checked) { errors.push('согласие на обработку данных'); }

            if (errors.length) {
                showToast('Проверьте поля: ' + errors.join(', '), 'error');
                return;
            }

            var unlock = lockButton(reviewForm.querySelector('button[type="submit"]'));
            var stars = parseInt(rating.value, 10);

            sendForm(reviewForm, 'review', {
                name: name.value.trim(),
                rating: stars,
                text: text.value.trim()
            }, {
                'Имя': name.value.trim(),
                'Оценка': stars + ' из 5',
                'Отзыв': text.value.trim()
            }).then(function () {
                showToast('Спасибо за отзыв! Он появится на сайте после модерации.', 'success');
                reviewForm.reset();
            }).catch(function (err) {
                showToast(failMessage(err, 'Не удалось отправить отзыв. Попробуйте позже.'), 'error');
            }).then(unlock);
        });
    }

    /* ---------- Каталог: поиск и фильтр по разделам ---------- */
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

    /* ---------- Форма заказа: доставка или самовывоз ---------- */
    var orderForm = document.getElementById('orderForm');
    if (orderForm) {
        var typeRadios = orderForm.querySelectorAll('input[name="receive"]');
        var addressField = document.getElementById('addressField');
        var addressInput = orderForm.elements.address;
        var dateInput = orderForm.elements.date;
        /* у коллекции elements уже есть метод item(), поэтому поле берём через namedItem */
        var itemSelect = orderForm.elements.namedItem('item');

        dateInput.min = todayLocal();

        var updateReceive = function () {
            var delivery = orderForm.querySelector('input[name="receive"]:checked').value === 'delivery';
            addressField.hidden = !delivery;
            if (delivery) { addressInput.setAttribute('required', ''); }
            else { addressInput.removeAttribute('required'); addressInput.classList.remove('is-invalid'); }
        };
        typeRadios.forEach(function (r) { r.addEventListener('change', updateReceive); });
        updateReceive();

        /* выбор десерта из каталога: order.html?item=Чизкейк */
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
            if (email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) { email.classList.add('is-invalid'); errors.push('email'); }
            if (!itemSelect.value) { itemSelect.classList.add('is-invalid'); errors.push('десерт'); }
            if (!(parseInt(qty.value, 10) >= 1)) { qty.classList.add('is-invalid'); errors.push('количество'); }
            if (!dateInput.value || dateInput.value < todayLocal()) { dateInput.classList.add('is-invalid'); errors.push('дата'); }
            if (delivery && !addressInput.value.trim()) { addressInput.classList.add('is-invalid'); errors.push('адрес'); }
            if (!orderForm.elements.agree.checked) { errors.push('согласие на обработку данных'); }

            if (errors.length) {
                showToast('Проверьте поля: ' + errors.join(', '), 'error');
                return;
            }

            var unlock = lockButton(document.getElementById('orderSubmit'));
            var quantity = parseInt(qty.value, 10);
            var comment = orderForm.elements.comment.value.trim();

            sendForm(orderForm, 'order', {
                name: name.value.trim(),
                phone: phone.value.replace(/\D/g, ''),
                email: email.value.trim(),
                item: itemSelect.value,
                quantity: quantity,
                receive: delivery ? 'delivery' : 'pickup',
                date: dateInput.value,
                address: delivery ? addressInput.value.trim() : '',
                comment: comment
            }, {
                'Способ получения': delivery ? 'Доставка' : 'Самовывоз',
                'Имя': name.value.trim(),
                'Телефон': phone.value,
                'Email': email.value.trim(),
                'Десерт': itemSelect.value,
                'Количество': quantity,
                'Дата получения': dateInput.value,
                'Адрес доставки': delivery ? addressInput.value.trim() : '',
                'Комментарий': comment
            }).then(function () {
                showToast('Заказ принят! Менеджер свяжется с вами для подтверждения.', 'success');
                orderForm.reset();
                updateReceive();
            }).catch(function (err) {
                showToast(failMessage(err, 'Не удалось отправить заказ. Позвоните нам: ' + CONTACT_PHONE), 'error');
            }).then(unlock);
        });
    }
});
