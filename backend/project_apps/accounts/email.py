"""
Transactional email helpers for account workflows using Resend HTTP API.
Falls back to Django's configured email backend when RESEND_API_KEY is unset.
"""

from __future__ import annotations

import html
import logging

import requests
from django.conf import settings
from django.core.mail import EmailMultiAlternatives

logger = logging.getLogger(__name__)

RESEND_EMAILS_URL = "https://api.resend.com/emails"
RESEND_REQUEST_TIMEOUT = 10


def _build_password_reset_messages(
    *,
    app_name: str,
    recipient_name: str,
    reset_url: str,
    expiry_minutes: int,
) -> tuple[str, str, str]:
    subject = f"Reset your {app_name} password"
    text_body = (
        f"Hi {recipient_name},\n\n"
        f"We received a request to reset your {app_name} account password.\n\n"
        f"Reset your password using the link below (valid for {expiry_minutes} minutes):\n"
        f"{reset_url}\n\n"
        "If you did not request a password reset, you can safely ignore this email.\n\n"
        f"— {app_name} Support"
    )

    safe_app = html.escape(app_name)
    safe_name = html.escape(recipient_name)
    safe_url = html.escape(reset_url, quote=True)

    html_body = f"""\
<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;border:1px solid #e2e8f0;overflow:hidden;">
      <tr>
        <td style="padding:24px 28px;background:#4f46e5;color:#ffffff;">
          <h1 style="margin:0;font-size:20px;font-weight:700;">{safe_app}</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <h2 style="margin:0 0 12px;font-size:18px;font-weight:700;color:#0f172a;">Reset Your Password</h2>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">
            Hi {safe_name}, we received a request to reset the password for your {safe_app} account.
          </p>
          <p style="margin:24px 0;">
            <a href="{safe_url}" style="display:inline-block;padding:12px 24px;background-color:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;border-radius:8px;">
              Reset Password
            </a>
          </p>
          <p style="margin:0 0 12px;font-size:14px;line-height:1.5;color:#475569;">
            For your security, this password reset link expires in <strong>{expiry_minutes} minutes</strong>.
          </p>
          <p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#64748b;word-break:break-all;">
            If the button does not work, copy and paste this link into your browser:<br />
            <a href="{safe_url}" style="color:#4f46e5;">{safe_url}</a>
          </p>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />
          <p style="margin:0;font-size:13px;line-height:1.5;color:#64748b;">
            If you did not request a password reset, you can safely ignore this email. Your password will remain unchanged.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>"""

    return subject, text_body, html_body


def send_password_reset_email(
    *,
    to_email: str,
    recipient_name: str,
    reset_url: str,
    expiry_minutes: int,
) -> bool:
    """
    Send a password-reset HTML email via Resend HTTP API when RESEND_API_KEY is set,
    falling back to Django's email backend otherwise. Returns True on dispatch success.
    """
    app_name = getattr(settings, "APP_DISPLAY_NAME", "YoShop")
    from_email = getattr(settings, "DEFAULT_FROM_EMAIL", "YoShop <onboarding@resend.dev>")
    subject, text_body, html_body = _build_password_reset_messages(
        app_name=app_name,
        recipient_name=recipient_name,
        reset_url=reset_url,
        expiry_minutes=expiry_minutes,
    )

    resend_api_key = (getattr(settings, "RESEND_API_KEY", "") or "").strip()
    if resend_api_key:
        try:
            response = requests.post(
                RESEND_EMAILS_URL,
                headers={
                    "Authorization": f"Bearer {resend_api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": from_email,
                    "to": [to_email],
                    "subject": subject,
                    "html": html_body,
                    "text": text_body,
                },
                timeout=RESEND_REQUEST_TIMEOUT,
            )
            if response.ok:
                return True
            logger.error(
                "Resend API rejected password reset email status=%s body=%s",
                response.status_code,
                response.text[:500],
            )
            return False
        except requests.RequestException:
            logger.exception("Resend API request failed during password reset dispatch")
            return False

    try:
        message = EmailMultiAlternatives(
            subject=subject,
            body=text_body,
            from_email=from_email,
            to=[to_email],
        )
        message.attach_alternative(html_body, "text/html")
        message.send(fail_silently=False)
        return True
    except Exception:
        logger.exception("Fallback email backend failed sending password reset email")
        return False
