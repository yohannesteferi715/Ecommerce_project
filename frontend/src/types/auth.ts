export interface User {
  email: string;
  full_name: string;
}

export interface RegisterRequest {
  full_name: string;
  email: string;
  password: string;
  password2: string;
}

export interface RegisterResponse {
  email: string;
  full_name: string;
}

export interface LoginRequest {
  email: string;
  password: string;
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
