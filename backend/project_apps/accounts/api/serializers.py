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
