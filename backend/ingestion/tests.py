from decimal import Decimal
from django.test import TestCase
from core.models import Organization, User
from ingestion.models import DataSource, UploadBatch, RawRecord, NormalizedEmissionRecord
from ingestion.services.normalizer import normalize_unit, calculate_airport_distance
from ingestion.services.emissions import calculate_emissions, detect_anomalies

class NormalizationTestCase(TestCase):
    def test_volume_conversion(self):
        # 1 Gallon = 3.78541... L
        qty, unit = normalize_unit(Decimal('10.0'), 'Gallons')
        self.assertEqual(unit, 'L')
        self.assertAlmostEqual(float(qty), 37.8541, places=3)

        # L remains L
        qty, unit = normalize_unit(Decimal('15.5'), 'L')
        self.assertEqual(unit, 'L')
        self.assertEqual(qty, Decimal('15.5'))

    def test_electricity_conversion(self):
        # 2 MWh = 2000 kWh
        qty, unit = normalize_unit(Decimal('2.0'), 'MWh')
        self.assertEqual(unit, 'kWh')
        self.assertEqual(qty, Decimal('2000.0'))

    def test_distance_conversion(self):
        # 100 miles = 160.934 km
        qty, unit = normalize_unit(Decimal('100.0'), 'miles')
        self.assertEqual(unit, 'km')
        self.assertAlmostEqual(float(qty), 160.934, places=2)

    def test_unsupported_unit(self):
        with self.assertRaises(ValueError):
            normalize_unit(Decimal('10.0'), 'unsupported_units')

class GeoCalculationTestCase(TestCase):
    def test_airport_distance(self):
        # Distance JFK (New York) to LHR (London) is roughly 5500 km
        dist = calculate_airport_distance('JFK', 'LHR')
        self.assertTrue(5400 < dist < 5600)

    def test_missing_airport(self):
        dist = calculate_airport_distance('JFK', 'NONEXISTENT')
        self.assertEqual(dist, 0.0)

class EmissionsTestCase(TestCase):
    def test_scope_emissions(self):
        # Diesel combustion: 2.68 kg CO2e / Liter
        emissions = calculate_emissions('scope_1', 'Stationary Combustion', Decimal('100'), 'sap_fuel', 'diesel')
        self.assertEqual(emissions, Decimal('268.00'))

        # Electricity: 0.385 kg CO2e / kWh
        emissions = calculate_emissions('scope_2', 'Purchased Electricity', Decimal('1000'), 'utility_electricity')
        self.assertEqual(emissions, Decimal('385.00'))

        # Short flight haul: 0.25 kg CO2e / km
        emissions = calculate_emissions('scope_3', 'Flight', Decimal('400'), 'corporate_travel', 'Flight')
        self.assertEqual(emissions, Decimal('100.00'))

class MultiTenancyTestCase(TestCase):
    def setUp(self):
        self.org_a = Organization.objects.create(name="Tenant A")
        self.org_b = Organization.objects.create(name="Tenant B")
        
        self.user_a = User.objects.create_user(
            username='user_a', password='password123', organization=self.org_a
        )
        self.user_b = User.objects.create_user(
            username='user_b', password='password123', organization=self.org_b
        )
        
        self.ds_a = DataSource.objects.create(
            organization=self.org_a, name="Source A", source_type="sap_fuel"
        )
        self.batch_a = UploadBatch.objects.create(
            organization=self.org_a, data_source=self.ds_a, filename="test.csv", uploaded_by=self.user_a
        )
        self.raw_a = RawRecord.objects.create(
            upload_batch=self.batch_a, row_number=1, raw_payload={}, status='validated'
        )
        self.record_a = NormalizedEmissionRecord.objects.create(
            organization=self.org_a, raw_record=self.raw_a, upload_batch=self.batch_a,
            scope='scope_1', category='Combustion', activity_start_date='2026-01-01',
            activity_end_date='2026-01-01', original_quantity=10, original_unit='L',
            normalized_quantity=10, normalized_unit='L', co2e_emissions_kg=26.8, review_status='pending'
        )

    def test_isolation(self):
        # Authenticate using JWT Token for User B
        from rest_framework.test import APIClient
        from rest_framework_simplejwt.tokens import RefreshToken
        client = APIClient()
        refresh = RefreshToken.for_user(self.user_b)
        client.credentials(HTTP_AUTHORIZATION=f'Bearer {refresh.access_token}')
        
        # Test that user B cannot see records or data sources of Org A
        from django.urls import reverse
        
        response = client.get(reverse('datasource-list'))
        # Response should be successful (200 OK) but empty list because Org B has no data sources
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 0)

        response = client.get(reverse('record-list'))
        # User B should see 0 records (Org A's record should be isolated)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 0)
