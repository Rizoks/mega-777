(function (root) {
    const translations = {
        uk: {
            '+100$ БЕСПЛАТНО': '+100$ БЕЗКОШТОВНО',
            'PROFILE_SUMMARY': '{username} · рівень {level} · баланс {balance}',
            'AUTH_RESEND_ACCEPTED': 'Якщо Supabase прийняв запит, новий лист має надійти. Перевір пошту й папку «Спам»; доставка залежить від лімітів Supabase.',
            'AUTH_RESENDING': 'Запитую повторний лист підтвердження…',
            'AUTH_LOADING': 'Завантаження…',
            'PROMO_BUTTON': 'Промокод', 'PROMO_TITLE': 'Промокод', 'PROMO_CLOSE': 'Закрити промокод',
            'PROMO_INPUT_LABEL': 'Введи промокод', 'PROMO_ACTIVATE': 'Активувати',
            'PROMO_EMPTY': 'Введи промокод.', 'PROMO_GUEST': 'Увійди в акаунт, щоб активувати промокод.',
            'PROMO_WAIT': 'Зачекай, акаунт ще завантажується.', 'PROMO_PENDING': 'Перевіряю промокод…',
            'PROMO_SUCCESS': 'Промокод активовано: +500 000$.', 'PROMO_INVALID': 'Недійсний промокод.',
            'PROMO_ALREADY_USED': 'Цей промокод уже використано в цьому акаунті.',
            'PROMO_RETRY_SAME': 'Попередній запит не підтверджено. Введи той самий код, щоб безпечно повторити запит.',
            'PROMO_OTHER_ACTION_PENDING': 'Спочатку заверши або повтори попередню дію в акаунті.',
            'PROMO_ACCOUNT_CHANGED': 'Акаунт змінився. Промокод не застосовано; перевір акаунт і спробуй знову.',
            'Не вдалося завантажити профіль.': 'Не вдалося завантажити профіль.',
            'Мова інтерфейсу': 'Мова інтерфейсу'
        },
        en: {
            'Акаунт': 'Account', '1 РЯД': '1 ROW', '3 РЯДИ': '3 ROWS',
            'Рестарт: скинути баланс до 1000 доларів': 'Restart: reset balance to $1,000',
            'Скинути баланс до 1000$': 'Reset balance to $1,000', 'БАЛАНС': 'BALANCE',
            'Натисніть, щоб змінити ставку': 'Click to change your bet', 'СТАВКА · ЗМІНИТИ': 'BET · CHANGE',
            'ВИГРАШ': 'WIN', '+100$ БЕСПЛАТНО': '+$100 FREE', 'mega Крутка': 'mega Spin',
            'КРУТКА': 'SPIN', 'БЕЗПЛАТНО': 'FREE', 'ЗАВАНТАЖЕННЯ': 'LOADING',
            'Акаунт гравця': 'Player account', 'Закрити вікно акаунта': 'Close account window',
            'Грайте як гість або увійдіть, щоб зберігати прогрес.': 'Play as a guest or sign in to save your progress.',
            'Створити акаунт': 'Create an account', 'Нікнейм': 'Username', 'Електронна пошта': 'Email address',
            'Пароль': 'Password', 'Зареєструватися': 'Sign up', 'Уже маєте акаунт?': 'Already have an account?',
            'Увійти': 'Sign in', 'Повторно надіслати лист підтвердження': 'Resend confirmation email',
            'Вийти з акаунта': 'Sign out', 'Повторити завантаження профілю': 'Retry loading profile',
            'Повторити останню дію': 'Retry last action', 'ОБЕРІТЬ СТАВКУ': 'CHOOSE YOUR BET',
            'Українська': 'Українська', 'English': 'English', 'Русский': 'Русский', 'Мова інтерфейсу': 'Interface language',
            'Монета Bitcoin': 'Bitcoin coin', 'Пляшка вина': 'Wine bottle', 'Знак долара $': 'Dollar sign $', '777 із короною': '777 with a crown',
            'Вкажи нікнейм (до 32 символів).': 'Enter a username (up to 32 characters).',
            'Перевір адресу електронної пошти.': 'Check the email address.', 'Вкажи пароль.': 'Enter a password.',
            'Не вдалося увійти. Перевір пошту й пароль.': 'Sign-in failed. Check your email and password.',
            'Ця електронна пошта вже зареєстрована. Спробуй увійти.': 'This email is already registered. Try signing in.',
            'Підтверди електронну пошту за посиланням у листі.': 'Confirm your email using the link in the message.',
            'Пароль закороткий. Вкажи довший пароль.': 'Password is too short. Choose a longer password.',
            'Немає зв’язку із сервером. Перевір інтернет і спробуй ще раз.': 'Cannot reach the server. Check your connection and try again.',
            'Профіль ще не з’явився. Перевір налаштування профілю й спробуй завантажити його ще раз.': 'Your profile is not available yet. Check its setup and try loading it again.',
            'Запит уже обробляється з іншими даними. Почни цю дію ще раз.': 'This request was already processed with different data. Start the action again.',
            'Недостатньо коштів для цієї ставки.': 'Not enough balance for this bet.',
            'Обрана ставка або режим гри недоступні. Онови сторінку й спробуй ще раз.': 'That bet or game mode is unavailable. Refresh and try again.',
            'Бонус доступний, коли баланс нижчий за 100$.': 'The bonus is available when your balance is below $100.',
            'Баланс досяг межі збереження. Звернися до підтримки гри.': 'The balance reached the storage limit. Contact game support.',
            'Сталася помилка. Спробуй ще раз пізніше.': 'Something went wrong. Please try again later.',
            'Сервіс акаунтів недоступний. Гостьова гра працює, спробуй пізніше.': 'Account service is unavailable. Guest play still works; try again later.',
            'Сервіс акаунтів не завантажився. Поки граєш як гість.': 'The account service did not load. You can play as a guest for now.',
            'Сервіс акаунтів недоступний. Прогрес гостя зберігається окремо.': 'Account service is unavailable. Guest progress is saved separately.',
            'Акаунт змінився. Незавершений попередній запит не буде повторено.': 'The account changed. The previous unfinished request will not be retried.',
            'Акаунт змінився або ще завантажується. Попередню дію не повторено.': 'The account changed or is still loading. The previous action was not retried.',
            'Не вдалося завантажити профіль.': 'Could not load the profile.', 'Повторити': 'Retry',
            'Відновлюю сесію…': 'Restoring session…', 'Завантажую профіль…': 'Loading profile…',
            'Прогрес зберігається в акаунті.': 'Progress is saved to your account.',
            'Створюю акаунт…': 'Creating account…', 'Перевір пошту й підтверди адресу, щоб завершити реєстрацію.': 'Check your email and confirm your address to finish signing up.',
            'Акаунт створено. Завантажую профіль…': 'Account created. Loading profile…',
            'Входжу…': 'Signing in…', 'Виходжу з акаунта…': 'Signing out…',
            'Баланс скинуто до 1000$.': 'Balance reset to $1,000.', 'Бонус +100$ зараховано.': '$100 bonus added.',
            'Скинути баланс до 1000$ і почати заново?': 'Reset your balance to $1,000 and start over?',
            'PROFILE_SUMMARY': '{username} · level {level} · balance {balance}',
            'AUTH_RESEND_ACCEPTED': 'If Supabase accepted the request, a new message should arrive. Check your inbox and spam folder; delivery depends on Supabase email limits.',
            'AUTH_RESENDING': 'Requesting another confirmation email…',
            'AUTH_LOADING': 'Loading…',
            'PROMO_BUTTON': 'Promo code', 'PROMO_TITLE': 'Promo code', 'PROMO_CLOSE': 'Close promo code dialog',
            'PROMO_INPUT_LABEL': 'Enter promo code', 'PROMO_ACTIVATE': 'Activate',
            'PROMO_EMPTY': 'Enter a promo code.', 'PROMO_GUEST': 'Sign in to redeem a promo code.',
            'PROMO_WAIT': 'Please wait while your account loads.', 'PROMO_PENDING': 'Checking promo code…',
            'PROMO_SUCCESS': 'Promo code redeemed: +$500,000.', 'PROMO_INVALID': 'Invalid promo code.',
            'PROMO_ALREADY_USED': 'This promo code has already been used on this account.',
            'PROMO_RETRY_SAME': 'The previous request is unconfirmed. Enter the same code to safely retry it.',
            'PROMO_OTHER_ACTION_PENDING': 'Finish or retry the pending account action first.',
            'PROMO_ACCOUNT_CHANGED': 'The account changed. The promo was not applied; check the account and try again.'
        },
        ru: {
            'Акаунт': 'Аккаунт', '1 РЯД': '1 РЯД', '3 РЯДИ': '3 РЯДА',
            'Рестарт: скинути баланс до 1000 доларів': 'Рестарт: сбросить баланс до 1000 долларов',
            'Скинути баланс до 1000$': 'Сбросить баланс до 1000$', 'БАЛАНС': 'БАЛАНС',
            'Натисніть, щоб змінити ставку': 'Нажмите, чтобы изменить ставку', 'СТАВКА · ЗМІНИТИ': 'СТАВКА · ИЗМЕНИТЬ',
            'ВИГРАШ': 'ВЫИГРЫШ', '+100$ БЕСПЛАТНО': '+100$ БЕСПЛАТНО', 'mega Крутка': 'mega Крутка',
            'КРУТКА': 'КРУТКА', 'БЕЗПЛАТНО': 'БЕСПЛАТНО', 'ЗАВАНТАЖЕННЯ': 'ЗАГРУЗКА',
            'Акаунт гравця': 'Аккаунт игрока', 'Закрити вікно акаунта': 'Закрыть окно аккаунта',
            'Грайте як гість або увійдіть, щоб зберігати прогрес.': 'Играйте как гость или войдите, чтобы сохранять прогресс.',
            'Створити акаунт': 'Создать аккаунт', 'Нікнейм': 'Никнейм', 'Електронна пошта': 'Электронная почта',
            'Пароль': 'Пароль', 'Зареєструватися': 'Зарегистрироваться', 'Уже маєте акаунт?': 'Уже есть аккаунт?',
            'Увійти': 'Войти', 'Повторно надіслати лист підтвердження': 'Отправить письмо подтверждения повторно',
            'Вийти з акаунта': 'Выйти из аккаунта', 'Повторити завантаження профілю': 'Повторить загрузку профиля',
            'Повторити останню дію': 'Повторить последнее действие', 'ОБЕРІТЬ СТАВКУ': 'ВЫБЕРИТЕ СТАВКУ',
            'Українська': 'Українська', 'English': 'English', 'Русский': 'Русский', 'Мова інтерфейсу': 'Язык интерфейса',
            'Монета Bitcoin': 'Монета Bitcoin', 'Пляшка вина': 'Бутылка вина', 'Знак долара $': 'Знак доллара $', '777 із короною': '777 с короной',
            'Вкажи нікнейм (до 32 символів).': 'Укажи никнейм (до 32 символов).',
            'Перевір адресу електронної пошти.': 'Проверь адрес электронной почты.', 'Вкажи пароль.': 'Укажи пароль.',
            'Не вдалося увійти. Перевір пошту й пароль.': 'Не удалось войти. Проверь почту и пароль.',
            'Ця електронна пошта вже зареєстрована. Спробуй увійти.': 'Эта почта уже зарегистрирована. Попробуй войти.',
            'Підтверди електронну пошту за посиланням у листі.': 'Подтверди электронную почту по ссылке в письме.',
            'Пароль закороткий. Вкажи довший пароль.': 'Пароль слишком короткий. Укажи более длинный пароль.',
            'Немає зв’язку із сервером. Перевір інтернет і спробуй ще раз.': 'Нет связи с сервером. Проверь интернет и попробуй снова.',
            'Профіль ще не з’явився. Перевір налаштування профілю й спробуй завантажити його ще раз.': 'Профиль пока недоступен. Проверь его настройку и попробуй загрузить ещё раз.',
            'Запит уже обробляється з іншими даними. Почни цю дію ще раз.': 'Запрос уже обработан с другими данными. Начни это действие заново.',
            'Недостатньо коштів для цієї ставки.': 'Недостаточно средств для этой ставки.',
            'Обрана ставка або режим гри недоступні. Онови сторінку й спробуй ще раз.': 'Эта ставка или режим игры недоступны. Обнови страницу и попробуй снова.',
            'Бонус доступний, коли баланс нижчий за 100$.': 'Бонус доступен, когда баланс меньше 100$.',
            'Баланс досяг межі збереження. Звернися до підтримки гри.': 'Баланс достиг предела хранения. Обратись в поддержку игры.',
            'Сталася помилка. Спробуй ще раз пізніше.': 'Произошла ошибка. Попробуй позже.',
            'Сервіс акаунтів недоступний. Гостьова гра працює, спробуй пізніше.': 'Сервис аккаунтов недоступен. Гостевой режим работает, попробуй позже.',
            'Сервіс акаунтів не завантажився. Поки граєш як гість.': 'Сервис аккаунтов не загрузился. Пока можно играть как гость.',
            'Сервіс акаунтів недоступний. Прогрес гостя зберігається окремо.': 'Сервис аккаунтов недоступен. Прогресс гостя сохраняется отдельно.',
            'Акаунт змінився. Незавершений попередній запит не буде повторено.': 'Аккаунт изменился. Предыдущий незавершённый запрос не будет повторён.',
            'Акаунт змінився або ще завантажується. Попередню дію не повторено.': 'Аккаунт изменился или ещё загружается. Предыдущее действие не повторено.',
            'Не вдалося завантажити профіль.': 'Не удалось загрузить профиль.', 'Повторити': 'Повторить',
            'Відновлюю сесію…': 'Восстанавливаю сессию…', 'Завантажую профіль…': 'Загружаю профиль…',
            'Прогрес зберігається в акаунті.': 'Прогресс сохраняется в аккаунте.',
            'Створюю акаунт…': 'Создаю аккаунт…', 'Перевір пошту й підтверди адресу, щоб завершити реєстрацію.': 'Проверь почту и подтверди адрес, чтобы завершить регистрацию.',
            'Акаунт створено. Завантажую профіль…': 'Аккаунт создан. Загружаю профиль…',
            'Входжу…': 'Вхожу…', 'Виходжу з акаунта…': 'Выхожу из аккаунта…',
            'Баланс скинуто до 1000$.': 'Баланс сброшен до 1000$.', 'Бонус +100$ зараховано.': 'Бонус +100$ начислен.',
            'Скинути баланс до 1000$ і почати заново?': 'Сбросить баланс до 1000$ и начать заново?',
            'PROFILE_SUMMARY': '{username} · уровень {level} · баланс {balance}',
            'AUTH_RESEND_ACCEPTED': 'Если Supabase принял запрос, новое письмо должно прийти. Проверь входящие и папку «Спам»; доставка зависит от лимитов Supabase.',
            'AUTH_RESENDING': 'Запрашиваю повторное письмо подтверждения…',
            'AUTH_LOADING': 'Загрузка…',
            'PROMO_BUTTON': 'Промокод', 'PROMO_TITLE': 'Промокод', 'PROMO_CLOSE': 'Закрыть промокод',
            'PROMO_INPUT_LABEL': 'Введи промокод', 'PROMO_ACTIVATE': 'Активировать',
            'PROMO_EMPTY': 'Введи промокод.', 'PROMO_GUEST': 'Войди в аккаунт, чтобы активировать промокод.',
            'PROMO_WAIT': 'Подожди, аккаунт ещё загружается.', 'PROMO_PENDING': 'Проверяю промокод…',
            'PROMO_SUCCESS': 'Промокод активирован: +500 000$.', 'PROMO_INVALID': 'Недействительный промокод.',
            'PROMO_ALREADY_USED': 'Этот промокод уже использован в этом аккаунте.',
            'PROMO_RETRY_SAME': 'Предыдущий запрос не подтверждён. Введи тот же код, чтобы безопасно повторить запрос.',
            'PROMO_OTHER_ACTION_PENDING': 'Сначала заверши или повтори предыдущее действие в аккаунте.',
            'PROMO_ACCOUNT_CHANGED': 'Аккаунт изменился. Промокод не применён; проверь аккаунт и попробуй снова.'
        }
    };

    let language = 'uk';
    try {
        const saved = root.localStorage?.getItem('megaKrutka777_language_v1');
        if (saved === 'en' || saved === 'ru' || saved === 'uk') language = saved;
    } catch (_) {}

    function t(key, params = {}) {
        const translated = translations[language]?.[key] || key;
        return translated.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? `{${name}}`));
    }

    function applyLanguage() {
        document.documentElement.lang = language;
        document.querySelectorAll('[data-i18n]').forEach(element => {
            element.textContent = t(element.dataset.i18n);
        });
        document.querySelectorAll('[data-i18n-title]').forEach(element => {
            element.title = t(element.dataset.i18nTitle);
        });
        document.querySelectorAll('[data-i18n-aria-label]').forEach(element => {
            element.setAttribute('aria-label', t(element.dataset.i18nAriaLabel));
        });
        const picker = document.getElementById('language-picker');
        if (picker) picker.value = language;
    }

    function setLanguage(nextLanguage) {
        if (!['uk', 'en', 'ru'].includes(nextLanguage)) return;
        language = nextLanguage;
        try { root.localStorage?.setItem('megaKrutka777_language_v1', language); } catch (_) {}
        applyLanguage();
        document.dispatchEvent(new CustomEvent('mega-krutka-language-change', { detail: { language } }));
    }

    document.addEventListener('DOMContentLoaded', applyLanguage);
    document.addEventListener('change', event => {
        if (event.target?.id === 'language-picker') setLanguage(event.target.value);
    });
    root.MegaKrutkaI18n = Object.freeze({ t, setLanguage, getLanguage: () => language, applyLanguage });
})(window);
