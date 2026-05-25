from rest_framework import serializers
from ingestion.models import DataSource, UploadBatch, RawRecord, NormalizedEmissionRecord, AuditLog

class DataSourceSerializer(serializers.ModelSerializer):
    source_type_display = serializers.CharField(source='get_source_type_display', read_only=True)

    class Meta:
        model = DataSource
        fields = ['id', 'name', 'source_type', 'source_type_display', 'created_at']

class UploadBatchSerializer(serializers.ModelSerializer):
    data_source_name = serializers.CharField(source='data_source.name', read_only=True)
    data_source_type = serializers.CharField(source='data_source.source_type', read_only=True)
    uploaded_by_username = serializers.CharField(source='uploaded_by.username', read_only=True)
    
    total_records = serializers.SerializerMethodField()
    validated_records = serializers.SerializerMethodField()
    failed_records = serializers.SerializerMethodField()

    class Meta:
        model = UploadBatch
        fields = [
            'id', 'data_source', 'data_source_name', 'data_source_type', 
            'filename', 'uploaded_by', 'uploaded_by_username', 
            'uploaded_at', 'status', 'error_summary', 
            'total_records', 'validated_records', 'failed_records'
        ]

    def get_total_records(self, obj):
        return obj.raw_records.count()

    def get_validated_records(self, obj):
        return obj.raw_records.filter(status='validated').count()

    def get_failed_records(self, obj):
        return obj.raw_records.filter(status='failed').count()

class RawRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = RawRecord
        fields = ['id', 'row_number', 'raw_payload', 'validation_errors', 'status']

class AuditLogSerializer(serializers.ModelSerializer):
    changed_by_username = serializers.CharField(source='changed_by.username', read_only=True)

    class Meta:
        model = AuditLog
        fields = ['id', 'field_changed', 'old_value', 'new_value', 'changed_by_username', 'changed_at', 'reason']

class NormalizedEmissionRecordSerializer(serializers.ModelSerializer):
    data_source_name = serializers.CharField(source='upload_batch.data_source.name', read_only=True)
    data_source_type = serializers.CharField(source='upload_batch.data_source.source_type', read_only=True)
    raw_payload = serializers.JSONField(source='raw_record.raw_payload', read_only=True)
    raw_record_errors = serializers.JSONField(source='raw_record.validation_errors', read_only=True)
    raw_record_status = serializers.CharField(source='raw_record.status', read_only=True)
    audit_logs = AuditLogSerializer(many=True, read_only=True)

    class Meta:
        model = NormalizedEmissionRecord
        fields = [
            'id', 'scope', 'category', 'facility_or_plant', 
            'activity_start_date', 'activity_end_date',
            'original_quantity', 'original_unit',
            'normalized_quantity', 'normalized_unit',
            'co2e_emissions_kg', 'review_status', 
            'has_anomaly', 'anomaly_details',
            'data_source_name', 'data_source_type',
            'raw_payload', 'raw_record_errors', 'raw_record_status',
            'audit_logs'
        ]
