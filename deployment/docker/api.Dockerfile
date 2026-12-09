FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
RUN groupadd --system loard && useradd --system --gid loard --no-create-home loard
COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt gunicorn==23.0.0
COPY --chown=loard:loard backend/ .
RUN install -d -o loard -g loard /app/media /app/staticfiles
USER loard
EXPOSE 8000
CMD ["sh", "-ec", "exec gunicorn config.wsgi:application --bind 0.0.0.0:${PORT:-8000} --workers 2 --access-logfile -"]
