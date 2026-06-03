export interface User {
  id:           number;
  name:         string;
  email:        string;
  role:         string;
  clientId:     number | null;
  profileImage: string | null;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}