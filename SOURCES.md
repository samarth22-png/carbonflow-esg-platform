# Breathe ESG - Data Sources & Domain Research

This document outlines the real-world enterprise systems and data formats researched to design the Breathe ESG platform, as well as the assumptions and limitations of our approach.

---

## 1. Researched Systems & Formats

To build realistic ingestion schemas, we analyzed typical exports from three standard enterprise components:

### Source 1: SAP ERP (Procurement & Fuel Logs)
*   **Real-World Reference**: SAP MM (Materials Management) and SAP FI (Financial Accounting) flat-file exports.
*   **Key Characteristics**:
    *   Many SAP configurations in European multinationals retain German column names.
    *   `Buchungskreis` corresponds to the Company Code (representing our Tenant/Organization context).
    *   `Werk` corresponds to the Plant/Location code (representing a facility or stationary combustion site).
    *   `Materialgruppe` represents the procurement category (used to verify it matches "Fuel" or "Energy").
    *   `Kraftstofftyp` identifies the fuel type (Diesel, Benzin/Petrol, Erdgas/Natural Gas).
    *   `Menge` represents quantity and `Einheit` represents unit.
    *   `Buchungsdatum` represents the financial posting date.
*   **CSV Design Choice**: We modeled a CSV representing an SAP flat export using German headers and European decimal commas (e.g. `450,5` for `450.5`).

### Source 2: Utility Portals (Electricity Bills)
*   **Real-World Reference**: Commercial Utility billing portals (e.g., PG&E, Consolidated Edison, Duke Energy).
*   **Key Characteristics**:
    *   Data is structured around physical meters (`Meter ID`).
    *   Billing periods rarely align with standard calendar months (e.g. billing runs from the 12th of one month to the 11th of the next).
    *   Energy consumption is reported in varying magnitudes: Watt-hours (Wh), kilowatt-hours (kWh), or megawatt-hours (MWh).
*   **CSV Design Choice**: We modeled a portal export containing `Meter ID`, `Billing Start Date`, `Billing End Date`, and mixed energy units (kWh/MWh).

### Source 3: Corporate Travel Portals (Navan, SAP Concur)
*   **Real-World Reference**: SAP Concur Travel Reports / Navan Expense Logs.
*   **Key Characteristics**:
    *   Travel reports segment activity by `Employee ID` and `Travel Date`.
    *   Transportation categories include Flights (air travel), Rail (train), Taxi/Cab (automobile), and Hotel (accommodation).
    *   Distance is frequently missing from air travel logs, which instead list departure and destination airport IATA codes (e.g., `SFO`, `JFK`, `LHR`).
*   **CSV Design Choice**: We modeled a travel export including airport codes, taxi distances in miles/km, and hotel nights.

---

## 2. Ingestion Domain Assumptions

1. **Airport Code Coordinate Database**: We assume that corporate flights will occur between a set of 12 major international hubs (including JFK, LHR, CDG, FRA, DXB, SIN, SFO, LAX). We store their geographical coordinates and compute distances using the Haversine formula.
2. **Calendar Start Dates**: For carbon reporting, emissions are mapped to the calendar year based on the `activity_start_date` of the record.
3. **Average Travel Footprints**: Flight travel emissions are calculated on a passenger-kilometer basis, categorized into short-haul, medium-haul, and long-haul brackets to reflect the higher carbon intensity of take-offs on shorter flights.

---

## 3. Data Limitations

- **No Upstream Scope 3 LCA Factors**: We focus strictly on Category 6 Business Travel. We do not calculate complex Life Cycle Assessment (LCA) upstream scope 3 emissions for purchased goods, distribution logistics, or capital assets.
- **Uniform Grid Factors**: We do not dynamically query local grids (e.g., hourly grid intensity APIs like ElectricityMap). We apply a constant default factor of `0.385 kg CO2e / kWh`.
- **Static Airport Coordinates**: Flights involving airports outside our static 12-code list cannot be geocoded automatically and will result in a validation failure unless a distance value is explicitly provided in the CSV upload.
