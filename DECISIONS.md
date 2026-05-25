# Breathe ESG - Architectural & Design Decisions

This document details the engineering decisions, source data assumptions, intentionally omitted complexities, and key product management alignment questions addressed while building the Breathe ESG prototype.

---

## 1. Architectural Choices

- **Decoupled Monolith Backend**: We chose Django + Django REST Framework. This provides a robust ORM, built-in migration management, transaction safety, and a mature ecosystem for relational database setups.
- **Service Layer Pattern**: Rather than cluttering Django Views or DRF Serializers with carbon math and parsing logic, we implemented a dedicated service layer (`ingestion/services/`):
  - `parser.py` (deals with CSV read/write, row transactions, and header parsing)
  - `normalizer.py` (deals with unit scales and coordinate math)
  - `emissions.py` (holds factors and anomaly policies)
- **Synchronous Ingestion for Prototype**: To keep the platform runnable locally without introducing external message brokers (like RabbitMQ or Redis) and background worker systems (like Celery), file parsing is executed synchronously inside the API request. For files under 10,000 rows, this returns results in < 2 seconds, which is highly performant and eliminates substantial system complexity.
- **Lightweight Row-Level Tenancy**: Schema-based multi-tenancy was rejected in favor of row-level multi-tenancy (`organization` foreign keys). This keeps local setup extremely simple, is fully compatible with SQLite, and matches the requirements for rapid prototype deployment on Railway/Render.
- **Vite React SPA**: We bootstrapped the frontend using Vite. Vite is fast, compiles TypeScript cleanly, and produces optimized, minified bundles for Vercel deployment.

---

## 2. Ingestion & Source Assumptions

- **German Column Mapping**: We assume SAP flat-files will use a standard set of columns (such as `Menge`, `Werk`, `Buchungsdatum`). If these headers are found, the system translates them to English equivalents (`quantity`, `plant_code`, `date`).
- **Haversine Distance Mapping**: For travel logs, Navan/Concur exports often miss mileage fields but include airport IATA codes (e.g. JFK, LHR). We include a static coordinates database of 12 major international hubs. If the departure and destination airports are in this database, we compute the Great Circle distance.
- **Static Emission Factors**: We use standard, internationally recognized GHG Protocol emission factor approximations:
  - Diesel: `2.68 kg CO2e / Liter`
  - Petrol: `2.31 kg CO2e / Liter`
  - Electricity: `0.385 kg CO2e / kWh`
  - Flight short-haul (<500km): `0.25 kg CO2e / km`
  - Flight medium-haul (500-3000km): `0.18 kg CO2e / km`
  - Flight long-haul (>3000km): `0.15 kg CO2e / km`
  - Rail travel: `0.041 kg CO2e / km`
  - Taxi travel: `0.185 kg CO2e / km`
  - Hotel room-night: `15.0 kg CO2e / night`

---

## 3. Ignored Complexities (for Staged Backlog)

- **Market-Based Scope 2 Reporting**: Currently, we apply a single location-based grid emission factor (`0.385`). In production, Scope 2 requires supporting *market-based* calculations (retrieving supplier-specific utility emission factors or purchasing RECs).
- **Celery Task Queues for Ingest**: Large enterprise CSV uploads (>50,000 rows) would time out synchronous HTTP requests. A production app must offload parsing to Celery tasks and notify analysts via WebSockets upon completion.
- **Travel Expense Currency Conversions**: Travel logs often report currency amounts rather than distance. We ignored complex multi-currency exchange rate mapping and focused on distance-based transportation audits.
- **Dynamic Factor Tables**: All emission factors are hardcoded constants in Python. A real-world app must support dynamic, date-versioned emission factor databases mapping to DEFRA, EPA, and IEA publication years.

---

## 4. PM & Design Alignments

- **Q: What happens if a CSV row is completely malformed or missing required date fields?**
  - *Alignment*: Instead of failing the entire batch upload, we save the malformed row in the `RawRecord` table with `status="failed"` and capture the error message. The rest of the valid rows are processed and saved in `NormalizedEmissionRecord`. The analyst can see how many rows succeeded vs failed, and inspect individual failures.
- **Q: What happens to the anomaly flag if a record is modified by an analyst?**
  - *Alignment*: If an analyst corrects a spike or provides a valid override quantity, the anomaly flag remains (for audit history), but the record's review status resets to `pending` with the justification logged, allowing a second analyst or admin to approve the change.
- **Q: How are non-aligned monthly utility bills handled in the dashboard?**
  - *Alignment*: Utility bills (e.g., Nov 15 - Dec 15) are stored with their start and end dates. On the dashboard, aggregates are calculated based on the start date of the activity. In a production version, we would implement daily fractional splitting to partition utility bills into exact calendar months.
