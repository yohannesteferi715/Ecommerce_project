# Use official Python image
FROM python:3.12.3-slim

# Prevent Python from writing pyc files and buffering output
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# Set working directory inside container
WORKDIR /app

# Copy requirements first for caching
COPY requirements.txt .

# Install Python dependencies (prefer IPv4 DNS resolution and avoid transient PyPI timeouts)
RUN echo "precedence ::ffff:0:0/96  100" >> /etc/gai.conf \
    && python -m pip --default-timeout=120 install --no-cache-dir -r requirements.txt

# Copy the rest of the project code
COPY . .

# Collect static assets into STATIC_ROOT for WhiteNoise (no live DB required)
RUN DJANGO_DEBUG=True \
    DATABASE_URL="postgres://build:build@localhost:5432/build" \
    python manage.py collectstatic --noinput

# Default port (Render injects PORT dynamically at runtime)
ENV PORT=8000
EXPOSE 8000

# Run migrations safely when enabled, then start Gunicorn on Render's assigned PORT
CMD ["sh", "-c", "if [ \"${RUN_MIGRATIONS_ON_STARTUP:-true}\" = \"true\" ]; then python manage.py migrate --noinput; fi && exec gunicorn config.wsgi:application --bind 0.0.0.0:${PORT:-8000} --worker-class gthread --workers ${WEB_CONCURRENCY:-1} --threads ${GUNICORN_THREADS:-4} --timeout 120 --access-logfile - --error-logfile -"]