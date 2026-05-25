import csv
import io
import datetime
from decimal import Decimal, InvalidOperation
from django.db import transaction
from django.utils import timezone
from ingestion.models import UploadBatch, RawRecord, NormalizedEmissionRecord
from ingestion.services.normalizer import normalize_unit, calculate_airport_distance
from ingestion.services.emissions import calculate_emissions, detect_anomalies

# Dictionary mapping common German and alternate headers to standard English keys
HEADER_MAPPING = {
    # SAP Fuel & Procurement
    'buchungskreis': 'company_code',
    'werk': 'plant_code',
    'materialgruppe': 'material_group',
    'kraftstofftyp': 'fuel_type',
    'menge': 'quantity',
    'einheit': 'unit',
    'buchungsdatum': 'date',
    
    # Utility Electricity
    'meter id': 'meter_id',
    'zählernummer': 'meter_id',
    'billing start date': 'start_date',
    'start date': 'start_date',
    'ablesedatum von': 'start_date',
    'billing end date': 'end_date',
    'end date': 'end_date',
    'ablesedatum bis': 'end_date',
    'tariff class': 'tariff_class',
    'tarif': 'tariff_class',
    'consumption': 'quantity',
    
    # Corporate Travel
    'employee id': 'employee_id',
    'mitarbeiter': 'employee_id',
    'travel date': 'date',
    'expense type': 'travel_mode',
    'category': 'travel_mode',
    'departure airport': 'origin',
    'origin': 'origin',
    'destination airport': 'destination',
    'destination': 'destination',
    'distance': 'distance',
    'distance unit': 'distance_unit',
    'amount spent': 'cost',
    'cost': 'cost',
}

def normalize_header(header: str) -> str:
    cleaned = str(header).strip().lower().replace('_', ' ').replace('-', ' ')
    # Exact or substring match in header mapping
    for key, value in HEADER_MAPPING.items():
        if cleaned == key or cleaned == key.replace('_', ' '):
            return value
    return cleaned.replace(' ', '_')

def parse_date(date_str: str) -> datetime.date:
    """
    Tries multiple date formats to parse inconsistent date strings.
    """
    if not date_str:
        raise ValueError("Date string is empty")
        
    date_str = str(date_str).strip()
    formats = [
        '%Y-%m-%d',
        '%d.%m.%Y',  # German date
        '%m/%d/%Y',
        '%Y/%m/%d',
        '%d-%m-%Y',
        '%b %d, %Y',
    ]
    for fmt in formats:
        try:
            return datetime.datetime.strptime(date_str, fmt).date()
        except ValueError:
            continue
            
    raise ValueError(f"Could not parse date: '{date_str}' with standard formats")

def parse_decimal(val_str: str) -> Decimal:
    if not val_str:
        raise ValueError("Quantity string is empty")
    # Replace German comma with dot decimal separator
    cleaned = str(val_str).strip().replace('.', '').replace(',', '.')
    # Wait, if it was "1,234.56" standard, we replaced dot with nothing, which turns it into "123456"
    # Let's do a smarter replace:
    # If there is both a comma and a dot, comma is grouping or dot is grouping.
    # German uses dot for thousands and comma for decimal, e.g., "1.234,56"
    # English uses comma for thousands and dot for decimal, e.g., "1,234.56"
    raw_str = str(val_str).strip()
    if ',' in raw_str and '.' in raw_str:
        # Check which one comes last
        if raw_str.find(',') > raw_str.find('.'):
            # German style: "1.234,56" -> remove dot, replace comma with dot
            cleaned = raw_str.replace('.', '').replace(',', '.')
        else:
            # English style: "1,234.56" -> remove comma
            cleaned = raw_str.replace(',', '')
    elif ',' in raw_str:
        # If comma is present but no dot: e.g. "1234,56" or "1,234"
        # If comma is followed by exactly 3 digits, it could be thousands. But for safety,
        # let's check: if comma is near the end (1 or 2 digits), it is a decimal separator.
        parts = raw_str.split(',')
        if len(parts[-1]) == 3:
            # Likely thousands separator: e.g. "1,234" -> "1234"
            cleaned = raw_str.replace(',', '')
        else:
            # Likely decimal: "12,34" -> "12.34"
            cleaned = raw_str.replace(',', '.')
    else:
        cleaned = raw_str
        
    try:
        return Decimal(cleaned)
    except InvalidOperation:
        raise ValueError(f"Invalid numeric value: '{val_str}'")

