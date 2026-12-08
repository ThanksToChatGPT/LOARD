FROM node:22-alpine AS frontend
WORKDIR /ui
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ .
RUN npm run build

FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends gosu && rm -rf /var/lib/apt/lists/*
RUN groupadd --system loard && useradd --system --gid loard --no-create-home loard
COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt gunicorn==23.0.0 whitenoise==6.12.0
COPY --chown=loard:loard backend/ .
COPY --chown=loard:loard --from=frontend /ui/dist /app/frontend-dist
COPY deployment/docker/railway-start.sh /usr/local/bin/railway-start
RUN install -d -o loard -g loard /app/media /app/staticfiles
RUN gosu loard python manage.py collectstatic --noinput
ENV DJANGO_SETTINGS_MODULE=config.railway_settings
ENV DJANGO_DEBUG=0
ENV DJANGO_MEDIA_ROOT=/app/media
EXPOSE 8000
CMD ["sh", "/usr/local/bin/railway-start"]
