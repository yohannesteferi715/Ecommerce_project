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

