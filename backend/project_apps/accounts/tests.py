from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APIClient

User = get_user_model()


class OAuthViewsTestCase(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_google_login_requires_input(self):
        url = '/api/accounts/google-login/'
        response = self.client.post(url, {}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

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

    def test_oauth_success_view(self):
        User.objects.create(email='social.test2@example.com', full_name='Social Tester 2', is_active=True)
        url = '/api/accounts/oauth-success/'
        response = self.client.post(url, {'email': 'social.test2@example.com'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access_token', response.cookies)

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


