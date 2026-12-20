FROM rust:1-bookworm AS auditor
WORKDIR /build
COPY backend/website-auditor/ .
RUN cargo build --locked --release -j 2

FROM composer:2 AS composer
FROM php:8.4-apache-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends unzip tini ca-certificates \
 && docker-php-ext-install pcntl && a2enmod rewrite headers remoteip \
 && rm -rf /var/lib/apt/lists/*
ENV APP_ENV=production APP_DEBUG=false APP_URL=https://checklist.dots.to \
 LOG_CHANNEL=stderr DB_CONNECTION=sqlite DB_DATABASE=/tmp/checklist/db.sqlite \
 SESSION_DRIVER=array QUEUE_CONNECTION=database CACHE_STORE=database QUEUE_FAILED_DRIVER=null
WORKDIR /srv/checklist/backend/laravel
COPY --from=composer /usr/bin/composer /usr/local/bin/composer
COPY backend/laravel/ .
RUN mkdir -p bootstrap/cache storage/logs \
 && mkdir -p storage/framework/views storage/framework/cache storage/framework/sessions \
 && COMPOSER_ALLOW_SUPERUSER=1 composer install --no-dev --prefer-dist --no-interaction --optimize-autoloader \
 && chown -R www-data:www-data storage bootstrap/cache
COPY readiness/*.js /srv/checklist/readiness/
COPY index.html sync.js app.js styles.css inter.woff2 *-LICENSE.txt /srv/checklist/
COPY deploy/site.conf /etc/apache2/sites-available/000-default.conf
COPY deploy/start.sh /usr/local/bin/checklist-start
COPY --from=auditor /build/target/release/website-auditor /usr/local/bin/
ENTRYPOINT ["/usr/bin/tini","-g","--","bash","/usr/local/bin/checklist-start"]
