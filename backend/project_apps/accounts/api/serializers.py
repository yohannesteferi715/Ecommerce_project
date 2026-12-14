from rest_framework import serializers
from allauth.account.models import EmailAddress
from project_apps.accounts.models import CustomUser
from rest_framework.validators import UniqueValidator




class UserRegistrationSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(
        validators=[
            UniqueValidator(
                queryset=CustomUser.objects.all(),
                message="User with this account already exists.",
            )
        ]
    )
    password = serializers.CharField(write_only=True)
    password2 = serializers.CharField(write_only=True)

    class Meta:
        model =CustomUser
        fields = ["full_name", "email", "password", "password2"]

    def validate(self, attrs):
        if attrs["password"] != attrs["password2"]:

            raise serializers.ValidationError({"password": "Passwords do not match."})

        return attrs

    def create(self, validated_data):
        password = validated_data.pop("password")
        password2 = validated_data.pop("password2")

        user = CustomUser.objects.create(**validated_data)

        user.set_password(password)

        user.save()

        # Synchronize with allauth EmailAddress model
        EmailAddress.objects.get_or_create(
            user=user,
            email=user.email.lower(),
            defaults={"verified": True, "primary": True},
        )

        return user


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()

    def validate_email(self, value: str) -> str:
        return value.strip().lower()


class PasswordResetTokenValidationSerializer(serializers.Serializer):
    uid = serializers.CharField(max_length=128)
    token = serializers.CharField(max_length=256)

    def validate_uid(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Reset identifier is required.")
        return cleaned

    def validate_token(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Reset token is required.")
        return cleaned


class PasswordResetConfirmSerializer(PasswordResetTokenValidationSerializer):
    password = serializers.CharField(write_only=True, required=False, allow_blank=True)
    password_confirm = serializers.CharField(write_only=True, required=False, allow_blank=True)
    new_password = serializers.CharField(write_only=True, required=False, allow_blank=True)
    new_password2 = serializers.CharField(write_only=True, required=False, allow_blank=True)

    def validate(self, attrs):
        raw_password = attrs.get("password")
        if raw_password is None:
            raw_password = attrs.get("new_password")
        raw_confirm = attrs.get("password_confirm")
        if raw_confirm is None:
            raw_confirm = attrs.get("new_password2")

        errors = {}
        if not raw_password:
            errors["password"] = ["This field is required."]
        elif len(raw_password) < 8:
            errors["password"] = ["Password must be at least 8 characters long."]

        if not raw_confirm:
            errors["password_confirm"] = ["This field is required."]
        elif raw_password and raw_password != raw_confirm:
            errors["password_confirm"] = ["Passwords do not match."]

        if errors:
            raise serializers.ValidationError(errors)

        attrs["password"] = raw_password
        attrs["password_confirm"] = raw_confirm
        return attrs
