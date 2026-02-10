export interface JwtUser {
  userId: number;
  email: string;
  role: number;
  story_id: string;
  Comp_Story_id: string | null;
}
