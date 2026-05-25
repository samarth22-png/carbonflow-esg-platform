from django.urls import path, include
from rest_framework.routers import DefaultRouter
from ingestion.views import DataSourceViewSet, UploadBatchViewSet, NormalizedEmissionRecordViewSet, AuditLogViewSet

router = DefaultRouter()
router.register(r'datasources', DataSourceViewSet, basename='datasource')
router.register(r'uploads', UploadBatchViewSet, basename='upload')
router.register(r'records', NormalizedEmissionRecordViewSet, basename='record')
router.register(r'audit-logs', AuditLogViewSet, basename='audit-log')

urlpatterns = [
    path('', include(router.urls)),
]
