#!/bin/bash
set -euo pipefail
export APP_KEY="base64:$(php -r 'echo base64_encode(random_bytes(32));')"
export WEBSITE_AUDITOR_TOKEN="$(php -r 'echo bin2hex(random_bytes(32));')"
install -d -m 700 -o www-data -g www-data /tmp/checklist /srv/checklist/backend/laravel/storage/app/public-scores
runuser -u www-data -- touch "$DB_DATABASE"
runuser -u www-data -- php artisan migrate --force
runuser -u www-data -- website-auditor &
runuser -u www-data -- php artisan queue:work --sleep=1 --timeout=60 &
if [ -n "${CHECKLIST_BROWSER_URL:-}" ]; then
    runuser -u www-data -- php artisan queue:work --queue=browser --sleep=1 --timeout=60 --tries=1 &
fi
runuser -u www-data -- php artisan schedule:work &
apache2-foreground &
wait -n
exit 1
