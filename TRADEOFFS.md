# Breathe ESG - Trade-Offs & Staged Features

This document explains four key enterprise features that were intentionally omitted or simplified in this prototype, and the engineering rationale for these choices.

---

## 1. Omission of Background Task Workers (Celery + Redis)

*   **What was built**: A synchronous parsing loop in the API View that reads, translates, normalizes, and saves CSV files within the HTTP request transaction.
*   **What was omitted**: Background job queueing using Celery, Redis, and a dedicated worker pool.
*   **Engineering Trade-Off**:
    *   *Pros*: Eliminates two microservice dependencies (Redis, Celery workers), making the prototype instantly runnable out of the box with a single command (`python manage.py runserver`). No queue configurations, serialization issues, or broker connections to debug.
    *   *Cons*: Large file uploads (>10MB or >100,000 rows) will cause HTTP gateways (like Gunicorn or Nginx) to timeout. For a production environment, this must be offloaded to an asynchronous pipeline.

## 2. Hardcoded Conversion & Location-Based Grid Factors

*   **What was built**: Unit conversions and carbon grid emission factors are hardcoded in python helper modules (`normalizer.py` and `emissions.py`).
*   **What was omitted**: Dynamic database tables allowing administrators to upload new emission factors (e.g. EPA eGRID regional sub-factors, UK DEFRA annual updates) or customized unit multipliers.
*   **Engineering Trade-Off**:
    *   *Pros*: Significantly reduces database complexity and avoids multiple JOIN queries during the ingestion pipeline, keeping record parsing fast.
    *   *Cons*: Adding a new fuel type or changing the grid multiplier requires a code change and deployment, rather than a simple database override.

## 3. Standardized Database Storage Units (No On-The-Fly Conversions)

*   **What was built**: During ingestion, all quantities are immediately converted to a fixed internal standard unit: Volume to **Liters (L)**, Energy to **kWh**, and Distance to **Kilometers (km)**.
*   **What was omitted**: Storing quantities in their original units and dynamically converting them in views or on the frontend depending on user display preference.
*   **Engineering Trade-Off**:
    *   *Pros*: Standardizing units at ingestion ensures that downstream reporting engines can sum or average emissions metrics directly without running complex, slow SQL conversion functions during queries.
    *   *Cons*: The database loses the original raw unit scale for the normalized record (though it is fully preserved in the linked immutable `RawRecord` payload).

## 4. Sandboxed Geocoding (Static Airport Coordinates)

*   **What was built**: A static lookup table in Python containing the coordinates of 12 major international airports to support Haversine distance calculations.
*   **What was omitted**: Third-party integrations with flight trackers, distance engines (like Google Maps API), or complete IATA database mirrors.
*   **Engineering Trade-Off**:
    *   *Pros*: Makes the prototype completely self-contained. It requires no API keys, has zero network latency, and is immune to external API rate limits or deprecations.
    *   *Cons*: Uploading corporate travel data containing departure/destination codes outside of the 12 hubs will fail to derive the distance, prompting a structural row failure or forcing manual analyst distance inputs.
