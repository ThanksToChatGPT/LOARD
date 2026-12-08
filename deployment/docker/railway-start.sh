#!/bin/sh
set -eu

mkdir -p "$DJANGO_MEDIA_ROOT"
chown loard:loard "$DJANGO_MEDIA_ROOT"
gosu loard test -w "$DJANGO_MEDIA_ROOT"

if [ "${LOARD_ALLOW_DEMO_SEED:-0}" = "1" ]; then
    gosu loard python manage.py seed_demo --skip-admin
fi
unset LOARD_ALLOW_DEMO_SEED LOARD_DEMO_PASSWORD

exec gosu loard gunicorn config.wsgi:application \
    --bind "0.0.0.0:${PORT:-8000}" --workers 2 --access-logfile -
