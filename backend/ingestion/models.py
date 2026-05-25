import uuid
from django.db import models
from django.conf import settings
from core.models import Organization

class DataSource(models.Model):
    SOURCE_TYPES = (
        ('sap_fuel', 'SAP Fuel & Procurement'),
        ('utility_electricity', 'Utility Electricity Data'),
        ('corporate_travel', 'Corporate Travel Data'),
    )
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name='data_sources')
    name = models.CharField(max_length=255)
    source_type = models.CharField(max_length=50, choices=SOURCE_TYPES)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.get_source_type_display()}) - {self.organization.name}"

class UploadBatch(models.Model):
    STATUS_CHOICES = (
        ('pending', 'Pending'),
        ('processed', 'Processed'),
        ('failed', 'Failed'),
    )
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name='upload_batches')
    data_source = models.ForeignKey(DataSource, on_delete=models.CASCADE, related_name='uploads')
    filename = models.CharField(max_length=255)
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='uploads')
    uploaded_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    error_summary = models.TextField(null=True, blank=True)

    def __str__(self):
        return f"Batch {self.filename} ({self.status}) - {self.organization.name}"

class RawRecord(models.Model):
    STATUS_CHOICES = (
        ('pending', 'Pending'),
        ('validated', 'Validated'),
        ('failed', 'Failed'),
    )
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    upload_batch = models.ForeignKey(UploadBatch, on_delete=models.CASCADE, related_name='raw_records')
    row_number = models.IntegerField()
    raw_payload = models.JSONField(help_text="Exact raw CSV key-values as strings")
    validation_errors = models.JSONField(default=list, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')

    def __str__(self):
        return f"Raw Row {self.row_number} (Batch: {self.upload_batch.id})"

class NormalizedEmissionRecord(models.Model):
    SCOPE_CHOICES = (
        ('scope_1', 'Scope 1'),
        ('scope_2', 'Scope 2'),
        ('scope_3', 'Scope 3'),
    )
    REVIEW_STATUS_CHOICES = (
        ('pending', 'Pending Review'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('locked', 'Locked'),
    )
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name='normalized_records')
    raw_record = models.OneToOneField(RawRecord, on_delete=models.CASCADE, related_name='normalized_record')
    upload_batch = models.ForeignKey(UploadBatch, on_delete=models.CASCADE, related_name='normalized_records')
    
    scope = models.CharField(max_length=20, choices=SCOPE_CHOICES)
    category = models.CharField(max_length=255)
    facility_or_plant = models.CharField(max_length=255, null=True, blank=True)
    
    # Billing start & end dates (aligned or non-aligned, or same date for single activities)
    activity_start_date = models.DateField()
    activity_end_date = models.DateField()
    
    # Original Activity quantities
    original_quantity = models.DecimalField(max_digits=18, decimal_places=4)
    original_unit = models.CharField(max_length=50)
    
    # Normalized quantities (liters, kWh, passenger-km, etc.)
    normalized_quantity = models.DecimalField(max_digits=18, decimal_places=4)
    normalized_unit = models.CharField(max_length=50)
    
    # Calculated CO2e footprint
    co2e_emissions_kg = models.DecimalField(max_digits=18, decimal_places=4)
    
    # Review & Audit state
    review_status = models.CharField(max_length=20, choices=REVIEW_STATUS_CHOICES, default='pending')
    has_anomaly = models.BooleanField(default=False)
    anomaly_details = models.JSONField(default=dict, blank=True)

    def __str__(self):
        return f"{self.scope} - {self.category} ({self.co2e_emissions_kg} kg CO2e) - {self.review_status}"

class AuditLog(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name='audit_logs')
    normalized_record = models.ForeignKey(NormalizedEmissionRecord, on_delete=models.CASCADE, related_name='audit_logs')
    field_changed = models.CharField(max_length=100)
    old_value = models.TextField(null=True, blank=True)
    new_value = models.TextField()
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='audit_actions')
    changed_at = models.DateTimeField(auto_now_add=True)
    reason = models.TextField()

    def __str__(self):
        return f"Edit by {self.changed_by.username if self.changed_by else 'System'} on {self.field_changed} at {self.changed_at}"