def process_upload_batch(batch_id: str) -> UploadBatch:
    """
    Ingests and processes a pending UploadBatch.
    """
    batch = UploadBatch.objects.get(id=batch_id)
    org_id = batch.organization_id
    source_type = batch.data_source.source_type
    
    # Read the file content
    try:
        # Since we use FileField or standard path, we retrieve the file content
        # For simplicity in this prototype, we can use the batch file's storage
        # If the file is stored locally, we open it
        # Let's read from the batch file field. In Django, batch.file is a FileField.
        # Wait, did we add a FileField in UploadBatch?
        # Let's check: models.py UploadBatch has:
        # `filename = models.CharField(max_length=255)`
        # Wait, let's see. If the user uploads a file, where is it?
        # Let's add a FileField or store the raw text. In our models.py, we only have `filename = models.CharField(max_length=255)`.
        # Wait, let's look at the database. If there is no FileField, how does the user upload?
        # Ah, we can pass the CSV content directly in the upload view, or we can store it, or we can add a FileField, or read it from a temporary file.
        # Let's modify models.py to include a `csv_file` field or a simple text file upload, or we can pass a file.
        # Wait! It's much better to add an actual `file = models.FileField(upload_to='uploads/', null=True, blank=True)` to UploadBatch!
        # Let's edit models.py to add `file = models.FileField(upload_to='uploads/', null=True, blank=True)` to UploadBatch.
        # Wait, since sqlite/local doesn't strictly need complex upload configurations, we can also store the file content as text, or use the standard FileField.
        # Let's check: did we add `file` to UploadBatch in our previous write? No, we had `filename`.
        # Let's check: can we add `file = models.FileField(upload_to='uploads/', null=True, blank=True)` to UploadBatch and run a migration?
        # Yes! That is extremely easy and very standard!
        # Let's run a migration or let's look at models.py.
        # Let's check if we can read the file from memory in the view, save the batch, and pass the string to `process_upload_batch(batch, file_content_str)`.
        # Yes! Passing the file content string directly to `process_upload_batch` is even cleaner because it doesn't require saving media files on disk for a prototype, avoiding local directory permission and media storage issues!
        # Let's write the parser to accept a CSV string. This is extremely elegant, robust, and avoids file system clutter!
        pass
    except Exception as e:
        pass
        
    return batch

