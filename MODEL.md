# Breathe ESG - Data Model Documentation

This document explains the database schema, relational entities, normalization strategy, audit trailing mechanism, and multi-tenancy isolation design implemented for Breathe ESG.

---

## 1. Schema & Relationships

The platform uses a relational PostgreSQL/SQLite schema. The database is organized around **Organizations** as the primary tenant container to guarantee complete data isolation between corporate clients.

```mermaid
erDiagram
    Organization ||--o{ User : contains
    Organization ||--o{ DataSource : owns
    Organization ||--o{ UploadBatch : owns
    Organization ||--o{ NormalizedEmissionRecord : owns
    Organization ||--o{ AuditLog : tracks
    
    DataSource ||--o{ UploadBatch : uploaded_to
    UploadBatch ||--o{ RawRecord : contains
    RawRecord ||--o| NormalizedEmissionRecord : normalizes_to
    UploadBatch ||--o{ NormalizedEmissionRecord : references
    NormalizedEmissionRecord ||--o{ AuditLog : edits
    User ||--o{ UploadBatch : uploads
    User ||--o{ AuditLog : performs
```

### Entity Fields

#### 1. `Organization`
The tenant boundary. All transactional records must belong to an organization.
- `id` (UUID, PK) - Global unique identifier.
- `name` (VARCHAR) - Name of the corporation.
- `created_at` (DATETIME) - Creation timestamp.

#### 2. `User`
Extends Django's `AbstractUser`. Includes custom role fields and links users to organizations.
- `id` (UUID, PK)
- `organization` (FK to `Organization`, null=True) - Link to owner tenant.
- `role` (VARCHAR: `analyst` or `admin`) - Authorizes access scopes. Admin role is required to Lock records.

#### 3. `DataSource`
Configured ingestion streams.
- `id` (UUID, PK)
- `organization` (FK to `Organization`)
- `name` (VARCHAR, e.g. "Utility Electricity Portal")
- `source_type` (VARCHAR: `sap_fuel`, `utility_electricity`, `corporate_travel`)

#### 4. `UploadBatch`
Tracks files imported into the system.
- `id` (UUID, PK)
- `organization` (FK to `Organization`)
- `data_source` (FK to `DataSource`)
- `filename` (VARCHAR)
- `uploaded_by` (FK to `User`)
- `uploaded_at` (DATETIME)
- `status` (VARCHAR: `pending`, `processed`, `failed`)
- `error_summary` (TEXT, null) - Ingestion diagnostic comments.

#### 5. `RawRecord`
Captures original immutable flat row content for full source-of-truth traceability.
- `id` (UUID, PK)
- `upload_batch` (FK to `UploadBatch`)
- `row_number` (INTEGER)
- `raw_payload` (JSONB) - Exact key-value mapping of CSV columns (retains original German headers, unit labels, blank fields).
- `validation_errors` (JSONB) - List of parsing failure messages.
- `status` (VARCHAR: `pending`, `validated`, `failed`)

#### 6. `NormalizedEmissionRecord`
The parsed, cleaned, normalized data row mapped to carbon Scopes.
- `id` (UUID, PK)
- `organization` (FK to `Organization`)
- `raw_record` (OneToOne to `RawRecord`) - Guarantees 1:1 trace to source row.
- `upload_batch` (FK to `UploadBatch`)
- `scope` (VARCHAR: `scope_1`, `scope_2`, `scope_3`)
- `category` (VARCHAR) - Combustion, Purchased Electricity, Business Travel.
- `facility_or_plant` (VARCHAR) - Plant Werk code, Meter ID, or Travel Employee ID.
- `activity_start_date` (DATE)
- `activity_end_date` (DATE)
- `original_quantity` (DECIMAL) - Stored raw value.
- `original_unit` (VARCHAR) - Stored raw unit.
- `normalized_quantity` (DECIMAL) - Converted value.
- `normalized_unit` (VARCHAR) - Liters (L), kWh, or Kilometers (km).
- `co2e_emissions_kg` (DECIMAL) - Mapped carbon equivalent footprint.
- `review_status` (VARCHAR: `pending`, `approved`, `rejected`, `locked`)
- `has_anomaly` (BOOLEAN) - True if anomaly filters flag the record.
- `anomaly_details` (JSONB) - Explanations for flagged conditions.

#### 7. `AuditLog`
Audit overrides trail logs.
- `id` (UUID, PK)
- `organization` (FK to `Organization`)
- `normalized_record` (FK to `NormalizedEmissionRecord`)
- `field_changed` (VARCHAR, e.g. "normalized_quantity")
- `old_value` (TEXT)
- `new_value` (TEXT)
- `changed_by` (FK to `User`)
- `changed_at` (DATETIME)
- `reason` (TEXT) - Explanations for regulatory reviews.

---

## 2. Ingestion & Normalization Strategy

1. **Isolation of Parsers**: The ingestion uses a unified parser that routes processing rules based on the `source_type` of the data feed:
   - **SAP Fuel & Procurement**: Translates German column headers, parses European date patterns (`DD.MM.YYYY`), converts gallons to Liters, and calculates Scope 1 emissions (stationary combustion of Diesel, Petrol, or Natural Gas).
   - **Utility Electricity**: Parses energy values, standardizes billing ranges, converts MWh to kWh, and calculates Scope 2 (grid electricity emissions).
   - **Corporate Travel**: Derives flight ranges from departure/destination airport codes (Haversine calculations) if distance is missing, converts miles to km, and calculates Scope 3 (business transport).
2. **Standard Internal Base Units**:
   - Liquid fuels are standardized to **Liters (L)**.
   - Electricity consumption is standardized to **kWh**.
   - Transportation/distances are standardized to **Kilometers (km)**.
   This simplifies carbon math and downstream charting reports because the database stores uniform units.

---

## 3. Multi-Tenancy Design

Multi-tenancy is enforced using a **Shared-Database, Shared-Schema (Row-Level Isolation)** architecture. 

- All tables except `RawRecord` (which is isolated by its parent `UploadBatch`) contain a foreign key to `Organization`.
- Every Django REST Framework viewset enforces tenant checks by overriding `get_queryset` and applying an organization filter:
  ```python
  def get_queryset(self):
      return self.queryset.filter(organization=self.request.user.organization)
  ```
- Unauthenticated requests are blocked, and users cannot query, edit, or modify any database models associated with a different organization.

---

## 4. Audit & Overrides Strategy

- **Immutability of Source**: The `RawRecord` is immutable. It preserves exactly what was uploaded, showing the raw string imports.
- **Overrides**: Analysts can override the `normalized_quantity` field to adjust errors in billing or logging. Saving edits forces the backend to:
  1. Recalculate `co2e_emissions_kg` using the active emission factors.
  2. Create an `AuditLog` entry documenting the `old_value`, `new_value`, logged user, and the modification `reason` (reason parameter is strictly mandatory in the API payload).
  3. Reset the review status to `pending` to ensure it is re-verified.
- **Review Pipeline**:
  - Uploaded records are set to `pending`.
  - Analysts review and mark them as `approved` or `rejected`.
  - Administrators (admins) lock approved records, moving them to an archived `locked` state. Locked records are frozen and cannot be updated.
