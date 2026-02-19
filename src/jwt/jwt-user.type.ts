export interface JwtUser {
  userId: number;
  email: string;
  role: number;
  role_name: string;
  story_id: string;
  Comp_Story_id: string | null;
}