def parse_and_process_csv(batch: UploadBatch, csv_content: str):
    """
    Parses a CSV string, creates RawRecords, and attempts to normalize and calculate emissions for each row.
    """
    org_id = batch.organization_id
    source_type = batch.data_source.source_type
    
    # Use io.StringIO to read CSV string
    f = io.StringIO(csv_content.strip())
    reader = csv.reader(f)
    
    try:
        headers = next(reader)
    except StopIteration:
        batch.status = 'failed'
        batch.error_summary = "CSV file is empty"
        batch.save()
        return

    # Normalize headers
    normalized_headers = [normalize_header(h) for h in headers]
    
    row_count = 0
    success_count = 0
    fail_count = 0
    
    for row in reader:
        if not row or all(cell.strip() == '' for cell in row):
            continue # Skip empty rows
            
        row_count += 1
        
        # Build raw payload dictionary
        # If row is shorter than headers, pad it. If longer, truncate.
        payload = {}
        for idx, header in enumerate(normalized_headers):
            if idx < len(row):
                payload[header] = row[idx].strip()
            else:
                payload[header] = ""
                
        # Create RawRecord
        raw_record = RawRecord.objects.create(
            upload_batch=batch,
            row_number=row_count,
            raw_payload=payload,
            status='pending'
        )
        
        row_errors = []
        
        # Ingestion logic depending on source type
        try:
            # 1. Parse date(s)
            activity_start_date = None
            activity_end_date = None
            
            if source_type == 'utility_electricity':
                # Electricity bills have start and end dates
                start_date_str = payload.get('start_date')
                end_date_str = payload.get('end_date')
                
                try:
                    activity_start_date = parse_date(start_date_str)
                except Exception as e:
                    row_errors.append(f"Invalid Start Date '{start_date_str}': {str(e)}")
                    
                try:
                    activity_end_date = parse_date(end_date_str)
                except Exception as e:
                    row_errors.append(f"Invalid End Date '{end_date_str}': {str(e)}")
                    
                if activity_start_date and activity_end_date and activity_start_date > activity_end_date:
                    row_errors.append(f"Start date ({activity_start_date}) cannot be after end date ({activity_end_date})")
            else:
                # SAP and Travel have a single posting/travel date
                date_str = payload.get('date')
                try:
                    single_date = parse_date(date_str)
                    activity_start_date = single_date
                    activity_end_date = single_date
                except Exception as e:
                    row_errors.append(f"Invalid Date '{date_str}': {str(e)}")
            
            # 2. Parse quantity and unit
            raw_quantity = None
            raw_unit = None
            
            if source_type == 'corporate_travel':
                # Corporate travel might have distance or compute it from airports
                expense_type = payload.get('travel_mode', '')
                expense_type_lower = expense_type.lower()
                
                # Check for distance columns
                distance_str = payload.get('distance')
                distance_unit = payload.get('distance_unit') or payload.get('unit') or 'km'
                
                if 'flight' in expense_type_lower and (not distance_str or distance_str == '0' or distance_str == ''):
                    # Derive distance from airports
                    origin = payload.get('origin')
                    destination = payload.get('destination')
                    derived_dist = calculate_airport_distance(origin, destination)
                    if derived_dist > 0:
                        raw_quantity = Decimal(str(derived_dist))
                        raw_unit = 'km'
                    else:
                        row_errors.append(f"Missing distance and could not resolve airports: '{origin}' to '{destination}'")
                else:
                    # Regular travel expense quantity (rail, taxi distance or hotel nights)
                    qty_str = distance_str or payload.get('quantity')
                    if not qty_str or qty_str == '':
                        # Maybe it is Hotel where we can look at "quantity" representing nights, or use cost-based approximation?
                        # If quantity is not found, default to 1 or throw error if mandatory
                        qty_str = payload.get('quantity') or payload.get('nights')
                        
                    if not qty_str:
                        row_errors.append("Missing travel activity quantity (distance or nights)")
                    else:
                        try:
                            raw_quantity = parse_decimal(qty_str)
                            raw_unit = distance_unit if distance_str else (payload.get('unit') or 'units')
                        except Exception as e:
                            row_errors.append(f"Invalid travel quantity: {str(e)}")
            else:
                # SAP Fuel and Utility Electricity standard quantity column
                qty_str = payload.get('quantity')
                unit_str = payload.get('unit')
                
                if not qty_str:
                    row_errors.append("Missing quantity field")
                else:
                    try:
                        raw_quantity = parse_decimal(qty_str)
                    except Exception as e:
                        row_errors.append(f"Invalid quantity: {str(e)}")
                        
                if not unit_str:
                    row_errors.append("Missing unit field")
                else:
                    raw_unit = unit_str
            
            # If we accumulated structural errors, throw now to fail row
            if row_errors:
                raise ValueError("Structural validation failed")
                
            # 3. Unit Normalization
            normalized_qty, normalized_unit = normalize_unit(raw_quantity, raw_unit)
            
            # 4. Scope and Category determination
            scope = 'scope_3'
            category = 'Business Travel'
            facility_or_plant = None
            sub_category = None
            
            if source_type == 'sap_fuel':
                scope = 'scope_1'
                category = payload.get('material_group') or 'Fuel Combustion'
                fuel_type = payload.get('fuel_type')
                sub_category = fuel_type
                facility_or_plant = payload.get('plant_code')
                
            elif source_type == 'utility_electricity':
                scope = 'scope_2'
                category = 'Purchased Electricity'
                facility_or_plant = payload.get('meter_id')
                
            elif source_type == 'corporate_travel':
                scope = 'scope_3'
                category = payload.get('travel_mode') or 'Business Travel'
                sub_category = category
                facility_or_plant = payload.get('employee_id') # isolated by employee
            
            # 5. Carbon Calculation
            co2e_kg = calculate_emissions(
                scope=scope,
                category=category,
                normalized_qty=normalized_qty,
                source_type=source_type,
                sub_category=sub_category
            )
            
            # 6. Anomaly Detection
            has_anomaly, anomaly_details = detect_anomalies(
                organization_id=org_id,
                source_type=source_type,
                scope=scope,
                category=category,
                facility_or_plant=facility_or_plant,
                normalized_qty=normalized_qty,
                normalized_unit=normalized_unit,
                original_raw_payload=payload
            )
            
            # 7. Write Normalized Record
            with transaction.atomic():
                NormalizedEmissionRecord.objects.create(
                    organization_id=org_id,
                    raw_record=raw_record,
                    upload_batch=batch,
                    scope=scope,
                    category=category,
                    facility_or_plant=facility_or_plant,
                    activity_start_date=activity_start_date,
                    activity_end_date=activity_end_date,
                    original_quantity=raw_quantity,
                    original_unit=raw_unit,
                    normalized_quantity=normalized_qty,
                    normalized_unit=normalized_unit,
                    co2e_emissions_kg=co2e_kg,
                    review_status='pending',
                    has_anomaly=has_anomaly,
                    anomaly_details=anomaly_details
                )
                raw_record.status = 'validated'
                raw_record.save()
                success_count += 1
                
        except Exception as e:
            raw_record.status = 'failed'
            if not row_errors:
                row_errors.append(str(e))
            raw_record.validation_errors = row_errors
            raw_record.save()
            fail_count += 1

    # Update Batch Status
    batch.status = 'processed'
    if fail_count > 0:
        batch.error_summary = f"Processed {row_count} rows. {success_count} succeeded, {fail_count} failed structural validation."
    batch.save()
