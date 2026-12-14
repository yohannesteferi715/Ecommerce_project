from unittest.mock import patch
from django.test import TestCase, override_settings
from django.contrib.auth import get_user_model, authenticate
from rest_framework import status
from rest_framework.test import APIClient
from allauth.socialaccount.models import SocialAccount

User = get_user_model()


class OAuthViewsTestCase(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_google_login_requires_input(self):
        url = '/api/accounts/google-login/'
        response = self.client.post(url, {}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    @override_settings(ALLOW_MOCK_SOCIAL_LOGIN=True)
    def test_google_login_mock_success(self):
        url = '/api/accounts/google-login/'
        payload = {
            'mock': True,
            'email': 'social.test@example.com',
            'full_name': 'Social Tester',
        }
        response = self.client.post(url, payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['user']['email'], 'social.test@example.com')
        self.assertIn('access_token', response.cookies)
        self.assertIn('refresh_token', response.cookies)
        self.assertTrue(response.cookies['access_token']['httponly'])

    @override_settings(ALLOW_MOCK_SOCIAL_LOGIN=False)
    def test_google_login_mock_rejected_when_disabled(self):
        url = '/api/accounts/google-login/'
        payload = {
            'mock': True,
            'email': 'attacker@example.com',
            'full_name': 'Attacker',
        }
        response = self.client.post(url, payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertNotIn('access_token', response.cookies)
        self.assertFalse(User.objects.filter(email='attacker@example.com').exists())

    @override_settings(ALLOW_MOCK_SOCIAL_LOGIN=True)
    def test_oauth_success_view(self):
        User.objects.create(email='social.test2@example.com', full_name='Social Tester 2', is_active=True)
        url = '/api/accounts/oauth-success/'
        response = self.client.post(url, {'email': 'social.test2@example.com'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access_token', response.cookies)

    @override_settings(ALLOW_MOCK_SOCIAL_LOGIN=False)
    def test_oauth_success_view_rejects_unauthenticated_email_when_disabled(self):
        User.objects.create(email='social.blocked@example.com', full_name='Blocked User', is_active=True)
        url = '/api/accounts/oauth-success/'
        response = self.client.post(url, {'email': 'social.blocked@example.com'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertNotIn('access_token', response.cookies)

    @override_settings(ALLOW_MOCK_SOCIAL_LOGIN=True)
    def test_oauth_current_user_with_cookie(self):
        login_url = '/api/accounts/google-login/'
        login_res = self.client.post(login_url, {
            'mock': True,
            'email': 'cookie.user@example.com',
            'full_name': 'Cookie User',
        }, format='json')
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)

        access_token = login_res.cookies['access_token'].value
        self.client.cookies['access_token'] = access_token

        current_user_url = '/api/accounts/oauth-current-user/'
        current_res = self.client.get(current_user_url)
        self.assertEqual(current_res.status_code, status.HTTP_200_OK)
        self.assertEqual(current_res.data['email'], 'cookie.user@example.com')

    @patch('allauth.socialaccount.providers.google.views.GoogleOAuth2Adapter._fetch_user_info')
    @patch('allauth.socialaccount.providers.google.views.GoogleOAuth2Adapter._decode_id_token')
    @patch('allauth.socialaccount.providers.oauth2.client.OAuth2Client.get_access_token')
    def test_google_login_new_user(self, mock_token, mock_decode, mock_info):
        """New user signing in with Google creates account and associates social identity."""
        mock_token.return_value = {'access_token': 'test_token', 'id_token': 'test_id_token'}
        mock_decode.return_value = {
            'sub': 'google_uid_new_101',
            'email': 'brand_new_user@example.com',
            'email_verified': True,
            'name': 'Brand New Google User',
        }
        mock_info.return_value = mock_decode.return_value

        url = '/api/accounts/google-login/'
        response = self.client.post(url, {'code': 'auth_code_101'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['user']['email'], 'brand_new_user@example.com')
        self.assertIn('access_token', response.cookies)
        self.assertIn('refresh_token', response.cookies)

        user = User.objects.get(email='brand_new_user@example.com')
        self.assertEqual(user.full_name, 'Brand New Google User')
        self.assertTrue(SocialAccount.objects.filter(user=user, provider='google', uid='google_uid_new_101').exists())

    @patch('allauth.socialaccount.providers.google.views.GoogleOAuth2Adapter._fetch_user_info')
    @patch('allauth.socialaccount.providers.google.views.GoogleOAuth2Adapter._decode_id_token')
    @patch('allauth.socialaccount.providers.oauth2.client.OAuth2Client.get_access_token')
    def test_google_login_existing_user_same_verified_email(self, mock_token, mock_decode, mock_info):
        """Existing user signing in with Google using verified email connects without duplicate and keeps password usable."""
        existing_user = User.objects.create(email='existing_member@example.com', full_name='Existing Member', is_active=True)
        existing_user.set_password('MemberSecretPassword123!')
        existing_user.save()

        mock_token.return_value = {'access_token': 'test_token', 'id_token': 'test_id_token'}
        mock_decode.return_value = {
            'sub': 'google_uid_existing_202',
            'email': 'existing_member@example.com',
            'email_verified': True,
            'name': 'Existing Member From Google',
        }
        mock_info.return_value = mock_decode.return_value

        url = '/api/accounts/google-login/'
        response = self.client.post(url, {'code': 'auth_code_202'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['user']['email'], 'existing_member@example.com')

        # No duplicate user created
        self.assertEqual(User.objects.filter(email='existing_member@example.com').count(), 1)
        # Social account linked to existing user
        self.assertTrue(SocialAccount.objects.filter(user=existing_user, provider='google', uid='google_uid_existing_202').exists())
        # Password remains intact and usable for email/password login
        existing_user.refresh_from_db()
        self.assertTrue(existing_user.has_usable_password())
        self.assertIsNotNone(authenticate(email='existing_member@example.com', password='MemberSecretPassword123!'))

    @patch('allauth.socialaccount.providers.google.views.GoogleOAuth2Adapter._fetch_user_info')
    @patch('allauth.socialaccount.providers.google.views.GoogleOAuth2Adapter._decode_id_token')
    @patch('allauth.socialaccount.providers.oauth2.client.OAuth2Client.get_access_token')
    def test_google_login_unverified_email_cannot_claim_existing_user(self, mock_token, mock_decode, mock_info):
        """Unverified Google email cannot claim an existing user account."""
        victim = User.objects.create(email='victim@example.com', full_name='Victim User', is_active=True)
        victim.set_password('VictimPassword123!')
        victim.save()

        mock_token.return_value = {'access_token': 'test_token', 'id_token': 'test_id_token'}
        mock_decode.return_value = {
            'sub': 'google_uid_attacker_303',
            'email': 'victim@example.com',
            'email_verified': False,  # Unverified!
            'name': 'Attacker Claiming Victim',
        }
        mock_info.return_value = mock_decode.return_value

        url = '/api/accounts/google-login/'
        response = self.client.post(url, {'code': 'auth_code_303'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        # Social account must NOT be connected to victim
        self.assertFalse(SocialAccount.objects.filter(user=victim, provider='google').exists())

    @patch('allauth.socialaccount.providers.google.views.GoogleOAuth2Adapter._fetch_user_info')
    @patch('allauth.socialaccount.providers.google.views.GoogleOAuth2Adapter._decode_id_token')
    @patch('allauth.socialaccount.providers.oauth2.client.OAuth2Client.get_access_token')
    def test_google_login_account_already_linked_to_another_user(self, mock_token, mock_decode, mock_info):
        """Google account already linked to one user cannot be claimed by another."""
        owner = User.objects.create(email='real_owner@example.com', full_name='Real Owner', is_active=True)
        other = User.objects.create(email='other_person@example.com', full_name='Other Person', is_active=True)

        SocialAccount.objects.create(
            user=owner,
            provider='google',
            uid='google_uid_shared_404',
            extra_data={'email': 'real_owner@example.com', 'email_verified': True}
        )

        mock_token.return_value = {'access_token': 'test_token', 'id_token': 'test_id_token'}
        mock_decode.return_value = {
            'sub': 'google_uid_shared_404',
            'email': 'real_owner@example.com',
            'email_verified': True,
            'name': 'Real Owner Google',
        }
        mock_info.return_value = mock_decode.return_value

        url = '/api/accounts/google-login/'
        response = self.client.post(url, {'code': 'auth_code_404'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # Authenticates the true owner
        self.assertEqual(response.data['user']['email'], 'real_owner@example.com')
        # Does not link to other user
        self.assertFalse(SocialAccount.objects.filter(user=other, provider='google').exists())

    @patch('allauth.socialaccount.providers.google.views.GoogleOAuth2Adapter._fetch_user_info')
    @patch('allauth.socialaccount.providers.google.views.GoogleOAuth2Adapter._decode_id_token')
    @patch('allauth.socialaccount.providers.oauth2.client.OAuth2Client.get_access_token')
    def test_google_login_repeated_sign_ins_no_duplicates(self, mock_token, mock_decode, mock_info):
        """Repeated Google sign-ins do not create duplicate users or social accounts."""
        mock_token.return_value = {'access_token': 'test_token', 'id_token': 'test_id_token'}
        mock_decode.return_value = {
            'sub': 'google_uid_repeat_505',
            'email': 'repeat_user@example.com',
            'email_verified': True,
            'name': 'Repeat Google User',
        }
        mock_info.return_value = mock_decode.return_value

        url = '/api/accounts/google-login/'
        # First sign in
        res1 = self.client.post(url, {'code': 'code_run_1'}, format='json')
        self.assertEqual(res1.status_code, status.HTTP_200_OK)

        # Second sign in
        res2 = self.client.post(url, {'code': 'code_run_2'}, format='json')
        self.assertEqual(res2.status_code, status.HTTP_200_OK)

        # Exactly 1 user and 1 social account
        self.assertEqual(User.objects.filter(email='repeat_user@example.com').count(), 1)
        self.assertEqual(SocialAccount.objects.filter(uid='google_uid_repeat_505').count(), 1)


class UserRegistrationTestCase(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_registration_creates_user_and_sets_auth_cookies(self):
        url = '/api/accounts/register/'
        payload = {
            'full_name': 'Test Registered User',
            'email': 'newregistered@example.com',
            'password': 'StrongPassword123!',
            'password2': 'StrongPassword123!',
        }
        response = self.client.post(url, payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['email'], 'newregistered@example.com')
        self.assertEqual(response.data['user']['email'], 'newregistered@example.com')
        self.assertEqual(response.data['user']['full_name'], 'Test Registered User')
        self.assertIn('access_token', response.cookies)
        self.assertIn('refresh_token', response.cookies)
        self.assertTrue(response.cookies['access_token']['httponly'])
        self.assertEqual(response.cookies['access_token']['path'], '/')

        # Verify the user exists in database
        self.assertTrue(User.objects.filter(email='newregistered@example.com').exists())

    def test_registration_password_mismatch(self):
        url = '/api/accounts/register/'
        payload = {
            'full_name': 'Mismatch User',
            'email': 'mismatch@example.com',
            'password': 'StrongPassword123!',
            'password2': 'DifferentPassword123!',
        }
        response = self.client.post(url, payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertNotIn('access_token', response.cookies)

    @override_settings(AUTH_COOKIE_SECURE=True, AUTH_COOKIE_SAMESITE='None')
    def test_production_cookie_attributes_use_samesite_none_and_secure(self):
        url = '/api/accounts/register/'
        payload = {
            'full_name': 'Cross Domain User',
            'email': 'crossdomain@example.com',
            'password': 'StrongPassword123!',
            'password2': 'StrongPassword123!',
        }
        response = self.client.post(url, payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(response.cookies['access_token']['secure'])
        self.assertEqual(response.cookies['access_token']['samesite'], 'None')
        self.assertTrue(response.cookies['refresh_token']['secure'])
        self.assertEqual(response.cookies['refresh_token']['samesite'], 'None')

        logout_res = self.client.post('/api/accounts/logout/', {}, format='json')
        self.assertEqual(logout_res.status_code, status.HTTP_200_OK)
        self.assertEqual(logout_res.cookies['access_token']['samesite'], 'None')
        self.assertTrue(logout_res.cookies['access_token']['secure'])


class AdminUserManagementTestCase(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_superuser(
            email='superadmin@test.com',
            full_name='Super Admin',
            password='AdminPassword123!',
        )
        self.staff = User.objects.create_user(
            email='staffmember@test.com',
            full_name='Staff Member',
            password='StaffPassword123!',
            is_staff=True,
        )
        self.customer = User.objects.create_user(
            email='customerone@test.com',
            full_name='Customer One',
            password='CustomerPassword123!',
        )

    def test_admin_user_list_requires_staff(self):
        url = '/api/accounts/admin/users/'
        # Unauthenticated
        res1 = self.client.get(url)
        self.assertEqual(res1.status_code, status.HTTP_401_UNAUTHORIZED)

        # Authenticated as regular customer
        self.client.force_authenticate(user=self.customer)
        res2 = self.client.get(url)
        self.assertEqual(res2.status_code, status.HTTP_403_FORBIDDEN)

        # Authenticated as staff
        self.client.force_authenticate(user=self.staff)
        res3 = self.client.get(url)
        self.assertEqual(res3.status_code, status.HTTP_200_OK)
        self.assertIsInstance(res3.data, list)
        self.assertGreaterEqual(len(res3.data), 3)

        # Check activity structure
        first_user = res3.data[0]
        self.assertIn('activity', first_user)
        self.assertIn('total_orders', first_user['activity'])
        self.assertIn('cancelled_orders', first_user['activity'])
        self.assertIn('completed_orders', first_user['activity'])
        self.assertIn('total_spent', first_user['activity'])

    def test_create_staff_member_endpoint(self):
        url = '/api/accounts/admin/users/'
        self.client.force_authenticate(user=self.admin)

        payload = {
            'email': 'newstaff@test.com',
            'full_name': 'New Staff Person',
            'password': 'StrongStaffPassword123!',
            'is_staff': True,
        }
        res = self.client.post(url, payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['user']['email'], 'newstaff@test.com')
        self.assertTrue(res.data['user']['is_staff'])

        # Verify created in DB
        created_user = User.objects.get(email='newstaff@test.com')
        self.assertTrue(created_user.is_staff)
        self.assertTrue(created_user.check_password('StrongStaffPassword123!'))

    def test_admin_update_user_role(self):
        url = f'/api/accounts/admin/users/{self.customer.id}/'
        self.client.force_authenticate(user=self.admin)

        # Promote customer to staff
        patch_res = self.client.patch(url, {'is_staff': True}, format='json')
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.customer.refresh_from_db()
        self.assertTrue(self.customer.is_staff)

    def test_admin_user_activity_detail_endpoint(self):
        url = f'/api/accounts/admin/users/{self.customer.id}/activity/'
        self.client.force_authenticate(user=self.staff)

        res = self.client.get(url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['user']['email'], self.customer.email)
        self.assertIn('stats', res.data)
        self.assertIn('total_orders', res.data['stats'])
        self.assertIn('cancelled_orders', res.data['stats'])
        self.assertIn('recent_orders', res.data)

    def test_login_and_register_update_last_login(self):
        self.assertIsNone(self.customer.last_login)
        res = self.client.post(
            '/api/accounts/login/',
            {'email': 'customerone@test.com', 'password': 'CustomerPassword123!'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.customer.refresh_from_db()
        self.assertIsNotNone(self.customer.last_login)

        reg_res = self.client.post(
            '/api/accounts/register/',
            {
                'full_name': 'Registered Shopper',
                'email': 'regshopper@test.com',
                'password': 'StrongPassword123!',
                'password2': 'StrongPassword123!',
            },
            format='json',
        )
        self.assertEqual(reg_res.status_code, status.HTTP_201_CREATED)
        reg_user = User.objects.get(email='regshopper@test.com')
        self.assertIsNotNone(reg_user.last_login)

    def test_user_activity_metrics_only_count_paid_non_cancelled_spend(self):
        from decimal import Decimal
        from project_apps.orders.models import Order
        from project_apps.products.models import Category, Product, ProductReview
        from project_apps.cart.models import Cart, CartItem
        from project_apps.products.models import ProductVariant

        cat = Category.objects.create(name='Cat', slug='cat-test')
        prod = Product.objects.create(name='Prod', slug='prod-test', category=cat)
        var = ProductVariant.objects.create(product=prod, sku='SKU-TST', price=Decimal('100.00'), stock=10)
        ProductReview.objects.create(product=prod, user=self.customer, rating=5, title='Great', comment='Nice product')
        cart = Cart.objects.create(user=self.customer, status=Cart.Status.ACTIVE)
        CartItem.objects.create(cart=cart, variant=var, quantity=2)

        addr = {'full_name': 'C1', 'line1': 'Bole', 'city': 'Addis', 'postal_code': '1000', 'country': 'ET'}
        # Paid confirmed order -> counts in total_spent
        Order.objects.create(
            user=self.customer,
            order_number='ORD-TEST-PAID-1',
            status=Order.Status.CONFIRMED,
            payment_status=Order.PaymentStatus.PAID,
            subtotal=Decimal('500.00'),
            total=Decimal('500.00'),
            currency='ETB',
            shipping_address=addr,
        )
        # Unpaid pending order -> counts in pending_amount, NOT total_spent
        Order.objects.create(
            user=self.customer,
            order_number='ORD-TEST-UNPAID-2',
            status=Order.Status.PENDING,
            payment_status=Order.PaymentStatus.UNPAID,
            subtotal=Decimal('300.00'),
            total=Decimal('300.00'),
            currency='ETB',
            shipping_address=addr,
        )
        # Cancelled paid order -> excluded from total_spent
        Order.objects.create(
            user=self.customer,
            order_number='ORD-TEST-CANC-3',
            status=Order.Status.CANCELLED,
            payment_status=Order.PaymentStatus.PAID,
            subtotal=Decimal('200.00'),
            total=Decimal('200.00'),
            currency='ETB',
            shipping_address=addr,
        )

        self.client.force_authenticate(user=self.staff)
        list_res = self.client.get('/api/accounts/admin/users/?ordering=activity')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        cust_row = next(u for u in list_res.data if u['id'] == self.customer.id)
        self.assertEqual(cust_row['activity']['total_orders'], 3)
        self.assertEqual(cust_row['activity']['paid_orders'], 1)
        self.assertEqual(cust_row['activity']['cancelled_orders'], 1)
        self.assertEqual(cust_row['activity']['pending_orders'], 1)
        self.assertEqual(cust_row['activity']['total_spent'], '500.00')
        self.assertEqual(cust_row['activity']['pending_amount'], '300.00')
        self.assertEqual(cust_row['activity']['reviews_count'], 1)
        self.assertEqual(cust_row['activity']['active_cart_items'], 2)
        # Highest spend/activity user should be sorted first
        self.assertEqual(list_res.data[0]['id'], self.customer.id)

        detail_res = self.client.get(f'/api/accounts/admin/users/{self.customer.id}/activity/')
        self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
        self.assertEqual(detail_res.data['stats']['total_spent'], '500.00')
        self.assertEqual(detail_res.data['stats']['pending_amount'], '300.00')
        self.assertEqual(detail_res.data['stats']['avg_order_value'], 500.0)
        self.assertEqual(detail_res.data['stats']['reviews_count'], 1)
        self.assertEqual(detail_res.data['stats']['active_cart_items'], 2)


from rest_framework.test import APITestCase


class CustomerPasswordResetTests(APITestCase):
    def setUp(self):
        from django.core.cache import cache

        cache.clear()
        self.customer = User.objects.create_user(
            email='customer@example.com',
            full_name='Normal Customer',
            password='OldPassword123!',
            is_active=True,
            is_staff=False,
        )
        self.google_only_user = User.objects.create_user(
            email='googleonly@example.com',
            full_name='Google Only Shopper',
            password=None,
            is_active=True,
            is_staff=False,
        )
        self.google_only_user.set_unusable_password()
        self.google_only_user.save(update_fields=['password'])

        self.inactive_customer = User.objects.create_user(
            email='inactive@example.com',
            full_name='Inactive Customer',
            password='OldPassword123!',
            is_active=False,
            is_staff=False,
        )
        self.staff_user = User.objects.create_user(
            email='staff@example.com',
            full_name='Staff Admin',
            password='StaffPassword123!',
            is_active=True,
            is_staff=True,
        )
        self.superuser = User.objects.create_superuser(
            email='super@example.com',
            full_name='Super Admin',
            password='SuperPassword123!',
        )

    def tearDown(self):
        from django.core.cache import cache

        cache.clear()

    def _extract_uid_token(self, email_body: str) -> tuple[str, str]:
        import re

        match = re.search(r'/reset-password\?uid=([^&\s"\']+)&token=([^\s"\'<]+)', email_body)
        self.assertIsNotNone(match, f'Reset link not found in email body: {email_body}')
        return match.group(1), match.group(2)

    def test_password_reset_timeout_defaults_to_thirty_minutes(self):
        from django.conf import settings

        self.assertEqual(settings.PASSWORD_RESET_TIMEOUT, 1800)

    def test_request_sends_reset_email_via_resend_api_when_configured(self):
        from unittest.mock import MagicMock
        from django.test import override_settings

        mock_resp = MagicMock(ok=True, status_code=200)
        with override_settings(
            ALLOWED_HOSTS=['*'],
            FRONTEND_URL='https://shop.yoshop.et/',
            RESEND_API_KEY='re_test_key_123',
            DEFAULT_FROM_EMAIL='YoShop <onboarding@resend.dev>',
            PASSWORD_RESET_TIMEOUT=1800,
        ), patch('project_apps.accounts.email.requests.post', return_value=mock_resp) as mock_post:
            res = self.client.post(
                '/api/auth/password-reset/',
                {'email': '  CUSTOMER@example.com  '},
                format='json',
                HTTP_HOST='evil.example',
                HTTP_ORIGIN='https://evil.example',
            )

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('message', res.data)
        self.assertNotIn('uid', res.data)
        self.assertNotIn('token', res.data)
        mock_post.assert_called_once()
        call_args, call_kwargs = mock_post.call_args
        self.assertEqual(call_args[0], 'https://api.resend.com/emails')
        self.assertEqual(call_kwargs['headers']['Authorization'], 'Bearer re_test_key_123')
        payload = call_kwargs['json']
        self.assertEqual(payload['from'], 'YoShop <onboarding@resend.dev>')
        self.assertEqual(payload['to'], ['customer@example.com'])
        self.assertIn('https://shop.yoshop.et/reset-password?uid=', payload['html'])
        self.assertIn('30 minutes', payload['html'])
        self.assertIn('safely ignore', payload['html'])
        self.assertNotIn('evil.example', payload['html'])

    def test_request_handles_resend_failures_gracefully(self):
        from unittest.mock import MagicMock
        import requests
        from django.test import override_settings

        failed_resp = MagicMock(ok=False, status_code=500, text='Resend down')
        with override_settings(RESEND_API_KEY='re_test_key_123'), patch(
            'project_apps.accounts.email.requests.post',
            return_value=failed_resp,
        ):
            res_http_err = self.client.post(
                '/api/auth/password-reset/',
                {'email': self.customer.email},
                format='json',
            )
        self.assertEqual(res_http_err.status_code, status.HTTP_200_OK)

        with override_settings(RESEND_API_KEY='re_test_key_123'), patch(
            'project_apps.accounts.email.requests.post',
            side_effect=requests.Timeout('timeout'),
        ):
            res_exc = self.client.post(
                '/api/auth/password-reset/',
                {'email': self.customer.email},
                format='json',
            )
        self.assertEqual(res_exc.status_code, status.HTTP_200_OK)

    def test_request_neutral_200_and_no_email_for_google_only_unknown_inactive_and_staff(self):
        from django.core import mail
        from django.test import override_settings

        with override_settings(RESEND_API_KEY=''):
            for email in (
                'nobody@example.com',
                self.google_only_user.email,
                self.inactive_customer.email,
                self.staff_user.email,
                self.superuser.email,
            ):
                res = self.client.post('/api/auth/password-reset/', {'email': email}, format='json')
                self.assertEqual(res.status_code, status.HTTP_200_OK)
                self.assertIn('If a customer account exists', res.data['message'])

            self.assertEqual(len(mail.outbox), 0)

        invalid_res = self.client.post(
            '/api/auth/password-reset/',
            {'email': 'not-an-email'},
            format='json',
        )
        self.assertEqual(invalid_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', invalid_res.data)

    def test_validate_token_only_accepts_active_normal_customer_with_usable_password(self):
        from django.contrib.auth.tokens import default_token_generator
        from django.utils.encoding import force_bytes
        from django.utils.http import urlsafe_base64_encode

        customer_uid = urlsafe_base64_encode(force_bytes(self.customer.pk))
        customer_token = default_token_generator.make_token(self.customer)
        valid_res = self.client.post(
            '/api/auth/password-reset/validate/',
            {'uid': customer_uid, 'token': customer_token},
            format='json',
        )
        self.assertEqual(valid_res.status_code, status.HTTP_200_OK)
        self.assertTrue(valid_res.data['valid'])

        tampered_res = self.client.post(
            '/api/auth/password-reset/validate/',
            {'uid': customer_uid, 'token': 'invalid-token'},
            format='json',
        )
        self.assertEqual(tampered_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(tampered_res.data['valid'])

        for non_eligible in (
            self.google_only_user,
            self.staff_user,
            self.superuser,
            self.inactive_customer,
        ):
            uid = urlsafe_base64_encode(force_bytes(non_eligible.pk))
            token = default_token_generator.make_token(non_eligible)
            res = self.client.post(
                '/api/auth/password-reset/validate/',
                {'uid': uid, 'token': token},
                format='json',
            )
            self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertFalse(res.data['valid'])

    def test_confirm_reset_changes_password_is_single_use_and_revokes_refresh_tokens(self):
        from django.core import mail
        from django.test import override_settings
        from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
        from rest_framework_simplejwt.tokens import RefreshToken

        refresh = RefreshToken.for_user(self.customer)
        old_jti = refresh['jti']
        outstanding = OutstandingToken.objects.get(jti=old_jti)
        self.assertFalse(BlacklistedToken.objects.filter(token=outstanding).exists())

        with override_settings(RESEND_API_KEY=''):
            req_res = self.client.post(
                '/api/auth/password-reset/',
                {'email': self.customer.email},
                format='json',
            )
        self.assertEqual(req_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)
        uid, token = self._extract_uid_token(mail.outbox[0].body)

        # Simulate stale JWT cookie present in client before confirming reset
        self.client.cookies['access_token'] = 'stale.jwt.cookie'

        confirm_res = self.client.post(
            '/api/auth/password-reset/confirm/',
            {
                'uid': uid,
                'token': token,
                'password': 'NewStrongPassword99!',
                'password_confirm': 'NewStrongPassword99!',
            },
            format='json',
        )
        self.assertEqual(confirm_res.status_code, status.HTTP_200_OK)
        self.assertIn('reset successfully', confirm_res.data['message'].lower())
        self.assertEqual(confirm_res.cookies['access_token'].value, '')
        self.assertEqual(confirm_res.cookies['refresh_token'].value, '')

        # Refresh token issued before password reset must now be blacklisted
        self.assertTrue(BlacklistedToken.objects.filter(token=outstanding).exists())

        # Old password must fail and new password must work
        old_login = self.client.post(
            '/api/accounts/login/',
            {'email': self.customer.email, 'password': 'OldPassword123!'},
            format='json',
        )
        self.assertEqual(old_login.status_code, status.HTTP_401_UNAUTHORIZED)

        new_login = self.client.post(
            '/api/accounts/login/',
            {'email': self.customer.email, 'password': 'NewStrongPassword99!'},
            format='json',
        )
        self.assertEqual(new_login.status_code, status.HTTP_200_OK)

        # Token must be invalidated after single use
        recheck = self.client.post(
            '/api/auth/password-reset/validate/',
            {'uid': uid, 'token': token},
            format='json',
        )
        self.assertEqual(recheck.status_code, status.HTTP_400_BAD_REQUEST)

        reuse = self.client.post(
            '/api/auth/password-reset/confirm/',
            {
                'uid': uid,
                'token': token,
                'password': 'AnotherPassword99!',
                'password_confirm': 'AnotherPassword99!',
            },
            format='json',
        )
        self.assertEqual(reuse.status_code, status.HTTP_400_BAD_REQUEST)

    def test_confirm_rejects_mismatched_weak_passwords_google_only_and_staff_tokens(self):
        from django.contrib.auth.tokens import default_token_generator
        from django.utils.encoding import force_bytes
        from django.utils.http import urlsafe_base64_encode

        customer_uid = urlsafe_base64_encode(force_bytes(self.customer.pk))
        customer_token = default_token_generator.make_token(self.customer)

        mismatch_res = self.client.post(
            '/api/auth/password-reset/confirm/',
            {
                'uid': customer_uid,
                'token': customer_token,
                'password': 'StrongPassword99!',
                'password_confirm': 'DifferentPassword99!',
            },
            format='json',
        )
        self.assertEqual(mismatch_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('password_confirm', mismatch_res.data)

        weak_res = self.client.post(
            '/api/auth/password-reset/confirm/',
            {
                'uid': customer_uid,
                'token': customer_token,
                'password': 'password123',
                'password_confirm': 'password123',
            },
            format='json',
        )
        self.assertEqual(weak_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('password', weak_res.data)

        # Even with a valid token, Google-only users must not get a local password created
        google_uid = urlsafe_base64_encode(force_bytes(self.google_only_user.pk))
        google_token = default_token_generator.make_token(self.google_only_user)
        google_res = self.client.post(
            '/api/auth/password-reset/confirm/',
            {
                'uid': google_uid,
                'token': google_token,
                'password': 'CreatedPassword99!',
                'password_confirm': 'CreatedPassword99!',
            },
            format='json',
        )
        self.assertEqual(google_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.google_only_user.refresh_from_db()
        self.assertFalse(self.google_only_user.has_usable_password())

        # Staff users cannot reset password via customer confirm endpoint
        staff_uid = urlsafe_base64_encode(force_bytes(self.staff_user.pk))
        staff_token = default_token_generator.make_token(self.staff_user)
        staff_res = self.client.post(
            '/api/auth/password-reset/confirm/',
            {
                'uid': staff_uid,
                'token': staff_token,
                'password': 'HackedPassword99!',
                'password_confirm': 'HackedPassword99!',
            },
            format='json',
        )
        self.assertEqual(staff_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.staff_user.refresh_from_db()
        self.assertTrue(self.staff_user.check_password('StaffPassword123!'))



