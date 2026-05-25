from decimal import Decimal
from typing import Optional, List
from django.db.models import Avg
from django.apps import apps

# Scope 1: Fuel Emission Factors (kg CO2e per Liter)
FUEL_FACTORS = {
    'diesel': Decimal('2.68'),
    'petrol': Decimal('2.31'),
    'gasoline': Decimal('2.31'),
    'benzin': Decimal('2.31'),
    'natural_gas': Decimal('1.91'),
    'erdgas': Decimal('1.91'),
}

# Scope 2: Grid Electricity Factor (kg CO2e per kWh)
ELECTRICITY_DEFAULT_FACTOR = Decimal('0.385')

# Scope 3: Corporate Travel Factors (kg CO2e per Passenger-km)
TRAVEL_FACTORS = {
    'flight_short': Decimal('0.25'), # < 500 km
    'flight_medium': Decimal('0.18'), # 500 - 3000 km
    'flight_long': Decimal('0.15'), # > 3000 km
    'rail': Decimal('0.041'),
    'taxi': Decimal('0.185'),
    'hotel_night': Decimal('15.0'), # kg CO2e per night (qty = nights)
}

def get_fuel_factor(fuel_type: str) -> Decimal:
    key = str(fuel_type).strip().lower().replace(' ', '_')
    return FUEL_FACTORS.get(key, Decimal('2.50')) # Fallback to standard generic fuel factor

def calculate_emissions(
    scope: str,
    category: str,
    normalized_qty: Decimal,
    source_type: str,
    sub_category: Optional[str] = None
) -> Decimal:
    """
    Calculates carbon footprint in kg CO2e based on scope, category, and quantity.
    """
    if normalized_qty <= 0:
        return Decimal('0.0')

    if scope == 'scope_1':
        # Fuel combustion
        factor = get_fuel_factor(sub_category or category)
        return normalized_qty * factor
        
    elif scope == 'scope_2':
        # Electricity
        return normalized_qty * ELECTRICITY_DEFAULT_FACTOR
        
    elif scope == 'scope_3':
        category_lower = str(category).strip().lower()
        sub_cat_lower = str(sub_category).strip().lower() if sub_category else ""
        
        # Flight distance-based haversine hauls
        if 'flight' in category_lower or 'flight' in sub_cat_lower:
            if normalized_qty < 500:
                factor = TRAVEL_FACTORS['flight_short']
            elif normalized_qty <= 3000:
                factor = TRAVEL_FACTORS['flight_medium']
            else:
                factor = TRAVEL_FACTORS['flight_long']
            return normalized_qty * factor
            
        elif 'rail' in category_lower or 'rail' in sub_cat_lower:
            return normalized_qty * TRAVEL_FACTORS['rail']
            
        elif 'taxi' in category_lower or 'taxi' in sub_cat_lower or 'cab' in category_lower:
            return normalized_qty * TRAVEL_FACTORS['taxi']
            
        elif 'hotel' in category_lower or 'hotel' in sub_cat_lower:
            return normalized_qty * TRAVEL_FACTORS['hotel_night']
            
        else:
            # General Scope 3 fallback travel factor
            return normalized_qty * Decimal('0.12')
            
    return Decimal('0.0')

def detect_anomalies(
    organization_id,
    source_type: str,
    scope: str,
    category: str,
    facility_or_plant: Optional[str],
    normalized_qty: Decimal,
    normalized_unit: str,
    original_raw_payload: dict
) -> tuple[bool, dict]:
    """
    Evaluates a record for standard and historical anomalies.
    Returns (has_anomaly, anomaly_details).
    """
    details = {}
    has_anomaly = False

    # Rule 1: Negative quantity
    if normalized_qty < 0:
        has_anomaly = True
        details['negative_quantity'] = f"Quantity is negative: {normalized_qty}"

    # Rule 2: Missing required values
    if normalized_qty == 0:
        has_anomaly = True
        details['zero_quantity'] = "Quantity is zero, representing no activity or missing input data"

    # Rule 3: Extreme travel distances
    if source_type == 'corporate_travel':
        category_lower = str(category).strip().lower()
        if 'taxi' in category_lower or 'cab' in category_lower:
            if normalized_qty > 300: # Taxi rides > 300 km are suspicious/impossible
                has_anomaly = True
                details['extreme_taxi_distance'] = f"Taxi ride distance of {normalized_qty:.1f} km exceeds threshold of 300 km"
        elif 'flight' in category_lower:
            if normalized_qty > 20000: # Single flight leg > 20,000 km is impossible
                has_anomaly = True
                details['impossible_flight_distance'] = f"Flight distance of {normalized_qty:.1f} km exceeds single leg earth limit of 20,000 km"

    # Rule 4: Suspicious Spikes (3x historical average)
    # We query already processed/approved records of the same type and organization
    NormalizedEmissionRecord = apps.get_model('ingestion', 'NormalizedEmissionRecord')
    
    # Filter by org, source type, and category/facility if relevant
    base_qs = NormalizedEmissionRecord.objects.filter(
        organization_id=organization_id,
        upload_batch__data_source__source_type=source_type,
        normalized_unit=normalized_unit
    )
    
    # Refine historical reference set by sub-attribute to compare apples to apples
    if source_type == 'utility_electricity' and facility_or_plant:
        base_qs = base_qs.filter(facility_or_plant=facility_or_plant)
    elif source_type == 'sap_fuel':
        base_qs = base_qs.filter(category=category)
        if facility_or_plant:
            base_qs = base_qs.filter(facility_or_plant=facility_or_plant)
    elif source_type == 'corporate_travel':
        base_qs = base_qs.filter(category=category)

    # Exclude pending/rejected anomalies from comparison database, keep only approved or locked
    ref_qs = base_qs.filter(review_status__in=['approved', 'locked'])
    
    # Calculate historical average
    avg_result = ref_qs.aggregate(avg_qty=Avg('normalized_quantity'))
    historical_avg = avg_result.get('avg_qty')

    if historical_avg is not None and historical_avg > 0:
        historical_avg = Decimal(str(historical_avg))
        spike_threshold = historical_avg * Decimal('3.0')
        if normalized_qty > spike_threshold:
            has_anomaly = True
            details['suspicious_spike'] = (
                f"Normalized quantity {normalized_qty:.2f} is more than 3x the "
                f"historical average ({historical_avg:.2f}) for this category/facility."
            )

    return has_anomaly, details
