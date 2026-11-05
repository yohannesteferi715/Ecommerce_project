export interface User {
  id?: number;
  email: string;
  full_name: string;
  is_staff?: boolean;
  is_superuser?: boolean;
}

export interface RegisterRequest {
  full_name: string;
  email: string;
  password: string;
  password2: string;
}

export interface RegisterResponse {
  message?: string;
  user?: User;
  email: string;
  full_name: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface GoogleLoginRequest {
  code?: string;
  access_token?: string;
  id_token?: string;
  mock?: boolean;
  email?: string;
  full_name?: string;
}

export interface LoginResponse {
  message: string;
  user: User;
}

export interface CurrentUserResponse {
  email: string;
  full_name: string;
}

export interface MessageResponse {
  message: string;
  detail?: string;
}
