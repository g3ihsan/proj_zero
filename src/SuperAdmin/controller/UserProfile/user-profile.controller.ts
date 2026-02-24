import {
  Controller,
  Get,
  UseGuards,
  Request,
  NotFoundException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { JwtUser } from 'src/jwt/jwt-user.type';
import { UserProfileService } from 'src/SuperAdmin/service/UserProfile/user-profile.service';

@Controller('user-profile')
@UseGuards(JwtAuthGuard)
export class UserProfileController {
  private readonly logger = new Logger(UserProfileController.name);

  constructor(private readonly userProfileService: UserProfileService) {}

  @Get('me')
  async getMyProfile(@Request() req: { user: JwtUser }) {
    const userId: number = (req.user as any).id ?? (req.user as any).user_id;

    try {
      const profile = await this.userProfileService.findByUserId(userId);

      return {
        success: true,
        statusCode: 200,
        message: 'Profile fetched successfully',
        data: {
          id: profile.id,
          user_id: profile.user_id,
          comp_id: profile.comp_id ?? null,
          name: profile.name ?? null,
          email: profile.email ?? null,
          phone: profile.phone ?? null,
          created_at: profile.created_at,
          updated_at: profile.updated_at,
        },
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw new NotFoundException(
          `Profile not found for the authenticated user (user_id: ${userId})`,
        );
      }
      this.logger.error(`Failed to fetch profile for user_id ${userId}: ${error.message}`);
      throw new InternalServerErrorException('Failed to fetch user profile');
    }
  }
}