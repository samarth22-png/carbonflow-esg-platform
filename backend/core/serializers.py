from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        # Add custom claims
        token['username'] = user.username
        token['role'] = user.role
        token['organization_id'] = str(user.organization.id) if user.organization else None
        token['organization_name'] = user.organization.name if user.organization else None
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        # Add custom fields to responses
        data['username'] = self.user.username
        data['role'] = self.user.role
        data['organization_id'] = str(self.user.organization.id) if self.user.organization else None
        data['organization_name'] = self.user.organization.name if self.user.organization else None
        return data
