from django.core.management.base import BaseCommand
from core.models import Organization, User
from ingestion.models import DataSource, UploadBatch
from ingestion.services.parser import parse_and_process_csv

SAP_CSV_DATA = """Buchungskreis,Werk,Materialgruppe,Kraftstofftyp,Menge,Einheit,Buchungsdatum
GIC-01,Werk A,Stationary Combustion,Diesel,"1,500.00",Liters,2026-04-10
GIC-01,Werk B,Stationary Combustion,Benzin,"450,5",L,12.04.2026
GIC-01,Werk A,Stationary Combustion,Diesel,"1,200.00",Liters,2026-04-12
GIC-01,Werk A,Stationary Combustion,Diesel,"300.00",Gallons,2026-04-15
GIC-01,Werk B,Stationary Combustion,Erdgas,"-120.00",L,2026-04-18
GIC-01,Werk A,Stationary Combustion,Diesel,"16,500.00",Liters,2026-04-20
GIC-01,Werk B,Stationary Combustion,Diesel,"800.00",L,INVALID_DATE
"""

UTILITY_CSV_DATA = """Meter ID,Billing Start Date,Billing End Date,Tariff Class,Consumption,Unit
M-8890,2026-01-01,2026-01-31,Commercial_Tier1,12000,kWh
M-8890,2026-02-01,2026-02-28,Commercial_Tier1,11500,kWh
M-8890,2026-03-01,2026-03-31,Commercial_Tier1,48000,kWh
M-8890,2026-04-01,2026-04-30,Commercial_Tier1,12.5,MWh
M-9912,2026-04-01,2026-04-30,Commercial_Tier2,,kWh
"""

TRAVEL_CSV_DATA = """Employee ID,Travel Date,Expense Type,Departure Airport,Destination Airport,Distance,Distance Unit,Amount Spent
EMP-102,2026-03-12,Flight,JFK,LHR,0,,1200.00
EMP-102,2026-03-14,Taxi,,,250,Miles,75.00
EMP-102,2026-03-15,Taxi,,,650,km,120.00
EMP-205,2026-03-18,Rail,,,120,km,45.00
EMP-205,2026-03-20,Flight,SFO,SIN,0,,2300.00
EMP-205,2026-03-22,Flight,LAX,JFK,2475,Miles,450.00
"""

class Command(BaseCommand):
    help = 'Seeds Organization, Users, DataSources and realistic ESG CSV datasets'

    def handle(self, *args, **kwargs):
        self.stdout.write("Seeding CarbonFlow ESG Platform...")
        
        # 1. Clear existing seed data (optional, but clean for idempotency)
        Organization.objects.all().delete()
        
        # 2. Create Organizations
        org_global = Organization.objects.create(name="Global Industries Corp")
        org_ecotech = Organization.objects.create(name="EcoTech Ventures Ltd")
        self.stdout.write(self.style.SUCCESS(f"Created Organizations: {org_global.name}, {org_ecotech.name}"))
        
        # 3. Create Users
        # Global Industries Users
        admin_global = User.objects.create_user(
            username='admin_global',
            email='admin@global.com',
            password='testpass123',
            organization=org_global,
            role='admin',
            is_staff=True
        )
        analyst_global = User.objects.create_user(
            username='analyst_global',
            email='analyst@global.com',
            password='testpass123',
            organization=org_global,
            role='analyst'
        )
        
        # EcoTech Users
        admin_ecotech = User.objects.create_user(
            username='admin_ecotech',
            email='admin@ecotech.com',
            password='testpass123',
            organization=org_ecotech,
            role='admin',
            is_staff=True
        )
        analyst_ecotech = User.objects.create_user(
            username='analyst_ecotech',
            email='analyst@ecotech.com',
            password='testpass123',
            organization=org_ecotech,
            role='analyst'
        )
        self.stdout.write(self.style.SUCCESS("Created Users: admin_global, analyst_global, admin_ecotech, analyst_ecotech (pw: testpass123)"))

        # 4. Create DataSources for Global Industries
        ds_sap = DataSource.objects.create(
            organization=org_global,
            name="SAP Fuel & Procurement Export",
            source_type="sap_fuel"
        )
        ds_utility = DataSource.objects.create(
            organization=org_global,
            name="City Utility Portal Feed",
            source_type="utility_electricity"
        )
        ds_travel = DataSource.objects.create(
            organization=org_global,
            name="Concur Corporate Travel Navan",
            source_type="corporate_travel"
        )
        
        # Create DataSources for EcoTech (to prove isolation)
        ds_sap_eco = DataSource.objects.create(
            organization=org_ecotech,
            name="SAP Fuel Export (Eco)",
            source_type="sap_fuel"
        )
        self.stdout.write(self.style.SUCCESS("Created Data Sources for tenants"))

        # 5. Seed upload batches with CSV payloads for Global Industries Corp
        self.stdout.write("Uploading and parsing SAP Fuel data...")
        batch_sap = UploadBatch.objects.create(
            organization=org_global,
            data_source=ds_sap,
            filename="sap_fuel_procurement_q2.csv",
            uploaded_by=analyst_global,
            status='pending'
        )
        parse_and_process_csv(batch_sap, SAP_CSV_DATA)
        self.stdout.write(self.style.SUCCESS(f"SAP batch processed: {batch_sap.error_summary}"))

        self.stdout.write("Uploading and parsing Utility Electricity data...")
        batch_utility = UploadBatch.objects.create(
            organization=org_global,
            data_source=ds_utility,
            filename="utility_electricity_bills_2026.csv",
            uploaded_by=analyst_global,
            status='pending'
        )
        parse_and_process_csv(batch_utility, UTILITY_CSV_DATA)
        self.stdout.write(self.style.SUCCESS(f"Utility batch processed: {batch_utility.error_summary}"))

        self.stdout.write("Uploading and parsing Travel data...")
        batch_travel = UploadBatch.objects.create(
            organization=org_global,
            data_source=ds_travel,
            filename="concur_travel_export_march.csv",
            uploaded_by=analyst_global,
            status='pending'
        )
        parse_and_process_csv(batch_travel, TRAVEL_CSV_DATA)
        self.stdout.write(self.style.SUCCESS(f"Travel batch processed: {batch_travel.error_summary}"))

        # Create a tiny clean batch for EcoTech to demonstrate isolation
        batch_sap_eco = UploadBatch.objects.create(
            organization=org_ecotech,
            data_source=ds_sap_eco,
            filename="sap_ecotech_clean.csv",
            uploaded_by=analyst_ecotech,
            status='pending'
        )
        eco_data = "Buchungsdatum,Materialgruppe,Kraftstofftyp,Menge,Einheit\n2026-05-01,Stationary Combustion,Diesel,800,Liters\n"
        parse_and_process_csv(batch_sap_eco, eco_data)
        self.stdout.write(self.style.SUCCESS("EcoTech batch processed."))

        self.stdout.write(self.style.SUCCESS("CarbonFlow ESG seed data generation complete!"))
