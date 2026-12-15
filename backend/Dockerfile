FROM php:8.2-cli AS build

RUN apt-get update \
    && apt-get install -y --no-install-recommends unzip \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /app

COPY composer.json composer.lock ./
COPY . .
RUN touch .env \
    && composer install --no-interaction --prefer-dist --no-progress --optimize-autoloader

FROM php:8.2-cli

WORKDIR /app

COPY --from=build /app /app

ENV DB_CONNECTION=sqlite
ENV DB_DATABASE=/app/database/database.sqlite

EXPOSE 8000

CMD ["sh", "-c", "mkdir -p \"$(dirname \"$DB_DATABASE\")\" && touch \"$DB_DATABASE\" && php artisan migrate --force --no-interaction && exec php artisan serve --no-reload --host=0.0.0.0 --port=8000"]
