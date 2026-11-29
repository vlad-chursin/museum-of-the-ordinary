# Вход через Google — настройка

Статус 22 ноября 2026: Google OAuth подключён и проверен в браузере. Проект Google Cloud Museum of the Ordinary (third-pad-515506-m9), OAuth Web client Museum local web. Владелец ввёл Client Secret непосредственно в Supabase и включил Google-провайдер. Добавлен один согласованный тестовый аккаунт; режим External / Testing, публичная доступность для всех пользователей не заявляется. Пройдены выбор Google-аккаунта и согласие владельцем, возврат в архив, создание тестовой истории, перезагрузка и повторное чтение. Email/password сохранён.

## Что делает владелец

1. Войти в [Google Cloud](https://console.cloud.google.com/auth/overview). Если это первый вход — самостоятельно выбрать страну, прочитать/принять условия, если согласен, и пройти требуемую Google двухэтапную проверку. Для этой интеграции не требуется подключать платные вычислительные ресурсы; не оформлять ненужные покупки или пробный биллинг.
2. Выбрать или создать проект Museum of the Ordinary. Открыть Google Auth Platform. В Branding указать название приложения «Музей обычного» и свою контактную почту.
3. В Audience выбрать External, для учебной проверки оставить Testing и добавить свой Google email в Test users. Такой режим не означает публичную готовность для всех пользователей.
4. В Data Access оставить только openid, userinfo.email и userinfo.profile. Доступ к Gmail, Drive или календарю не нужен.
5. В Clients создать OAuth client ID типа Web application. Имя, например Museum local. Для Authorized JavaScript origins использовать http://localhost:5173 (не путать с URL возврата).
6. В Authorized redirect URIs указать **https://lyxfczwrpfdfzuglsivp.supabase.co/auth/v1/callback**. Это callback облачного Supabase; адрес 127.0.0.1:54321 из примеров относится к локальному Supabase и здесь не подходит.
7. Client ID и Client Secret ввести непосредственно в [Supabase → Authentication → Sign In / Providers → Google](https://supabase.com/dashboard/project/lyxfczwrpfdfzuglsivp/auth/providers). Включить Google и сохранить. Создание учётных данных и включение способа входа агент выполняет только после подтверждения конкретного действия либо владелец делает это сам. Client Secret не отправлять в чат, исходники или .env клиента. Skip nonce check и Allow users without email не включать.
8. В Supabase URL Configuration задать публичный Site URL с подпапкой проекта и добавить его в Redirect URLs. Для локального запуска добавить http://127.0.0.1:5173/. В Authorized JavaScript origins добавить https://vlad-chursin.github.io без подпапки.
9. Выйти из приложения, открыть http://127.0.0.1:5173/, нажать «Войти через Google», выбрать тестовый Google-аккаунт и проверить возврат. Пароли и согласие на доступ владелец вводит/подтверждает сам. Затем проверить перезагрузку, личную запись и выход.

## Как работает код

AuthPanel сначала читает публичную доступность Google-провайдера. Пока он выключен, форма остаётся на месте и предлагает email/password. При доступном провайдере Supabase SDK начинает signInWithOAuth, provider google, flow PKCE. redirectTo строится из текущего origin и базового пути Vite, включая подпапку проекта на GitHub Pages. Запрос не включает дополнительные Google API scopes или offline access.

В sessionStorage временно сохраняется только имя целевого экрана (archive/form/exhibitions) и время, не URL, пароль или токен. По возвращении SDK обменивает code на сессию; приложение открывает нужный сценарий. Маркер одноразовый, действует 30 минут. Ссылка должна завершаться в том же браузере/вкладке. Отказ в согласии и ошибка возврата показывают безопасное сообщение без вывода сырых ответов провайдера.

Имя берётся из display_name/full_name/name/email. Если Google email относится к другому аккаунту, прежний архив не переносится автоматически. Не обещать, что разные аккаунты объединятся.

Настройка внешнего провайдера хранится в Supabase, не в архиве исходников. Для самостоятельного развёртывания получатель настраивает свой Google OAuth и Supabase. В .env.example только пустые Project URL и Publishable key; Google Client Secret туда не добавляется.

Основа: [официальная документация Supabase Google Auth](https://supabase.com/docs/guides/auth/social-login/auth-google).


## Подтверждённый результат

Вход вернул приложение в личный архив Google-пользователя; после обновления страницы восстановились сессия и тестовая история. Перед входом проверен выход из прежнего email-аккаунта. Архив Google оказался отдельным, без записей email-аккаунта; прежние записи не переносились и не удалялись. В Google-архиве оставлена явно подписанная тестовая история. Client Secret в файлах и ZIP отсутствует.
