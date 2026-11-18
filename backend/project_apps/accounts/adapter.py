from allauth.socialaccount.adapter import DefaultSocialAccountAdapter
from allauth.account.models import EmailAddress
from django.contrib.auth import get_user_model

User = get_user_model()


class CustomSocialAccountAdapter(DefaultSocialAccountAdapter):
    """
    Custom social account adapter ensuring seamless and secure account linking
    for existing users authenticating with verified Google accounts.
    """

    def pre_social_login(self, request, sociallogin):
        """
        Invoked just after a user successfully authenticates via Google OAuth,
        before the login is actually processed.
        """
        super().pre_social_login(request, sociallogin)

        if sociallogin.is_existing and sociallogin.user:
            # If Google verified this email, ensure an EmailAddress record is marked verified
            # so that allauth's wipe_password flow does not wipe the user's existing local password.
            email = getattr(sociallogin.user, "email", None)
            if email and any(
                e.email.lower() == email.lower() and e.verified
                for e in sociallogin.email_addresses
            ):
                address, _ = EmailAddress.objects.get_or_create(
                    user=sociallogin.user,
                    email=email.lower(),
                    defaults={"verified": True, "primary": True},
                )
                if not address.verified:
                    address.verified = True
                    address.save(update_fields=["verified"])

            # If existing user is missing full_name, populate it from Google profile
            if not getattr(sociallogin.user, "full_name", None):
                google_name = sociallogin.account.extra_data.get("name") or (
                    f"{sociallogin.account.extra_data.get('given_name', '')} {sociallogin.account.extra_data.get('family_name', '')}".strip()
                )
                if google_name:
                    sociallogin.user.full_name = google_name
                    sociallogin.user.save(update_fields=["full_name"])

    def populate_user(self, request, sociallogin, data):
        """
        Populate new user fields from Google data.
        """
        user = super().populate_user(request, sociallogin, data)
        extra_data = getattr(sociallogin.account, "extra_data", {}) or {}
        first = data.get("first_name") or extra_data.get("given_name") or ""
        last = data.get("last_name") or extra_data.get("family_name") or ""
        combined = f"{first} {last}".strip()

        name = (
            data.get("name")
            or extra_data.get("name")
            or combined
            or (user.email.split("@")[0] if getattr(user, "email", None) else "")
        )
        if name:
            user.full_name = name
        return user
