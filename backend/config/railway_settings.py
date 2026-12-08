"""Separate deployment settings for the academic Railway demo."""
import os
from django.core.exceptions import ImproperlyConfigured

from .settings import *  # noqa: F403

if DEBUG or not os.environ.get("DATABASE_URL"):  # noqa: F405
    raise ImproperlyConfigured("La demo pública exige DJANGO_DEBUG=0 y DATABASE_URL.")
FRONTEND_DIST = Path(os.environ.get("LOARD_FRONTEND_DIST", str(BASE_DIR / "frontend-dist")))  # noqa: F405
WHITENOISE_ROOT = str(FRONTEND_DIST)
MIDDLEWARE = [MIDDLEWARE[0], "whitenoise.middleware.WhiteNoiseMiddleware", *MIDDLEWARE[1:]]  # noqa: F405
ROOT_URLCONF = "config.railway_urls"
