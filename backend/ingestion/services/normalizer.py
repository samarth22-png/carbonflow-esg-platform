import math
from decimal import Decimal

# Internal Airport Coordinates Dictionary
AIRPORTS = {
    'JFK': (40.6398, -73.7789),   # New York
    'LHR': (51.4700, -0.4543),   # London Heathrow
    'CDG': (49.0097, 2.5479),    # Paris Charles de Gaulle
    'FRA': (50.0333, 8.5706),    # Frankfurt
    'DXB': (25.2532, 55.3657),   # Dubai
    'SIN': (1.3644, 103.9915),   # Singapore
    'SFO': (37.6190, -122.3749),  # San Francisco
    'LAX': (33.9416, -118.4085),  # Los Angeles
    'ORD': (41.9742, -87.9073),   # Chicago O'Hare
    'HND': (35.5494, 139.7798),  # Tokyo Haneda
    'SYD': (-33.9461, 151.1772),  # Sydney
    'BOM': (19.0896, 72.8656),    # Mumbai Chhatrapati Shivaji
}

def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """
    Computes Great Circle Distance between two coordinates in kilometers.
    """
    R = 6371.0  # Earth's radius in km
    
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)
    
    a = (math.sin(delta_phi / 2.0) ** 2 +
         math.cos(phi1) * math.cos(phi2) *
         math.sin(delta_lambda / 2.0) ** 2)
    
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return R * c

def calculate_airport_distance(dep: str, dest: str) -> float:
    """
    Calculates distance in kilometers between two airport codes if coordinates are available.
    Returns 0.0 if either code is not recognized.
    """
    if not dep or not dest:
        return 0.0
    
    dep_code = str(dep).strip().upper()
    dest_code = str(dest).strip().upper()
    
    if dep_code in AIRPORTS and dest_code in AIRPORTS:
        lat1, lon1 = AIRPORTS[dep_code]
        lat2, lon2 = AIRPORTS[dest_code]
        return haversine_distance(lat1, lon1, lat2, lon2)
    
    return 0.0

def normalize_unit(quantity: Decimal, unit: str) -> tuple[Decimal, str]:
    """
    Standardizes quantities to standard reporting units:
    - Liquids: Liters (L)
    - Electricity: kWh
    - Travel Distance: Kilometers (km)
    
    Returns (normalized_quantity, normalized_unit).
    Raises ValueError if the unit is unsupported.
    """
    unit_lower = str(unit).strip().lower()
    
    # Volume normalization (Liters)
    if unit_lower in ['l', 'liter', 'liters', 'litre', 'litres', 'einheit']:
        return quantity, 'L'
    elif unit_lower in ['gal', 'gals', 'gallon', 'gallons']:
        return quantity * Decimal('3.785411784'), 'L'
    
    # Energy normalization (kWh)
    elif unit_lower in ['kwh', 'kilo-watt-hours']:
        return quantity, 'kWh'
    elif unit_lower in ['mwh', 'mega-watt-hours']:
        return quantity * Decimal('1000.0'), 'kWh'
    elif unit_lower in ['wh', 'watt-hours']:
        return quantity / Decimal('1000.0'), 'kWh'
        
    # Distance normalization (km)
    elif unit_lower in ['km', 'kms', 'kilometer', 'kilometers', 'kilometre', 'kilometres']:
        return quantity, 'km'
    elif unit_lower in ['mi', 'mile', 'miles']:
        return quantity * Decimal('1.609344'), 'km'
    
    # Mass normalization (e.g. if fuel is measured in kg)
    elif unit_lower in ['kg', 'kgs', 'kilogram', 'kilograms']:
        return quantity, 'kg'
        
    else:
        raise ValueError(f"Unsupported unit: '{unit}'")
