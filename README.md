# CarbonFlow - ESG Ingestion & Audit Platform

CarbonFlow is a production-quality enterprise sustainability prototype designed to ingest, normalize, and audit emissions/activity logs from multiple source systems: SAP fuel procurement logs, Utility electricity feeds, and Corporate travel logs.

The application features full **multi-tenancy** data isolation, **source-of-truth traceability** (retaining original raw CSV columns), **anomaly detection** rules (e.g. flagging negative values or >3x historical spikes), and a complete **audit trail** tracking overrides with mandatory analyst reasons.

---

## 1. Architecture Overview

-   **Backend**: Django + Django REST Framework (DRF) + SQLite (local) / PostgreSQL (production).
    -   *Services Layer*: Logic is isolated into `ingestion/services/`:
        -   `parser.py`: CSV ingestion, German header mappings, and batch status handlers.
        -   `normalizer.py`: Math formulas for unit conversions (gallons, MWh, miles) and Haversine geocoding.
        -   `emissions.py`: GHG Protocol factors and anomaly scoring policies.
-   **Frontend**: React + TypeScript + Vite + Tailwind CSS.
    -   *Auth Context*: Handles JWT token storage, zero-dependency token decoding, and global Axios injection.
    -   *Analyst Dashboard*: Clean, premium slate/green HSL interfaces detailing carbon footprints, structural failures, review workflows (Approve / Reject / Lock), and audit history grids.

---

## 2. Local Setup Instructions

### Prerequisites
-   Python 3.10+ (Anaconda Python works perfectly)
-   Node.js v18+ and NPM

### Step 1: Backend Setup
1. Open a terminal and navigate to the `backend` folder:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   C:\Users\Samarth\anaconda3\python.exe -m pip install -r requirements.txt
   ```
3. Run database migrations:
   ```bash
   C:\Users\Samarth\anaconda3\python.exe manage.py migrate
   ```
4. Seed the database with tenants, roles, and messy activity logs:
   ```bash
   C:\Users\Samarth\anaconda3\python.exe manage.py seed_esg
   ```
5. Start the local API server:
   ```bash
   C:\Users\Samarth\anaconda3\python.exe manage.py runserver
   ```
   *The backend will boot up at `http://localhost:8000`.*

### Step 2: Frontend Setup
1. Open a new terminal session and navigate to the `frontend` folder.
2. Install package dependencies:
   ```bash
   npm install
   ```
3. Start the Vite hot-reloading development server:
   ```bash
   npm run dev
   ```
   *The frontend will boot up at `http://localhost:5173` (or check console output for active port).*

---

## 3. Seed Credentials (Quick Access)

The seeding script generates two tenants (Global Industries Corp and EcoTech Ventures Ltd) with the following credentials (password is `testpass123` for all):

| Tenant | Username | System Role | Capabilities |
| :--- | :--- | :--- | :--- |
| **Global Industries Corp** | `analyst_global` | ESG Analyst | Ingest files, adjust records, Approve, Reject. |
| **Global Industries Corp** | `admin_global` | Administrator | Fully edit records and permanently **Lock** files. |
| **EcoTech Ventures Ltd** | `analyst_ecotech` | ESG Analyst | Isolated tenant (cannot view Global's records). |
| **EcoTech Ventures Ltd** | `admin_ecotech` | Administrator | Isolated tenant (cannot view Global's records). |

*Quick login buttons are available on the Login screen for instant one-click testing.*

---

## 4. Deployment Instructions

### Backend (Railway / Render)
1. Commit the `backend` folder to a GitHub repository.
2. Create a new service on Railway or Render connected to your repository.
3. Configure the following **Environment Variables**:
   - `SECRET_KEY`: A unique random string.
   - `DEBUG`: `False` (for production safety).
   - `DATABASE_URL`: A PostgreSQL connection string (Railway will provision this automatically if you attach a Postgres Database service).
   - `ALLOWED_HOSTS`: Your Render/Railway domain name, or `*`.
4. Gunicorn and DB settings in `settings.py` are pre-configured to read these variables out of the box. The deployment will launch automatically using the `Procfile` command:
   ```bash
   gunicorn config.wsgi --log-file -
   ```

### Frontend (Vercel)
1. Commit the `frontend` folder to GitHub.
2. Link the repository to Vercel as a new Project.
3. Vercel will automatically detect the Vite React configuration. Set the root directory to `frontend` or build commands to `npm run build`.
4. Deploy!
