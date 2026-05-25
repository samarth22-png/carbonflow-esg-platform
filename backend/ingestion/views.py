from decimal import Decimal, InvalidOperation
from django.db import transaction, models
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from ingestion.models import DataSource, UploadBatch, RawRecord, NormalizedEmissionRecord, AuditLog
from ingestion.serializers import (
    DataSourceSerializer, UploadBatchSerializer, RawRecordSerializer, 
    NormalizedEmissionRecordSerializer, AuditLogSerializer
)
from ingestion.services.emissions import calculate_emissions

class IsAdminUserOrReadOnly(permissions.BasePermission):
    """
    Custom permission to allow admins full access, but analysts only read access for locking actions.
    """
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return request.user and request.user.role == 'admin'

class DataSourceViewSet(viewsets.ModelViewSet):
    serializer_class = DataSourceSerializer
    
    def get_queryset(self):
        user = self.request.user
        if user.is_anonymous:
            return DataSource.objects.none()
        return DataSource.objects.filter(organization=user.organization)

    def perform_create(self, serializer):
        serializer.save(organization=self.request.user.organization)

class UploadBatchViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = UploadBatchSerializer

    def get_queryset(self):
        user = self.request.user
        if user.is_anonymous:
            return UploadBatch.objects.none()
        return UploadBatch.objects.filter(organization=user.organization).order_by('-uploaded_at')

    def create(self, request, *args, **kwargs):
        ds_id = request.data.get('data_source')
        file_obj = request.FILES.get('file')
        
        if not ds_id or not file_obj:
            return Response({'error': 'Both data_source ID and CSV file are required.'}, status=status.HTTP_400_BAD_REQUEST)
            
        try:
            data_source = DataSource.objects.get(id=ds_id, organization=request.user.organization)
        except (DataSource.DoesNotExist, ValueError):
            return Response({'error': 'Valid Data Source owned by your organization is required.'}, status=status.HTTP_404_NOT_FOUND)

        if not file_obj.name.endswith('.csv'):
            return Response({'error': 'Only CSV files are supported.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            file_content = file_obj.read().decode('utf-8')
        except Exception as e:
            return Response({'error': f'Failed to read and decode CSV file: {str(e)}'}, status=status.HTTP_400_BAD_REQUEST)

        # Create UploadBatch
        batch = UploadBatch.objects.create(
            organization=request.user.organization,
            data_source=data_source,
            filename=file_obj.name,
            uploaded_by=request.user,
            status='pending'
        )

        # Process parsing synchronously
        from ingestion.services.parser import parse_and_process_csv
        try:
            parse_and_process_csv(batch, file_content)
        except Exception as e:
            batch.status = 'failed'
            batch.error_summary = f"Fatal Ingestion Error: {str(e)}"
            batch.save()

        serializer = self.get_serializer(batch)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['get'])
    def raw_records(self, request, pk=None):
        """
        Retrieves all raw records and structural parsing validation details associated with this batch.
        """
        batch = self.get_object()
        raw_recs = batch.raw_records.all().order_by('row_number')
        serializer = RawRecordSerializer(raw_recs, many=True)
        return Response(serializer.data)

class NormalizedEmissionRecordViewSet(viewsets.ModelViewSet):
    serializer_class = NormalizedEmissionRecordSerializer

    def get_queryset(self):
        user = self.request.user
        if user.is_anonymous:
            return NormalizedEmissionRecord.objects.none()
            
        qs = NormalizedEmissionRecord.objects.filter(
            organization=user.organization
        ).select_related(
            'raw_record', 
            'upload_batch__data_source'
        ).prefetch_related('audit_logs').order_by('-activity_start_date')
        
        # Advanced Filtering
        scope = self.request.query_params.get('scope')
        if scope:
            qs = qs.filter(scope=scope)
            
        review_status = self.request.query_params.get('review_status')
        if review_status:
            qs = qs.filter(review_status=review_status)
            
        has_anomaly = self.request.query_params.get('has_anomaly')
        if has_anomaly:
            qs = qs.filter(has_anomaly=has_anomaly.lower() == 'true')
            
        ds_id = self.request.query_params.get('data_source')
        if ds_id:
            qs = qs.filter(upload_batch__data_source_id=ds_id)
            
        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(
                models.Q(category__icontains=search) |
                models.Q(facility_or_plant__icontains=search)
            )
            
        return qs

    def update(self, request, *args, **kwargs):
        """
        Custom edit logic. Recalculates carbon footprint on quantity updates,
        enforces mandatory change reasons, restricts modifications of locked records,
        and logs operations to the audit trail.
        """
        record = self.get_object()
        
        if record.review_status == 'locked':
            return Response(
                {'error': 'This record is locked. Locked records are archived and cannot be edited.'}, 
                status=status.HTTP_400_BAD_REQUEST
            )
            
        reason = request.data.get('reason')
        if not reason or str(reason).strip() == '':
            return Response(
                {'error': 'An audit change reason is mandatory to modify enterprise sustainability records.'}, 
                status=status.HTTP_400_BAD_REQUEST
            )

        new_qty_str = request.data.get('normalized_quantity')
        if new_qty_str is None:
            return Response({'error': 'normalized_quantity is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            new_qty = Decimal(str(new_qty_str))
        except (InvalidOperation, ValueError):
            return Response({'error': 'Invalid numeric value for quantity.'}, status=status.HTTP_400_BAD_REQUEST)

        if new_qty < 0:
            return Response({'error': 'Quantity cannot be negative.'}, status=status.HTTP_400_BAD_REQUEST)

        old_qty = record.normalized_quantity
        
        # Calculate new emissions
        sub_category = None
        source_type = record.upload_batch.data_source.source_type
        if source_type == 'sap_fuel':
            sub_category = record.raw_record.raw_payload.get('fuel_type')
        elif source_type == 'corporate_travel':
            sub_category = record.category

        new_co2e = calculate_emissions(
            scope=record.scope,
            category=record.category,
            normalized_qty=new_qty,
            source_type=source_type,
            sub_category=sub_category
        )

        old_co2e = record.co2e_emissions_kg

        with transaction.atomic():
            # Update record
            record.normalized_quantity = new_qty
            record.co2e_emissions_kg = new_co2e
            record.review_status = 'pending' # Reset to pending review on edit
            record.save()

            # Create AuditLog for quantity change
            AuditLog.objects.create(
                organization=request.user.organization,
                normalized_record=record,
                field_changed='normalized_quantity',
                old_value=f"{old_qty} {record.normalized_unit}",
                new_value=f"{new_qty} {record.normalized_unit}",
                changed_by=request.user,
                reason=f"Quantity modified. Recalculated emissions: {old_co2e:.2f} kg -> {new_co2e:.2f} kg CO2e. Details: {reason}"
            )

        serializer = self.get_serializer(record)
        return Response(serializer.data)

    @action(detail=True, methods=['post'])
    def approve(self, request, pk=None):
        record = self.get_object()
        if record.review_status == 'locked':
            return Response({'error': 'Locked records cannot be modified.'}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            old_status = record.review_status
            record.review_status = 'approved'
            record.save()

            AuditLog.objects.create(
                organization=request.user.organization,
                normalized_record=record,
                field_changed='review_status',
                old_value=old_status,
                new_value='approved',
                changed_by=request.user,
                reason=request.data.get('reason', 'Analyst approved emission record.')
            )

        return Response(self.get_serializer(record).data)

    @action(detail=True, methods=['post'])
    def reject(self, request, pk=None):
        record = self.get_object()
        if record.review_status == 'locked':
            return Response({'error': 'Locked records cannot be modified.'}, status=status.HTTP_400_BAD_REQUEST)

        reason = request.data.get('reason')
        if not reason or reason.strip() == '':
            return Response({'error': 'A rejection reason is required.'}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            old_status = record.review_status
            record.review_status = 'rejected'
            record.save()

            AuditLog.objects.create(
                organization=request.user.organization,
                normalized_record=record,
                field_changed='review_status',
                old_value=old_status,
                new_value='rejected',
                changed_by=request.user,
                reason=reason
            )

        return Response(self.get_serializer(record).data)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated, IsAdminUserOrReadOnly])
    def lock(self, request, pk=None):
        """
        Permanently locks an approved record (Admin-only action).
        """
        record = self.get_object()
        if record.review_status != 'approved':
            return Response({'error': 'Only approved records can be locked.'}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            old_status = record.review_status
            record.review_status = 'locked'
            record.save()

            AuditLog.objects.create(
                organization=request.user.organization,
                normalized_record=record,
                field_changed='review_status',
                old_value=old_status,
                new_value='locked',
                changed_by=request.user,
                reason=request.data.get('reason', 'Administrator locked and archived record.')
            )

        return Response(self.get_serializer(record).data)

class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AuditLogSerializer

    def get_queryset(self):
        user = self.request.user
        if user.is_anonymous:
            return AuditLog.objects.none()
        return AuditLog.objects.filter(organization=user.organization).select_related('normalized_record', 'changed_by').order_by('-changed_at')
